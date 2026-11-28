-- Private customer service conversations. Marketing permission is independent.
ALTER TABLE public.profile_sms_programs ADD COLUMN inbox_enabled boolean NOT NULL DEFAULT false;
ALTER TABLE public.profile_sms_programs ADD COLUMN two_way_verified_at timestamptz;
CREATE TABLE public.profile_customer_threads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES public.personal_profiles(id) ON DELETE CASCADE,
  phone text NOT NULL CHECK(phone ~ '^\+[1-9][0-9]{7,14}$'),
  review_contact_consent_at timestamptz,
  review_contact_consent_text text,
  review_contact_consent_version integer,
  review_contact_revoked_at timestamptz,
  support_consent_at timestamptz,
  opted_out_at timestamptz,
  last_inbound_at timestamptz,
  last_read_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(profile_id,phone), UNIQUE(id,profile_id)
);
CREATE TABLE public.profile_customer_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id uuid NOT NULL,
  profile_id uuid NOT NULL,
  direction text NOT NULL CHECK(direction IN ('inbound','outbound')),
  body text NOT NULL CHECK(char_length(body) BETWEEN 1 AND 1600),
  status text NOT NULL CHECK(status IN ('received','pending','accepted','delivered','failed','unconfirmed')),
  request_id uuid,
  provider_sid text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY(thread_id,profile_id) REFERENCES public.profile_customer_threads(id,profile_id) ON DELETE CASCADE,
  UNIQUE(thread_id,request_id)
);
CREATE INDEX profile_customer_message_thread_idx ON public.profile_customer_messages(thread_id,created_at DESC);
CREATE INDEX profile_customer_thread_profile_idx ON public.profile_customer_threads(profile_id,updated_at DESC);
CREATE TABLE public.profile_review_contact_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id uuid NOT NULL REFERENCES public.profile_customer_threads(id) ON DELETE CASCADE,
  review_id uuid NOT NULL REFERENCES public.profile_reviews(id) ON DELETE CASCADE,
  submission_id uuid NOT NULL,
  consent boolean NOT NULL,
  consent_text text NOT NULL,
  consent_version integer NOT NULL,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(thread_id,submission_id)
);
ALTER TABLE public.profile_customer_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile_customer_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile_review_contact_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.profile_customer_threads,public.profile_customer_messages,public.profile_review_contact_events FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.profile_customer_threads,public.profile_customer_messages,public.profile_review_contact_events TO service_role;

