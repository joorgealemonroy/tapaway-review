-- Optional transactional email for private replies. Confirmation grants access to no customer data.
ALTER TABLE public.profile_sms_programs
  ADD COLUMN email_reply_alerts_enabled boolean NOT NULL DEFAULT false;

UPDATE public.profile_sms_programs p SET email_reply_alerts_enabled = true
 WHERE p.profile_id = '45f38528-6c08-4d86-a095-54e1cdef73d9'
   AND p.inbox_enabled AND p.inbox_channel = 'hub'
   AND EXISTS (SELECT 1 FROM public.personal_profiles h WHERE h.id = p.profile_id AND h.username = 'avmeals');

CREATE TABLE public.profile_hub_email_enrollments (
  id uuid PRIMARY KEY,
  thread_id uuid NOT NULL REFERENCES public.profile_hub_threads(id) ON DELETE CASCADE,
  email text,
  email_key bytea NOT NULL,
  code_hash text,
  attempts integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz NOT NULL,
  confirmed_at timestamptz,
  revoked_at timestamptz,
  consent_version integer NOT NULL DEFAULT 1,
  consent_text text NOT NULL DEFAULT 'Email me when the business replies to this private conversation. Each alert includes a link to the hub. I can turn email alerts off at any time.'
);
CREATE UNIQUE INDEX profile_hub_email_current_idx ON public.profile_hub_email_enrollments(thread_id) WHERE revoked_at IS NULL;
CREATE INDEX profile_hub_email_thread_requests_idx ON public.profile_hub_email_enrollments(thread_id, created_at DESC);
CREATE INDEX profile_hub_email_address_requests_idx ON public.profile_hub_email_enrollments(email_key, created_at DESC);

