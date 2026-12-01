-- A trusted operator enables Verify for a specific hub. No row means the standard sender applies.
CREATE TABLE public.profile_review_verify_settings (
  profile_id uuid PRIMARY KEY REFERENCES public.personal_profiles(id) ON DELETE CASCADE,
  account_sid text NOT NULL CHECK (account_sid ~ '^AC[0-9a-fA-F]{32}$'),
  service_sid text NOT NULL CHECK (service_sid ~ '^VA[0-9a-fA-F]{32}$'),
  enabled boolean NOT NULL DEFAULT false
);
ALTER TABLE public.profile_review_verify_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.profile_review_verify_settings FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.profile_review_verify_settings TO service_role;

CREATE FUNCTION public.get_profile_review_verify_settings(p_profile_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT jsonb_build_object('accountSid',account_sid,'serviceSid',service_sid)
    FROM public.profile_review_verify_settings WHERE profile_id=p_profile_id AND enabled;
$$;
REVOKE ALL ON FUNCTION public.get_profile_review_verify_settings(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.get_profile_review_verify_settings(uuid) TO service_role;

-- Only service_role can set/read verification identifiers. Existing challenges use the original sender.
ALTER TABLE public.profile_review_challenges
  ADD COLUMN verify_account_sid text CHECK (verify_account_sid ~ '^AC[0-9a-fA-F]{32}$'),
  ADD COLUMN verify_service_sid text CHECK (verify_service_sid ~ '^VA[0-9a-fA-F]{32}$'),
  ADD COLUMN verify_sid text CHECK (verify_sid ~ '^VE[0-9a-fA-F]{32}$'),
  ADD COLUMN verify_checks integer NOT NULL DEFAULT 0 CHECK (verify_checks BETWEEN 0 AND 5),
  ADD CHECK ((verify_account_sid IS NULL) = (verify_sid IS NULL)),
  ADD CHECK ((verify_service_sid IS NULL) = (verify_sid IS NULL));

CREATE FUNCTION public.mark_managed_review_code_sent(p_profile_id uuid,p_challenge_id uuid,p_account_sid text,p_service_sid text,p_verify_sid text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  UPDATE public.profile_review_challenges SET verify_account_sid=p_account_sid,verify_service_sid=p_service_sid,verify_sid=p_verify_sid,sent_at=clock_timestamp()
    WHERE id=p_challenge_id AND profile_id=p_profile_id AND sent_at IS NULL AND consumed_at IS NULL AND expires_at>clock_timestamp()
      AND p_account_sid IS NOT NULL AND p_service_sid IS NOT NULL AND p_verify_sid IS NOT NULL AND public.profile_review_otp_allowed(phone);
  RETURN FOUND;
END $$;

CREATE FUNCTION public.prepare_profile_review_code_check(p_profile_id uuid,p_challenge_id uuid,p_code_hash text,p_verification_id uuid,p_token_hash text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE c public.profile_review_challenges%ROWTYPE;
BEGIN
  SELECT * INTO c FROM public.profile_review_challenges WHERE id=p_challenge_id AND profile_id=p_profile_id FOR UPDATE;
  IF NOT FOUND OR c.sent_at IS NULL OR c.expires_at<=clock_timestamp() THEN RETURN NULL; END IF;
  IF c.verify_sid IS NULL OR c.consumed_at IS NOT NULL THEN
    RETURN public.verify_profile_review_challenge(p_profile_id,p_challenge_id,p_code_hash,p_verification_id,p_token_hash);
  END IF;
  IF c.verify_checks>=5 OR NOT public.profile_reviews_enabled(p_profile_id) OR NOT public.profile_review_otp_allowed(c.phone) THEN RETURN NULL; END IF;
  UPDATE public.profile_review_challenges SET verify_checks=verify_checks+1 WHERE id=c.id;
  RETURN jsonb_build_object('verifySid',c.verify_sid,'serviceSid',c.verify_service_sid,'accountSid',c.verify_account_sid,'phone',c.phone);
END $$;

-- Edge invokes this only after the provider approves this exact verification SID, phone and code.
-- Hash substitution, normal identity/session issuance, and recording the successful action are one transaction.
CREATE FUNCTION public.complete_managed_review_code(p_profile_id uuid,p_challenge_id uuid,p_verify_sid text,p_code_hash text,p_verification_id uuid,p_token_hash text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE c public.profile_review_challenges%ROWTYPE;
BEGIN
  SELECT * INTO c FROM public.profile_review_challenges WHERE id=p_challenge_id AND profile_id=p_profile_id FOR UPDATE;
  IF NOT FOUND OR c.verify_sid IS NULL OR c.verify_sid IS DISTINCT FROM p_verify_sid OR c.verify_checks<1
    OR c.sent_at IS NULL OR c.expires_at<=clock_timestamp() OR NOT public.profile_review_otp_allowed(c.phone)
    OR NOT public.profile_reviews_enabled(p_profile_id) THEN RETURN NULL; END IF;
  IF c.consumed_at IS NULL THEN
    UPDATE public.profile_review_challenges SET code_hash=p_code_hash WHERE id=c.id;
  END IF;
  RETURN public.verify_profile_review_challenge(p_profile_id,p_challenge_id,p_code_hash,p_verification_id,p_token_hash);
END $$;

REVOKE ALL ON FUNCTION public.mark_managed_review_code_sent(uuid,uuid,text,text,text),
  public.prepare_profile_review_code_check(uuid,uuid,text,uuid,text), public.complete_managed_review_code(uuid,uuid,text,text,uuid,text)
  FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.mark_managed_review_code_sent(uuid,uuid,text,text,text),
  public.prepare_profile_review_code_check(uuid,uuid,text,uuid,text), public.complete_managed_review_code(uuid,uuid,text,text,uuid,text)
  TO service_role;