CREATE FUNCTION public.profile_customer_sender_ready(p_profile_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT EXISTS(SELECT 1 FROM public.profile_sms_programs WHERE profile_id=p_profile_id AND inbox_enabled
   AND sender_status='ready' AND sender_number IS NOT NULL AND nullif(trim(registration_reference),'') IS NOT NULL
   AND sender_verified_at IS NOT NULL AND opt_out_webhook_verified_at IS NOT NULL AND two_way_verified_at IS NOT NULL
   AND terms_url<>'' AND privacy_url<>'') AND public.personal_profile_is_active(p_profile_id) IS TRUE;
$$;
CREATE FUNCTION public.profile_review_contact_text(p_profile_id uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT 'I agree that '||brand_name||' may text me about this review and help resolve any concerns. Optional; not required to review or buy. This does not sign me up for promotions. Message frequency varies. Message and data rates may apply. Reply STOP to opt out or HELP for help.'
 FROM public.profile_sms_programs WHERE profile_id=p_profile_id AND inbox_enabled;
$$;

-- Append private preferences only to the authenticated review capability, never the public feed.
CREATE OR REPLACE FUNCTION public.get_profile_review_session(p_profile_id uuid,p_token_hash text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT jsonb_build_object('expiresAt',s.expires_at,'maskedPhone','••• ••• '||right(i.phone,4),
   'contactConsent',EXISTS(SELECT 1 FROM public.profile_customer_threads t WHERE t.profile_id=i.profile_id AND t.phone=i.phone
     AND t.review_contact_consent_at IS NOT NULL AND t.review_contact_revoked_at IS NULL AND t.opted_out_at IS NULL),
   'review',(SELECT jsonb_build_object('id',r.id,'rating',r.rating,'comment',r.comment,'created_at',r.created_at,'updated_at',r.updated_at,'phone_verified',true)
     FROM public.profile_reviews r WHERE r.profile_id=p_profile_id AND r.reviewer_identity_id=i.id))
 FROM public.profile_review_sessions s JOIN public.profile_review_identities i ON i.id=s.identity_id AND i.profile_id=s.profile_id
 WHERE s.profile_id=p_profile_id AND s.token_hash=p_token_hash AND s.expires_at>now() AND public.profile_reviews_enabled(p_profile_id);
$$;
ALTER FUNCTION public.get_profile_review_config(uuid) RENAME TO get_profile_review_config_without_inbox;
CREATE FUNCTION public.get_profile_review_config(p_profile_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT public.get_profile_review_config_without_inbox(p_profile_id) || jsonb_build_object('contact',
   CASE WHEN public.profile_reviews_enabled(p_profile_id) THEN (SELECT jsonb_build_object(
     'available',inbox_enabled,'brandName',brand_name,'consentVersion',1,'consentText',public.profile_review_contact_text(p_profile_id),
     'smsAvailable',public.profile_customer_sender_ready(p_profile_id),
     'senderNumber',CASE WHEN public.profile_customer_sender_ready(p_profile_id) THEN sender_number ELSE NULL END,
     'termsUrl',terms_url,'privacyUrl',privacy_url)
   FROM public.profile_sms_programs WHERE profile_id=p_profile_id) ELSE NULL END);
$$;

CREATE FUNCTION public.save_verified_profile_review_with_contact(
 p_profile_id uuid,p_token_hash text,p_rating integer,p_comment text,p_submission_id uuid,p_request_hash text,
 p_marketing_consent boolean,p_consent_version integer,p_user_agent text,p_contact_consent boolean,p_contact_version integer
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE saved jsonb; identity public.profile_review_identities%ROWTYPE; thread public.profile_customer_threads%ROWTYPE;
  consent_copy text; contact_status text:='not_requested';
BEGIN
 IF p_contact_consent IS TRUE AND p_contact_version IS DISTINCT FROM 1 THEN RAISE EXCEPTION 'Refresh the review form before trying again.' USING ERRCODE='22023'; END IF;
 saved:=public.save_verified_profile_review(p_profile_id,p_token_hash,p_rating,p_comment,p_submission_id,p_request_hash,p_marketing_consent,p_consent_version,p_user_agent);
 IF p_contact_consent IS NOT NULL THEN
   SELECT i.* INTO identity FROM public.profile_review_identities i JOIN public.profile_review_sessions s ON s.identity_id=i.id AND s.profile_id=i.profile_id
     WHERE s.profile_id=p_profile_id AND s.token_hash=p_token_hash AND s.expires_at>now();
   IF NOT FOUND THEN RAISE EXCEPTION 'Verify your phone again to manage your review.' USING ERRCODE='28000'; END IF;
   consent_copy:=public.profile_review_contact_text(p_profile_id);
   IF consent_copy IS NULL THEN RETURN saved||jsonb_build_object('contactStatus','unavailable'); END IF;
   PERFORM pg_advisory_xact_lock(hashtextextended('customer-thread:'||p_profile_id::text||':'||identity.phone,0));
   SELECT * INTO thread FROM public.profile_customer_threads WHERE profile_id=p_profile_id AND phone=identity.phone FOR UPDATE;
   IF thread.id IS NULL AND p_contact_consent THEN
     INSERT INTO public.profile_customer_threads(profile_id,phone) VALUES(p_profile_id,identity.phone) RETURNING * INTO thread;
   END IF;
   IF thread.id IS NOT NULL THEN
     IF thread.opted_out_at IS NOT NULL OR EXISTS(SELECT 1 FROM public.profile_sms_contacts WHERE profile_id=p_profile_id AND phone=identity.phone AND opted_out_at IS NOT NULL) THEN
       contact_status:='suppressed';
     ELSE
       -- Retries do not duplicate evidence or re-enable a preference revoked later.
       INSERT INTO public.profile_review_contact_events(thread_id,review_id,submission_id,consent,consent_text,consent_version,user_agent)
         VALUES(thread.id,(saved->'review'->>'id')::uuid,p_submission_id,p_contact_consent,consent_copy,1,p_user_agent)
         ON CONFLICT(thread_id,submission_id) DO NOTHING;
       IF FOUND THEN
         UPDATE public.profile_customer_threads SET review_contact_consent_at=CASE WHEN p_contact_consent THEN now() ELSE review_contact_consent_at END,
           review_contact_consent_text=CASE WHEN p_contact_consent THEN consent_copy ELSE review_contact_consent_text END,
           review_contact_consent_version=CASE WHEN p_contact_consent THEN 1 ELSE review_contact_consent_version END,
           review_contact_revoked_at=CASE WHEN p_contact_consent THEN NULL ELSE now() END,updated_at=now() WHERE id=thread.id;
       END IF;
       contact_status:=CASE WHEN p_contact_consent THEN 'allowed' ELSE 'off' END;
     END IF;
   END IF;
 END IF;
 RETURN saved||jsonb_build_object('contactStatus',contact_status);
END $$;

CREATE FUNCTION public.get_profile_customer_inbox(p_profile_id uuid,p_thread_id uuid DEFAULT NULL,p_offset integer DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF NOT public.can_manage_profile_locations(p_profile_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 RETURN jsonb_build_object(
   'senderReady',public.profile_customer_sender_ready(p_profile_id),
   'senderNumber',(SELECT CASE WHEN public.profile_customer_sender_ready(p_profile_id) THEN sender_number ELSE NULL END FROM public.profile_sms_programs WHERE profile_id=p_profile_id),
   'brandName',(SELECT brand_name FROM public.profile_sms_programs WHERE profile_id=p_profile_id),
   'threads',coalesce((SELECT jsonb_agg(q ORDER BY q.updated_at DESC,q.id) FROM (
     SELECT t.id,t.phone,t.updated_at,(t.last_inbound_at IS NOT NULL AND (t.last_read_at IS NULL OR t.last_inbound_at>t.last_read_at)) AS unread,
       (t.opted_out_at IS NULL AND ((t.review_contact_consent_at IS NOT NULL AND t.review_contact_revoked_at IS NULL) OR t.support_consent_at IS NOT NULL)) AS contact_allowed,
       t.opted_out_at IS NOT NULL AS opted_out,
       (SELECT jsonb_build_object('rating',r.rating,'comment',r.comment) FROM public.profile_reviews r JOIN public.profile_review_identities i ON i.id=r.reviewer_identity_id AND i.profile_id=r.profile_id
         WHERE i.profile_id=t.profile_id AND i.phone=t.phone) AS review,
       (SELECT body FROM public.profile_customer_messages WHERE thread_id=t.id ORDER BY created_at DESC,id DESC LIMIT 1) AS last_message
     FROM public.profile_customer_threads t WHERE t.profile_id=p_profile_id
       AND (t.review_contact_consent_at IS NOT NULL OR t.support_consent_at IS NOT NULL)
     ORDER BY t.updated_at DESC,t.id LIMIT 50 OFFSET greatest(0,least(coalesce(p_offset,0),10000))) q),'[]'::jsonb),
   'hasMore',(SELECT count(*)>greatest(0,least(coalesce(p_offset,0),10000))+50 FROM public.profile_customer_threads WHERE profile_id=p_profile_id AND (review_contact_consent_at IS NOT NULL OR support_consent_at IS NOT NULL)),
   'messages',coalesce((SELECT jsonb_agg(q ORDER BY q.created_at,q.id) FROM (
     SELECT id,direction,body,CASE WHEN status='pending' AND created_at<now()-interval '1 minute' THEN 'unconfirmed' ELSE status END AS status,created_at
     FROM public.profile_customer_messages WHERE profile_id=p_profile_id AND thread_id=p_thread_id ORDER BY created_at DESC,id DESC LIMIT 100) q),'[]'::jsonb));
END $$;
CREATE FUNCTION public.mark_profile_customer_thread_read(p_profile_id uuid,p_thread_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF NOT public.can_manage_profile_locations(p_profile_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 UPDATE public.profile_customer_threads SET last_read_at=now() WHERE profile_id=p_profile_id AND id=p_thread_id;
END $$;

-- The signed webhook's To number alone selects the merchant. No body-selected hub IDs.
CREATE FUNCTION public.receive_profile_customer_message(p_sender_number text,p_phone text,p_sid text,p_body text,p_event text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE program public.profile_sms_programs%ROWTYPE; thread public.profile_customer_threads%ROWTYPE;
BEGIN
 SELECT * INTO program FROM public.profile_sms_programs WHERE sender_number=p_sender_number AND inbox_enabled;
 IF NOT FOUND THEN RETURN false; END IF;
 IF p_phone IS NULL OR p_phone !~ '^\+[1-9][0-9]{7,14}$' OR p_event NOT IN ('message','stop','start','help') THEN RETURN true; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('customer-thread:'||program.profile_id::text||':'||p_phone,0));
 IF p_event='help' THEN RETURN true; END IF;
 IF p_event='message' AND (p_sid IS NULL OR p_sid !~ '^SM[0-9a-fA-F]{32}$' OR char_length(p_body) NOT BETWEEN 1 AND 1600) THEN RETURN true; END IF;
 IF p_event='message' AND EXISTS(SELECT 1 FROM public.profile_customer_messages WHERE provider_sid=p_sid) THEN RETURN true; END IF;
 INSERT INTO public.profile_customer_threads(profile_id,phone) VALUES(program.profile_id,p_phone) ON CONFLICT(profile_id,phone) DO NOTHING;
 SELECT * INTO thread FROM public.profile_customer_threads WHERE profile_id=program.profile_id AND phone=p_phone FOR UPDATE;
 IF p_event='stop' THEN
   UPDATE public.profile_customer_threads SET opted_out_at=now(),review_contact_revoked_at=now(),support_consent_at=NULL,updated_at=now() WHERE id=thread.id;
 ELSIF p_event='start' THEN
   -- START restores customer-service permission only; it never opts into promotions.
   UPDATE public.profile_customer_threads SET opted_out_at=NULL,support_consent_at=now(),updated_at=now() WHERE id=thread.id;
 ELSE
   INSERT INTO public.profile_customer_messages(thread_id,profile_id,direction,body,status,provider_sid)
     VALUES(thread.id,program.profile_id,'inbound',p_body,'received',p_sid) ON CONFLICT(provider_sid) DO NOTHING;
   UPDATE public.profile_customer_threads SET support_consent_at=CASE WHEN opted_out_at IS NULL THEN now() ELSE support_consent_at END,
     last_inbound_at=now(),updated_at=now() WHERE id=thread.id;
 END IF;
 RETURN true;
END $$;

CREATE FUNCTION public.reserve_profile_customer_reply(p_profile_id uuid,p_thread_id uuid,p_request_id uuid,p_body text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE thread public.profile_customer_threads%ROWTYPE; prior public.profile_customer_messages%ROWTYPE; program public.profile_sms_programs%ROWTYPE; composed text;
BEGIN
 IF NOT public.can_manage_profile_locations(p_profile_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF p_request_id IS NULL OR p_body IS NULL OR char_length(trim(p_body)) NOT BETWEEN 1 AND 600 THEN RAISE EXCEPTION 'Enter a message of 1 to 600 characters.' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('customer-send:'||p_profile_id::text,0));
 SELECT * INTO thread FROM public.profile_customer_threads WHERE id=p_thread_id AND profile_id=p_profile_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Conversation unavailable.' USING ERRCODE='42501'; END IF;
 SELECT * INTO program FROM public.profile_sms_programs WHERE profile_id=p_profile_id;
 composed:=program.brand_name||': '||trim(p_body)||E'\nReply STOP to opt out.';
 SELECT * INTO prior FROM public.profile_customer_messages WHERE thread_id=thread.id AND request_id=p_request_id;
 IF FOUND THEN
   IF prior.body IS DISTINCT FROM composed THEN RAISE EXCEPTION 'Message already submitted.' USING ERRCODE='22023'; END IF;
   RETURN jsonb_build_object('created',false,'id',prior.id,'status',prior.status);
 END IF;
 IF NOT public.profile_customer_sender_ready(p_profile_id) THEN RAISE EXCEPTION 'Business texting setup is pending.' USING ERRCODE='22023'; END IF;
 IF thread.opted_out_at IS NOT NULL OR NOT ((thread.review_contact_consent_at IS NOT NULL AND thread.review_contact_revoked_at IS NULL) OR thread.support_consent_at IS NOT NULL) THEN
   RAISE EXCEPTION 'This customer has not allowed contact or has opted out.' USING ERRCODE='22023'; END IF;
 IF (SELECT count(*) FROM public.profile_customer_messages WHERE thread_id=thread.id AND direction='outbound' AND created_at>now()-interval '24 hours')>=20
   OR (SELECT count(*) FROM public.profile_customer_messages WHERE profile_id=p_profile_id AND direction='outbound' AND created_at>now()-interval '24 hours')>=200 THEN
   RAISE EXCEPTION 'Daily conversation limit reached.' USING ERRCODE='P0001'; END IF;
 INSERT INTO public.profile_customer_messages(thread_id,profile_id,direction,body,status,request_id)
   VALUES(thread.id,p_profile_id,'outbound',composed,'pending',p_request_id) RETURNING * INTO prior;
 UPDATE public.profile_customer_threads SET updated_at=now() WHERE id=thread.id;
 RETURN jsonb_build_object('created',true,'id',prior.id,'from',program.sender_number,'to',thread.phone,'body',composed,'status','pending');
END $$;
CREATE FUNCTION public.profile_customer_send_allowed(p_message_id uuid,p_sender_number text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT EXISTS(SELECT 1 FROM public.profile_customer_messages m JOIN public.profile_customer_threads t ON t.id=m.thread_id AND t.profile_id=m.profile_id
 JOIN public.profile_sms_programs p ON p.profile_id=m.profile_id
 WHERE m.id=p_message_id AND m.direction='outbound' AND m.status='pending' AND p.sender_number=p_sender_number
 AND public.profile_customer_sender_ready(m.profile_id) AND t.opted_out_at IS NULL
 AND ((t.review_contact_consent_at IS NOT NULL AND t.review_contact_revoked_at IS NULL) OR t.support_consent_at IS NOT NULL));
$$;
CREATE FUNCTION public.update_profile_customer_delivery(p_sender_number text,p_phone text,p_sid text,p_status text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF p_status NOT IN ('delivered','failed','undelivered','sent','queued','accepted') THEN RETURN false; END IF;
 UPDATE public.profile_customer_messages m SET status=CASE WHEN p_status='delivered' THEN 'delivered' WHEN p_status IN ('failed','undelivered') THEN 'failed' ELSE 'accepted' END
 FROM public.profile_customer_threads t,public.profile_sms_programs p
 WHERE m.thread_id=t.id AND m.profile_id=t.profile_id AND p.profile_id=m.profile_id AND p.sender_number=p_sender_number AND t.phone=p_phone
 AND m.provider_sid=p_sid AND m.direction='outbound' AND m.status NOT IN ('delivered','failed');
 RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION public.profile_customer_sender_ready(uuid),public.profile_review_contact_text(uuid),public.get_profile_review_config(uuid),
 public.save_verified_profile_review_with_contact(uuid,text,integer,text,uuid,text,boolean,integer,text,boolean,integer),
 public.receive_profile_customer_message(text,text,text,text,text),public.profile_customer_send_allowed(uuid,text),public.update_profile_customer_delivery(text,text,text,text)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.profile_customer_sender_ready(uuid),public.profile_review_contact_text(uuid),public.get_profile_review_config(uuid),
 public.save_verified_profile_review_with_contact(uuid,text,integer,text,uuid,text,boolean,integer,text,boolean,integer),
 public.receive_profile_customer_message(text,text,text,text,text),public.profile_customer_send_allowed(uuid,text),public.update_profile_customer_delivery(text,text,text,text) TO service_role;
REVOKE ALL ON FUNCTION public.get_profile_customer_inbox(uuid,uuid,integer),public.mark_profile_customer_thread_read(uuid,uuid),public.reserve_profile_customer_reply(uuid,uuid,uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_profile_customer_inbox(uuid,uuid,integer),public.mark_profile_customer_thread_read(uuid,uuid),public.reserve_profile_customer_reply(uuid,uuid,uuid,text) TO authenticated,service_role;