CREATE TABLE public.profile_hub_email_notifications (
  message_id uuid PRIMARY KEY REFERENCES public.profile_hub_messages(id) ON DELETE CASCADE,
  enrollment_id uuid NOT NULL REFERENCES public.profile_hub_email_enrollments(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('pending','accepted','failed','unconfirmed','suppressed')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE public.profile_hub_email_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile_hub_email_notifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.profile_hub_email_enrollments, public.profile_hub_email_notifications FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.profile_hub_email_enrollments, public.profile_hub_email_notifications TO service_role;

CREATE FUNCTION public.profile_hub_email_enabled(p_profile_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT EXISTS (SELECT 1 FROM public.profile_sms_programs
    WHERE profile_id = p_profile_id AND email_reply_alerts_enabled AND public.profile_hub_chat_enabled(p_profile_id));
$$;

CREATE OR REPLACE FUNCTION public.get_profile_review_delivery_settings(p_profile_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT jsonb_build_object(
    'verify', public.get_profile_review_verify_settings(p_profile_id),
    'replyAlertConsentText', public.profile_hub_reply_alert_disclosure(p_profile_id),
    'emailReplyAlerts', public.profile_hub_email_enabled(p_profile_id));
$$;

-- Use the provider's recorded bounce/complaint feedback for both confirmation and reply mail.
CREATE FUNCTION public.profile_hub_email_address_allowed(p_email text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT p_email IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.email_sends s WHERE lower(s.to_email) = p_email
      AND (s.status = 'bounced' OR s.delivery_status IN ('bounced','complained')));
$$;

CREATE FUNCTION public.profile_hub_email_state(p_thread_id uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT coalesce((SELECT jsonb_build_object(
      'status', CASE WHEN confirmed_at IS NULL THEN 'pending' ELSE 'on' END,
      'maskedEmail', left(email,1) || '•••@' || split_part(email,'@',2),
      'challengeId', id)
    FROM public.profile_hub_email_enrollments WHERE thread_id = p_thread_id AND revoked_at IS NULL
      AND (confirmed_at IS NOT NULL OR expires_at > now())), '{"status":"off"}'::jsonb);
$$;

-- Mutations share the hub's per-identity lock with messaging and the existing row lock with owner replies.
CREATE FUNCTION public.lock_profile_hub_email_thread(p_profile_id uuid, p_token_hash text, p_create boolean)
RETURNS public.profile_hub_threads LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE reviewer_id uuid; target public.profile_hub_threads%ROWTYPE;
BEGIN
  SELECT s.identity_id INTO reviewer_id FROM public.profile_review_sessions s
    WHERE s.profile_id = p_profile_id AND s.token_hash = p_token_hash AND s.expires_at > now();
  IF NOT FOUND THEN RAISE EXCEPTION 'Phone verification expired.' USING ERRCODE = '28000'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('hub-thread:' || p_profile_id::text || ':' || reviewer_id::text, 0));
  IF p_create THEN
    INSERT INTO public.profile_hub_threads(profile_id, identity_id) VALUES(p_profile_id, reviewer_id) ON CONFLICT DO NOTHING;
  END IF;
  SELECT t.* INTO target FROM public.profile_hub_threads t
    WHERE t.profile_id = p_profile_id AND t.identity_id = reviewer_id FOR UPDATE;
  RETURN target;
END $$;

CREATE FUNCTION public.request_profile_hub_email_code(
  p_profile_id uuid, p_token_hash text, p_challenge_id uuid, p_email text, p_code_hash text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE target public.profile_hub_threads%ROWTYPE; prior public.profile_hub_email_enrollments%ROWTYPE;
  address text := lower(trim(p_email)); address_key bytea; stamp timestamptz := clock_timestamp();
BEGIN
  IF NOT public.profile_hub_email_enabled(p_profile_id) THEN RAISE EXCEPTION 'Email alerts unavailable.' USING ERRCODE='42501'; END IF;
  IF address IS NULL OR length(address)>254 OR address !~ '^[^[:space:]@<>]+@[^[:space:]@<>]+[.][^[:space:]@<>]+$'
    OR p_challenge_id IS NULL OR p_code_hash IS NULL OR p_code_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Invalid email confirmation request.' USING ERRCODE='22023';
  END IF;
  target := public.lock_profile_hub_email_thread(p_profile_id, p_token_hash, true);
  IF target.closed_at IS NOT NULL THEN RAISE EXCEPTION 'Conversation is closed.' USING ERRCODE='22023'; END IF;
  address_key := sha256(convert_to(address,'UTF8'));
  SELECT * INTO prior FROM public.profile_hub_email_enrollments WHERE id = p_challenge_id;
  IF FOUND THEN
    IF prior.thread_id <> target.id OR prior.email_key <> address_key THEN
      RAISE EXCEPTION 'Invalid email confirmation request.' USING ERRCODE='22023';
    END IF;
    RETURN jsonb_build_object('send', false, 'emailAlerts', public.profile_hub_email_state(target.id));
  END IF;
  IF EXISTS (SELECT 1 FROM public.profile_hub_email_enrollments WHERE thread_id=target.id AND revoked_at IS NULL AND confirmed_at IS NOT NULL) THEN
    RAISE EXCEPTION 'Turn off the current email alert first.' USING ERRCODE='22023';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('hub-email-address:' || address, 0));
  IF EXISTS (SELECT 1 FROM public.profile_hub_email_enrollments
       WHERE (thread_id=target.id OR email_key=address_key) AND created_at>stamp-interval '1 minute')
     OR (SELECT count(*) FROM public.profile_hub_email_enrollments WHERE thread_id=target.id AND created_at>stamp-interval '1 day')>=6
     OR (SELECT count(*) FROM public.profile_hub_email_enrollments WHERE email_key=address_key AND created_at>stamp-interval '1 day')>=6 THEN
    RAISE EXCEPTION 'Please wait before requesting another email.' USING ERRCODE='P0001';
  END IF;
  IF NOT public.profile_hub_email_address_allowed(address) THEN RAISE EXCEPTION 'Email unavailable.' USING ERRCODE='22023'; END IF;
  UPDATE public.profile_hub_email_enrollments SET revoked_at=stamp, email=NULL, code_hash=NULL
    WHERE thread_id=target.id AND revoked_at IS NULL;
  INSERT INTO public.profile_hub_email_enrollments(id,thread_id,email,email_key,code_hash,created_at,expires_at)
    VALUES(p_challenge_id,target.id,address,address_key,p_code_hash,stamp,stamp+interval '10 minutes');
  RETURN jsonb_build_object('send', true, 'emailAlerts', public.profile_hub_email_state(target.id));
END $$;

CREATE FUNCTION public.confirm_profile_hub_email_code(
  p_profile_id uuid, p_token_hash text, p_challenge_id uuid, p_code_hash text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE target public.profile_hub_threads%ROWTYPE; current_enrollment public.profile_hub_email_enrollments%ROWTYPE;
  valid boolean := false;
BEGIN
  IF NOT public.profile_hub_email_enabled(p_profile_id) THEN RAISE EXCEPTION 'Email alerts unavailable.' USING ERRCODE='42501'; END IF;
  target := public.lock_profile_hub_email_thread(p_profile_id, p_token_hash, false);
  IF target.closed_at IS NULL AND target.id IS NOT NULL THEN
    SELECT * INTO current_enrollment FROM public.profile_hub_email_enrollments
      WHERE id=p_challenge_id AND thread_id=target.id AND revoked_at IS NULL FOR UPDATE;
    IF FOUND AND current_enrollment.confirmed_at IS NOT NULL THEN
      valid := true; -- Lost response after successful verification of this same address.
    ELSIF FOUND AND current_enrollment.expires_at>clock_timestamp() THEN
      valid := coalesce(current_enrollment.code_hash=p_code_hash,false);
      IF valid THEN
        UPDATE public.profile_hub_email_enrollments SET confirmed_at=clock_timestamp(), code_hash=NULL WHERE id=p_challenge_id;
      ELSE
        UPDATE public.profile_hub_email_enrollments SET attempts=attempts+1,
          revoked_at=CASE WHEN attempts>=4 THEN clock_timestamp() END,
          email=CASE WHEN attempts<4 THEN email END, code_hash=CASE WHEN attempts<4 THEN code_hash END
          WHERE id=p_challenge_id;
      END IF;
    END IF;
  END IF;
  RETURN jsonb_build_object('success', valid, 'emailAlerts', public.profile_hub_email_state(target.id));
END $$;

CREATE FUNCTION public.fail_profile_hub_email_code(p_profile_id uuid, p_challenge_id uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog AS $$
  UPDATE public.profile_hub_email_enrollments e SET revoked_at=clock_timestamp(), email=NULL, code_hash=NULL
    FROM public.profile_hub_threads t WHERE e.id=p_challenge_id AND t.id=e.thread_id AND t.profile_id=p_profile_id
      AND e.confirmed_at IS NULL AND e.revoked_at IS NULL;
$$;

CREATE FUNCTION public.disable_profile_hub_email(p_profile_id uuid, p_token_hash text, p_request_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE target public.profile_hub_threads%ROWTYPE;
BEGIN
  target := public.lock_profile_hub_email_thread(p_profile_id, p_token_hash, false);
  UPDATE public.profile_hub_email_enrollments SET revoked_at=clock_timestamp(), email=NULL, code_hash=NULL
    WHERE thread_id=target.id AND id=p_request_id AND revoked_at IS NULL;
  RETURN jsonb_build_object('success', true, 'emailAlerts', public.profile_hub_email_state(target.id));
END $$;

-- Revocation stays effective when an older client later reopens the same conversation.
CREATE FUNCTION public.close_profile_hub_email() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  UPDATE public.profile_hub_email_enrollments SET revoked_at=clock_timestamp(), email=NULL, code_hash=NULL
    WHERE thread_id=NEW.id AND revoked_at IS NULL;
  RETURN NEW;
END $$;
CREATE TRIGGER close_profile_hub_email AFTER UPDATE OF closed_at ON public.profile_hub_threads
  FOR EACH ROW WHEN (NEW.closed_at IS NOT NULL AND OLD.closed_at IS DISTINCT FROM NEW.closed_at)
  EXECUTE FUNCTION public.close_profile_hub_email();

ALTER FUNCTION public.profile_hub_customer_action(uuid,text,text,text,uuid,boolean,integer,text) RENAME TO profile_hub_customer_action_before_email;
CREATE FUNCTION public.profile_hub_customer_action(p_profile_id uuid,p_token_hash text,p_action text,p_body text DEFAULT NULL,p_request_id uuid DEFAULT NULL,p_notify boolean DEFAULT NULL,p_consent_version integer DEFAULT NULL,p_user_agent text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE result jsonb; thread_id uuid;
BEGIN
  result := public.profile_hub_customer_action_before_email(p_profile_id,p_token_hash,p_action,p_body,p_request_id,p_notify,p_consent_version,p_user_agent);
  IF public.profile_hub_email_enabled(p_profile_id) THEN
    SELECT t.id INTO thread_id FROM public.profile_hub_threads t JOIN public.profile_review_sessions s
      ON s.profile_id=t.profile_id AND s.identity_id=t.identity_id WHERE s.profile_id=p_profile_id AND s.token_hash=p_token_hash AND s.expires_at>now();
    result := result || jsonb_build_object('emailAlerts', public.profile_hub_email_state(thread_id));
  END IF;
  RETURN result;
END $$;

CREATE FUNCTION public.claim_profile_hub_email_notification(p_message_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE msg public.profile_hub_messages%ROWTYPE; target public.profile_hub_threads%ROWTYPE;
  enrolled public.profile_hub_email_enrollments%ROWTYPE; last_status text; brand text; slug text;
BEGIN
  SELECT * INTO msg FROM public.profile_hub_messages WHERE id=p_message_id AND direction='outbound';
  IF NOT FOUND OR NOT public.profile_hub_email_enabled(msg.profile_id) THEN RETURN NULL; END IF;
  SELECT * INTO target FROM public.profile_hub_threads WHERE id=msg.thread_id AND profile_id=msg.profile_id FOR UPDATE;
  SELECT status INTO last_status FROM public.profile_hub_email_notifications WHERE message_id=msg.id;
  IF FOUND THEN RETURN jsonb_build_object('claimed',false,'status',last_status); END IF;
  SELECT * INTO enrolled FROM public.profile_hub_email_enrollments WHERE thread_id=target.id
    AND revoked_at IS NULL AND confirmed_at<=msg.created_at;
  IF NOT FOUND OR target.closed_at IS NOT NULL THEN RETURN NULL; END IF;
  last_status := CASE WHEN public.profile_hub_email_address_allowed(enrolled.email) THEN 'pending' ELSE 'suppressed' END;
  INSERT INTO public.profile_hub_email_notifications(message_id,enrollment_id,status) VALUES(msg.id,enrolled.id,last_status);
  IF last_status='suppressed' THEN RETURN jsonb_build_object('claimed',false,'status',last_status); END IF;
  SELECT p.brand_name,h.username INTO brand,slug FROM public.profile_sms_programs p JOIN public.personal_profiles h ON h.id=p.profile_id WHERE p.profile_id=msg.profile_id;
  RETURN jsonb_build_object('claimed',true,'email',enrolled.email,'brandName',brand,'username',slug,'status',last_status);
END $$;

CREATE FUNCTION public.profile_hub_email_notification_allowed(p_message_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT EXISTS(SELECT 1 FROM public.profile_hub_email_notifications n
    JOIN public.profile_hub_messages m ON m.id=n.message_id
    JOIN public.profile_hub_threads t ON t.id=m.thread_id
    JOIN public.profile_hub_email_enrollments e ON e.id=n.enrollment_id AND e.thread_id=t.id
    WHERE m.id=p_message_id AND m.direction='outbound' AND n.status='pending'
      AND e.revoked_at IS NULL AND e.confirmed_at<=m.created_at AND t.closed_at IS NULL
      AND public.profile_hub_email_enabled(t.profile_id) AND public.profile_hub_email_address_allowed(e.email));
$$;
CREATE FUNCTION public.finish_profile_hub_email_notification(p_message_id uuid, p_status text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
  UPDATE public.profile_hub_email_notifications SET status=p_status WHERE message_id=p_message_id AND status='pending'
    AND p_status IN ('accepted','failed','suppressed','unconfirmed');
$$;

-- The existing owner/admin authorization scopes messages before this projection adds an email receipt.
ALTER FUNCTION public.get_profile_customer_inbox(uuid,uuid,integer) RENAME TO get_profile_customer_inbox_before_email;
CREATE FUNCTION public.get_profile_customer_inbox(p_profile_id uuid,p_thread_id uuid DEFAULT NULL,p_offset integer DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE result jsonb; messages jsonb; email_preference text;
BEGIN
  result := public.get_profile_customer_inbox_before_email(p_profile_id,p_thread_id,p_offset);
  IF p_thread_id IS NULL OR result->>'channel' IS DISTINCT FROM 'hub' THEN RETURN result; END IF;
  IF public.profile_hub_email_enabled(p_profile_id) THEN
    SELECT public.profile_hub_email_state(t.id)->>'status' INTO email_preference
      FROM public.profile_hub_threads t WHERE t.id=p_thread_id AND t.profile_id=p_profile_id
        AND (t.review_contact_allowed OR t.customer_started_at IS NOT NULL OR EXISTS (
          SELECT 1 FROM public.profile_hub_messages m WHERE m.thread_id=t.id));
    IF FOUND THEN result := result || jsonb_build_object('email_alert_preference',email_preference); END IF;
  END IF;
  SELECT coalesce(jsonb_agg(item.value || jsonb_build_object('email_notification_status',
    CASE WHEN n.status='pending' AND n.created_at<now()-interval '1 minute' THEN 'unconfirmed' ELSE n.status END)
    ORDER BY item.ord),'[]'::jsonb) INTO messages
    FROM jsonb_array_elements(result->'messages') WITH ORDINALITY AS item(value,ord)
    LEFT JOIN public.profile_hub_email_notifications n ON n.message_id=(item.value->>'id')::uuid;
  RETURN jsonb_set(result,'{messages}',messages);
END $$;

REVOKE ALL ON FUNCTION
  public.profile_hub_email_enabled(uuid), public.profile_hub_email_address_allowed(text), public.profile_hub_email_state(uuid),
  public.lock_profile_hub_email_thread(uuid,text,boolean), public.request_profile_hub_email_code(uuid,text,uuid,text,text),
  public.confirm_profile_hub_email_code(uuid,text,uuid,text), public.fail_profile_hub_email_code(uuid,uuid),
  public.disable_profile_hub_email(uuid,text,uuid), public.close_profile_hub_email(),
  public.profile_hub_customer_action(uuid,text,text,text,uuid,boolean,integer,text), public.claim_profile_hub_email_notification(uuid),
  public.profile_hub_email_notification_allowed(uuid), public.finish_profile_hub_email_notification(uuid,text)
FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION
  public.profile_hub_email_enabled(uuid), public.profile_hub_email_address_allowed(text), public.profile_hub_email_state(uuid),
  public.lock_profile_hub_email_thread(uuid,text,boolean), public.request_profile_hub_email_code(uuid,text,uuid,text,text),
  public.confirm_profile_hub_email_code(uuid,text,uuid,text), public.fail_profile_hub_email_code(uuid,uuid),
  public.disable_profile_hub_email(uuid,text,uuid), public.profile_hub_customer_action(uuid,text,text,text,uuid,boolean,integer,text),
  public.claim_profile_hub_email_notification(uuid), public.profile_hub_email_notification_allowed(uuid),
  public.finish_profile_hub_email_notification(uuid,text)
TO service_role;
REVOKE ALL ON FUNCTION public.get_profile_customer_inbox(uuid,uuid,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_profile_customer_inbox(uuid,uuid,integer) TO authenticated,service_role;
