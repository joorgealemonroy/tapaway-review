-- Customer conversations live in TapAway. SMS is only an optional notification.
ALTER TABLE public.profile_sms_programs ADD COLUMN inbox_channel text NOT NULL DEFAULT 'sms' CHECK(inbox_channel IN ('sms','hub'));
ALTER TABLE public.profile_sms_programs ADD COLUMN platform_sms_status text NOT NULL DEFAULT 'pending' CHECK(platform_sms_status IN ('pending','ready','paused'));
ALTER TABLE public.profile_sms_programs ADD COLUMN platform_registration_reference text;
ALTER TABLE public.profile_sms_programs ADD COLUMN platform_sms_verified_at timestamptz;
CREATE TABLE public.profile_hub_threads (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), profile_id uuid NOT NULL REFERENCES public.personal_profiles(id) ON DELETE CASCADE,
 identity_id uuid NOT NULL REFERENCES public.profile_review_identities(id) ON DELETE CASCADE,
 review_contact_allowed boolean NOT NULL DEFAULT false, customer_started_at timestamptz, closed_at timestamptz,
 notify_consent_at timestamptz, notify_consent_text text, notify_consent_version integer,
 customer_read_at timestamptz, owner_read_at timestamptz, updated_at timestamptz NOT NULL DEFAULT now(), created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(identity_id,profile_id) REFERENCES public.profile_review_identities(id,profile_id) ON DELETE CASCADE,
 UNIQUE(profile_id,identity_id), UNIQUE(id,profile_id)
);
CREATE TABLE public.profile_hub_messages (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), profile_id uuid NOT NULL,
 thread_id uuid NOT NULL, direction text NOT NULL CHECK(direction IN ('inbound','outbound')),
 body text NOT NULL CHECK(char_length(body) BETWEEN 1 AND 600), request_id uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(thread_id,profile_id) REFERENCES public.profile_hub_threads(id,profile_id) ON DELETE CASCADE,
 UNIQUE(thread_id,request_id)
);
CREATE INDEX profile_hub_messages_thread_idx ON public.profile_hub_messages(thread_id,created_at DESC,id DESC);
CREATE INDEX profile_hub_threads_profile_idx ON public.profile_hub_threads(profile_id,updated_at DESC);
CREATE TABLE public.profile_hub_contact_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), thread_id uuid NOT NULL REFERENCES public.profile_hub_threads(id) ON DELETE CASCADE,
 request_id uuid NOT NULL, kind text NOT NULL CHECK(kind IN ('review','message','preferences')),
 contact_allowed boolean NOT NULL, notification_consent boolean NOT NULL, consent_text text NOT NULL, consent_version integer NOT NULL,
 user_agent text, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(thread_id,request_id,kind)
);
CREATE TABLE public.profile_hub_notifications (
 message_id uuid PRIMARY KEY REFERENCES public.profile_hub_messages(id) ON DELETE CASCADE,
 status text NOT NULL CHECK(status IN ('pending','accepted','delivered','failed','unconfirmed','unavailable','suppressed','throttled','not_requested')),
 provider_sid text UNIQUE, created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.profile_hub_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile_hub_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile_hub_contact_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile_hub_notifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.profile_hub_threads,public.profile_hub_messages,public.profile_hub_contact_events,public.profile_hub_notifications FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.profile_hub_threads,public.profile_hub_messages,public.profile_hub_contact_events,public.profile_hub_notifications TO service_role;

CREATE FUNCTION public.profile_hub_chat_enabled(p_profile_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT public.profile_reviews_enabled(p_profile_id) AND EXISTS(SELECT 1 FROM public.profile_sms_programs WHERE profile_id=p_profile_id AND inbox_enabled AND inbox_channel='hub');
$$;
CREATE FUNCTION public.profile_hub_contact_text(p_profile_id uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT 'I allow '||brand_name||' to reply privately about my review in this TapAway hub. I also agree to automated TapAway text notifications when they reply. The conversation stays in the hub. Optional; not required to review or buy. No promotional texts from this choice. Frequency varies. Message and data rates may apply. Reply STOP to stop TapAway texts or HELP for help. I can close the conversation or turn off reply alerts in the hub.'
 FROM public.profile_sms_programs WHERE profile_id=p_profile_id AND inbox_channel='hub' AND inbox_enabled;
$$;
ALTER FUNCTION public.get_profile_review_config(uuid) RENAME TO get_profile_review_config_before_hub;
CREATE FUNCTION public.get_profile_review_config(p_profile_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE result jsonb;
BEGIN
 result:=public.get_profile_review_config_before_hub(p_profile_id);
 IF public.profile_hub_chat_enabled(p_profile_id) THEN
   result:=result||jsonb_build_object('otpConsentVersion',2,'otpConsentText','By tapping Send code, I agree to receive a one-time TapAway text to verify my phone for reviews and private hub messages. Standard message and data rates may apply. This does not sign me up for offers.');
   result:=jsonb_set(result,'{contact}',(SELECT jsonb_build_object('available',true,'channel','hub','brandName',brand_name,
     'consentVersion',2,'consentText',public.profile_hub_contact_text(p_profile_id),'smsAvailable',false,'senderNumber',NULL,'termsUrl',terms_url,'privacyUrl',privacy_url)
     FROM public.profile_sms_programs WHERE profile_id=p_profile_id));
 END IF;
 RETURN result;
END $$;
ALTER FUNCTION public.get_profile_review_session(uuid,text) RENAME TO get_profile_review_session_before_hub;
CREATE FUNCTION public.get_profile_review_session(p_profile_id uuid,p_token_hash text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE result jsonb;
BEGIN
 result:=public.get_profile_review_session_before_hub(p_profile_id,p_token_hash);
 IF result IS NOT NULL AND public.profile_hub_chat_enabled(p_profile_id) THEN
   result:=result||jsonb_build_object('contactConsent',EXISTS(SELECT 1 FROM public.profile_hub_threads t
     JOIN public.profile_review_sessions s ON s.identity_id=t.identity_id AND s.profile_id=t.profile_id
     WHERE s.profile_id=p_profile_id AND s.token_hash=p_token_hash AND s.expires_at>now() AND t.review_contact_allowed AND t.closed_at IS NULL));
 END IF;
 RETURN result;
END $$;

ALTER FUNCTION public.save_verified_profile_review_with_contact(uuid,text,integer,text,uuid,text,boolean,integer,text,boolean,integer) RENAME TO save_verified_profile_review_with_sms_contact;
CREATE FUNCTION public.save_verified_profile_review_with_contact(
 p_profile_id uuid,p_token_hash text,p_rating integer,p_comment text,p_submission_id uuid,p_request_hash text,
 p_marketing_consent boolean,p_consent_version integer,p_user_agent text,p_contact_consent boolean,p_contact_version integer
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE saved jsonb; identity public.profile_review_identities%ROWTYPE; thread public.profile_hub_threads%ROWTYPE; allowed boolean; copy text;
BEGIN
 IF NOT public.profile_hub_chat_enabled(p_profile_id) THEN
   RETURN public.save_verified_profile_review_with_sms_contact(p_profile_id,p_token_hash,p_rating,p_comment,p_submission_id,p_request_hash,p_marketing_consent,p_consent_version,p_user_agent,p_contact_consent,p_contact_version);
 END IF;
 IF p_contact_consent IS TRUE AND p_contact_version IS DISTINCT FROM 2 THEN RAISE EXCEPTION 'Refresh the review form before trying again.' USING ERRCODE='22023'; END IF;
 saved:=public.save_verified_profile_review(p_profile_id,p_token_hash,p_rating,p_comment,p_submission_id,p_request_hash,p_marketing_consent,p_consent_version,p_user_agent);
 IF p_contact_consent IS NULL THEN RETURN saved; END IF;
 SELECT i.* INTO identity FROM public.profile_review_identities i JOIN public.profile_review_sessions s ON s.identity_id=i.id AND s.profile_id=i.profile_id
   WHERE s.profile_id=p_profile_id AND s.token_hash=p_token_hash AND s.expires_at>now();
 IF NOT FOUND THEN RAISE EXCEPTION 'Verify your phone again to manage your review.' USING ERRCODE='28000'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('hub-thread:'||p_profile_id::text||':'||identity.id::text,0));
 INSERT INTO public.profile_hub_threads(profile_id,identity_id) VALUES(p_profile_id,identity.id) ON CONFLICT(profile_id,identity_id) DO NOTHING;
 SELECT * INTO thread FROM public.profile_hub_threads WHERE profile_id=p_profile_id AND identity_id=identity.id FOR UPDATE;
 copy:=public.profile_hub_contact_text(p_profile_id);
 allowed:=p_contact_consent AND public.profile_review_otp_allowed(identity.phone);
 INSERT INTO public.profile_hub_contact_events(thread_id,request_id,kind,contact_allowed,notification_consent,consent_text,consent_version,user_agent)
   VALUES(thread.id,p_submission_id,'review',p_contact_consent,allowed,copy,2,left(p_user_agent,500)) ON CONFLICT DO NOTHING;
 IF FOUND THEN
   UPDATE public.profile_hub_threads SET review_contact_allowed=p_contact_consent,
     closed_at=CASE WHEN p_contact_consent THEN NULL ELSE closed_at END,
     notify_consent_at=CASE WHEN allowed THEN now() ELSE NULL END,notify_consent_text=copy,notify_consent_version=2,updated_at=now() WHERE id=thread.id;
 END IF;
 SELECT * INTO thread FROM public.profile_hub_threads WHERE id=thread.id;
 RETURN saved||jsonb_build_object('contactStatus',CASE WHEN thread.review_contact_allowed AND thread.closed_at IS NULL THEN 'allowed' ELSE 'off' END,'replyAlerts',thread.notify_consent_at IS NOT NULL AND public.profile_review_otp_allowed(identity.phone));
END $$;

-- Only the verified customer capability can read or write their side of a conversation.
CREATE FUNCTION public.profile_hub_customer_action(p_profile_id uuid,p_token_hash text,p_action text,p_body text DEFAULT NULL,p_request_id uuid DEFAULT NULL,p_notify boolean DEFAULT NULL,p_consent_version integer DEFAULT NULL,p_user_agent text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE identity public.profile_review_identities%ROWTYPE; thread public.profile_hub_threads%ROWTYPE; prior public.profile_hub_messages%ROWTYPE; result jsonb; copy text; notify boolean;
BEGIN
 IF NOT public.profile_hub_chat_enabled(p_profile_id) THEN RAISE EXCEPTION 'Conversation unavailable.' USING ERRCODE='42501'; END IF;
 SELECT i.* INTO identity FROM public.profile_review_identities i JOIN public.profile_review_sessions s ON s.identity_id=i.id AND s.profile_id=i.profile_id
   WHERE s.profile_id=p_profile_id AND s.token_hash=p_token_hash AND s.expires_at>now();
 IF NOT FOUND THEN RAISE EXCEPTION 'Verify your phone again to manage your review.' USING ERRCODE='28000'; END IF;
 IF p_action NOT IN ('conversation','send_message','message_preferences','close_conversation') OR p_action IS NULL THEN RAISE EXCEPTION 'Invalid conversation action.' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('hub-thread:'||p_profile_id::text||':'||identity.id::text,0));
 SELECT * INTO thread FROM public.profile_hub_threads WHERE profile_id=p_profile_id AND identity_id=identity.id FOR UPDATE;
 IF p_action IN ('send_message','message_preferences','close_conversation') THEN
   IF p_request_id IS NULL OR (p_action<>'close_conversation' AND (p_notify IS NULL OR p_consent_version IS DISTINCT FROM 2)) THEN RAISE EXCEPTION 'Refresh the conversation before trying again.' USING ERRCODE='22023'; END IF;
   IF p_action='send_message' AND (p_body IS NULL OR char_length(trim(p_body)) NOT BETWEEN 1 AND 600) THEN RAISE EXCEPTION 'Enter a message of 1 to 600 characters.' USING ERRCODE='22023'; END IF;
   IF thread.id IS NULL THEN
     INSERT INTO public.profile_hub_threads(profile_id,identity_id) VALUES(p_profile_id,identity.id) RETURNING * INTO thread;
   END IF;
   copy:=public.profile_hub_contact_text(p_profile_id); notify:=p_notify IS TRUE AND public.profile_review_otp_allowed(identity.phone);
   IF p_action='send_message' THEN
     SELECT * INTO prior FROM public.profile_hub_messages WHERE thread_id=thread.id AND request_id=p_request_id;
     IF prior.id IS NOT NULL AND (prior.body IS DISTINCT FROM trim(p_body) OR prior.direction<>'inbound') THEN RAISE EXCEPTION 'Message already submitted.' USING ERRCODE='22023'; END IF;
     IF prior.id IS NULL THEN
       IF (SELECT count(*) FROM public.profile_hub_messages WHERE thread_id=thread.id AND direction='inbound' AND created_at>now()-interval '1 hour')>=30 THEN RAISE EXCEPTION 'Please wait before sending more messages.' USING ERRCODE='P0001'; END IF;
       INSERT INTO public.profile_hub_messages(thread_id,profile_id,direction,body,request_id) VALUES(thread.id,p_profile_id,'inbound',trim(p_body),p_request_id);
     END IF;
   END IF;
   INSERT INTO public.profile_hub_contact_events(thread_id,request_id,kind,contact_allowed,notification_consent,consent_text,consent_version,user_agent)
     VALUES(thread.id,p_request_id,CASE WHEN p_action='send_message' THEN 'message' ELSE 'preferences' END,p_action<>'close_conversation',notify AND p_action<>'close_conversation',copy,2,left(p_user_agent,500)) ON CONFLICT DO NOTHING;
   IF FOUND THEN
     UPDATE public.profile_hub_threads SET
       customer_started_at=CASE WHEN p_action='send_message' THEN now() ELSE customer_started_at END,
       closed_at=CASE WHEN p_action='send_message' THEN NULL WHEN p_action='close_conversation' THEN now() ELSE closed_at END,
       review_contact_allowed=CASE WHEN p_action='close_conversation' THEN false ELSE review_contact_allowed END,
       notify_consent_at=CASE WHEN notify AND p_action<>'close_conversation' THEN now() ELSE NULL END,
       notify_consent_text=copy,notify_consent_version=2,updated_at=now() WHERE id=thread.id;
   END IF;
 END IF;
 IF thread.id IS NOT NULL THEN
   UPDATE public.profile_hub_threads SET customer_read_at=now() WHERE id=thread.id RETURNING * INTO thread;
 END IF;
 RETURN jsonb_build_object('success',true,'brandName',(SELECT brand_name FROM public.profile_sms_programs WHERE profile_id=p_profile_id),
   'closed',thread.closed_at IS NOT NULL,'notifications',thread.notify_consent_at IS NOT NULL AND public.profile_review_otp_allowed(identity.phone),
   'smsSuppressed',NOT public.profile_review_otp_allowed(identity.phone),'consentVersion',2,'consentText',public.profile_hub_contact_text(p_profile_id),
   'messages',coalesce((SELECT jsonb_agg(q ORDER BY q.created_at,q.id) FROM (
     SELECT m.id,m.direction,m.body,m.created_at,CASE WHEN m.direction='inbound' AND thread.owner_read_at>=m.created_at THEN 'read' ELSE 'sent' END AS status
     FROM public.profile_hub_messages m WHERE m.thread_id=thread.id AND m.profile_id=p_profile_id ORDER BY m.created_at DESC,m.id DESC LIMIT 100) q),'[]'::jsonb));
END $$;

ALTER FUNCTION public.get_profile_customer_inbox(uuid,uuid,integer) RENAME TO get_profile_customer_inbox_sms;
CREATE FUNCTION public.get_profile_customer_inbox(p_profile_id uuid,p_thread_id uuid DEFAULT NULL,p_offset integer DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF NOT public.can_manage_profile_locations(p_profile_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profile_sms_programs WHERE profile_id=p_profile_id AND inbox_channel='hub') THEN RETURN public.get_profile_customer_inbox_sms(p_profile_id,p_thread_id,p_offset); END IF;
 RETURN jsonb_build_object('channel','hub','senderReady',public.profile_hub_chat_enabled(p_profile_id),'senderNumber',NULL,
   'brandName',(SELECT brand_name FROM public.profile_sms_programs WHERE profile_id=p_profile_id),
   'threads',coalesce((SELECT jsonb_agg(q ORDER BY q.updated_at DESC,q.id) FROM (
     SELECT t.id,i.phone,t.updated_at,EXISTS(SELECT 1 FROM public.profile_hub_messages WHERE thread_id=t.id AND direction='inbound' AND (t.owner_read_at IS NULL OR created_at>t.owner_read_at)) AS unread,
       t.closed_at IS NULL AND (t.review_contact_allowed OR t.customer_started_at IS NOT NULL) AS contact_allowed,t.closed_at IS NOT NULL AS opted_out,
       (SELECT jsonb_build_object('rating',r.rating,'comment',r.comment) FROM public.profile_reviews r WHERE r.profile_id=t.profile_id AND r.reviewer_identity_id=t.identity_id) AS review,
       (SELECT body FROM public.profile_hub_messages WHERE thread_id=t.id ORDER BY created_at DESC,id DESC LIMIT 1) AS last_message
     FROM public.profile_hub_threads t JOIN public.profile_review_identities i ON i.id=t.identity_id AND i.profile_id=t.profile_id
     WHERE t.profile_id=p_profile_id AND (t.review_contact_allowed OR t.customer_started_at IS NOT NULL OR EXISTS(SELECT 1 FROM public.profile_hub_messages WHERE thread_id=t.id))
     ORDER BY t.updated_at DESC,t.id LIMIT 50 OFFSET greatest(0,least(coalesce(p_offset,0),10000))) q),'[]'::jsonb),
   'hasMore',(SELECT count(*)>greatest(0,least(coalesce(p_offset,0),10000))+50 FROM public.profile_hub_threads t WHERE profile_id=p_profile_id AND (review_contact_allowed OR customer_started_at IS NOT NULL OR EXISTS(SELECT 1 FROM public.profile_hub_messages WHERE thread_id=t.id))),
   'messages',coalesce((SELECT jsonb_agg(q ORDER BY q.created_at,q.id) FROM (
     SELECT m.id,m.direction,m.body,m.created_at,CASE WHEN m.direction='outbound' AND t.customer_read_at>=m.created_at THEN 'read' ELSE 'sent' END AS status,
       CASE WHEN n.status='pending' AND n.created_at<now()-interval '1 minute' THEN 'unconfirmed' ELSE n.status END AS notification_status
     FROM public.profile_hub_messages m JOIN public.profile_hub_threads t ON t.id=m.thread_id AND t.profile_id=m.profile_id
     LEFT JOIN public.profile_hub_notifications n ON n.message_id=m.id
     WHERE m.profile_id=p_profile_id AND m.thread_id=p_thread_id ORDER BY m.created_at DESC,m.id DESC LIMIT 100) q),'[]'::jsonb));
END $$;
ALTER FUNCTION public.mark_profile_customer_thread_read(uuid,uuid) RENAME TO mark_profile_customer_sms_thread_read;
CREATE FUNCTION public.mark_profile_customer_thread_read(p_profile_id uuid,p_thread_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF NOT public.can_manage_profile_locations(p_profile_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF public.profile_hub_chat_enabled(p_profile_id) THEN UPDATE public.profile_hub_threads SET owner_read_at=now() WHERE profile_id=p_profile_id AND id=p_thread_id;
 ELSE PERFORM public.mark_profile_customer_sms_thread_read(p_profile_id,p_thread_id); END IF;
END $$;
ALTER FUNCTION public.reserve_profile_customer_reply(uuid,uuid,uuid,text) RENAME TO reserve_profile_customer_sms_reply;
CREATE FUNCTION public.reserve_profile_customer_reply(p_profile_id uuid,p_thread_id uuid,p_request_id uuid,p_body text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE thread public.profile_hub_threads%ROWTYPE; prior public.profile_hub_messages%ROWTYPE;
BEGIN
 IF NOT public.can_manage_profile_locations(p_profile_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profile_sms_programs WHERE profile_id=p_profile_id AND inbox_channel='hub') THEN RETURN public.reserve_profile_customer_sms_reply(p_profile_id,p_thread_id,p_request_id,p_body); END IF;
 IF NOT public.profile_hub_chat_enabled(p_profile_id) THEN RAISE EXCEPTION 'Conversation unavailable.' USING ERRCODE='42501'; END IF;
 IF p_request_id IS NULL OR p_body IS NULL OR char_length(trim(p_body)) NOT BETWEEN 1 AND 600 THEN RAISE EXCEPTION 'Enter a message of 1 to 600 characters.' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('hub-reply:'||p_profile_id::text,0));
 SELECT * INTO thread FROM public.profile_hub_threads WHERE id=p_thread_id AND profile_id=p_profile_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Conversation unavailable.' USING ERRCODE='42501'; END IF;
 SELECT * INTO prior FROM public.profile_hub_messages WHERE thread_id=thread.id AND request_id=p_request_id;
 IF FOUND THEN
   IF prior.direction<>'outbound' OR prior.body IS DISTINCT FROM trim(p_body) THEN RAISE EXCEPTION 'Message already submitted.' USING ERRCODE='22023'; END IF;
   RETURN jsonb_build_object('channel','hub','created',false,'id',prior.id,'status','sent','notificationStatus',(SELECT status FROM public.profile_hub_notifications WHERE message_id=prior.id));
 END IF;
 IF thread.closed_at IS NOT NULL OR NOT(thread.review_contact_allowed OR thread.customer_started_at IS NOT NULL) THEN RAISE EXCEPTION 'This customer has not allowed contact or has opted out.' USING ERRCODE='22023'; END IF;
 IF (SELECT count(*) FROM public.profile_hub_messages WHERE thread_id=thread.id AND direction='outbound' AND created_at>now()-interval '24 hours')>=30
 OR (SELECT count(*) FROM public.profile_hub_messages WHERE profile_id=p_profile_id AND direction='outbound' AND created_at>now()-interval '24 hours')>=300 THEN RAISE EXCEPTION 'Daily conversation limit reached.' USING ERRCODE='P0001'; END IF;
 INSERT INTO public.profile_hub_messages(thread_id,profile_id,direction,body,request_id) VALUES(thread.id,p_profile_id,'outbound',trim(p_body),p_request_id) RETURNING * INTO prior;
 UPDATE public.profile_hub_threads SET updated_at=now() WHERE id=thread.id;
 RETURN jsonb_build_object('channel','hub','created',true,'id',prior.id,'status','sent');
END $$;

-- Claim each notification once. The customer message is already durable even if SMS fails.
CREATE FUNCTION public.claim_profile_hub_notification(p_message_id uuid,p_transport_ready boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE m public.profile_hub_messages%ROWTYPE; t public.profile_hub_threads%ROWTYPE; phone text; state text; brand text; slug text;
BEGIN
 SELECT * INTO m FROM public.profile_hub_messages WHERE id=p_message_id AND direction='outbound'; IF NOT FOUND THEN RETURN NULL; END IF;
 SELECT * INTO t FROM public.profile_hub_threads WHERE id=m.thread_id AND profile_id=m.profile_id FOR UPDATE;
 IF EXISTS(SELECT 1 FROM public.profile_hub_notifications WHERE message_id=m.id) THEN RETURN jsonb_build_object('claimed',false); END IF;
 SELECT i.phone INTO phone FROM public.profile_review_identities i WHERE i.id=t.identity_id AND i.profile_id=t.profile_id;
 SELECT p.brand_name,h.username INTO brand,slug FROM public.profile_sms_programs p JOIN public.personal_profiles h ON h.id=p.profile_id WHERE p.profile_id=t.profile_id;
 state:=CASE WHEN t.notify_consent_at IS NULL THEN 'not_requested' WHEN t.closed_at IS NOT NULL OR NOT public.profile_review_otp_allowed(phone) OR NOT public.profile_hub_chat_enabled(t.profile_id) THEN 'suppressed'
   WHEN p_transport_ready IS DISTINCT FROM true THEN 'unavailable' ELSE 'pending' END;
 IF state='pending' AND (EXISTS(SELECT 1 FROM public.profile_hub_notifications n JOIN public.profile_hub_messages x ON x.id=n.message_id WHERE x.thread_id=t.id AND n.status IN ('pending','accepted','delivered','unconfirmed') AND n.created_at>now()-interval '5 minutes')
   OR (SELECT count(*) FROM public.profile_hub_notifications n JOIN public.profile_hub_messages x ON x.id=n.message_id WHERE x.thread_id=t.id AND n.status IN ('pending','accepted','delivered','unconfirmed') AND n.created_at>now()-interval '24 hours')>=6) THEN state:='throttled'; END IF;
 INSERT INTO public.profile_hub_notifications(message_id,status) VALUES(m.id,state);
 RETURN jsonb_build_object('claimed',state='pending','status',state,'phone',CASE WHEN state='pending' THEN phone END,'brandName',brand,'username',slug);
END $$;
CREATE FUNCTION public.profile_hub_notification_allowed(p_message_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT EXISTS(SELECT 1 FROM public.profile_hub_notifications n JOIN public.profile_hub_messages m ON m.id=n.message_id
 JOIN public.profile_hub_threads t ON t.id=m.thread_id AND t.profile_id=m.profile_id JOIN public.profile_review_identities i ON i.id=t.identity_id AND i.profile_id=t.profile_id
 WHERE n.message_id=p_message_id AND n.status='pending' AND t.closed_at IS NULL AND t.notify_consent_at IS NOT NULL AND public.profile_review_otp_allowed(i.phone) AND public.profile_hub_chat_enabled(t.profile_id));
$$;
CREATE FUNCTION public.update_profile_hub_notification_delivery(p_sid text,p_phone text,p_status text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 UPDATE public.profile_hub_notifications n SET status=CASE WHEN p_status='delivered' THEN 'delivered' WHEN p_status IN ('failed','undelivered') THEN 'failed' ELSE n.status END
 FROM public.profile_hub_messages m,public.profile_hub_threads t,public.profile_review_identities i
 WHERE n.provider_sid=p_sid AND m.id=n.message_id AND t.id=m.thread_id AND t.profile_id=m.profile_id AND i.id=t.identity_id AND i.profile_id=t.profile_id AND i.phone=p_phone AND n.status NOT IN ('failed','delivered');
 RETURN FOUND;
END $$;
CREATE FUNCTION public.set_profile_platform_sms_stop(p_phone text,p_stop boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE contact public.profile_sms_contacts%ROWTYPE;
BEGIN
 IF p_phone IS NULL OR p_phone !~ '^\+[1-9][0-9]{7,14}$' THEN RETURN; END IF;
 IF p_stop THEN
   PERFORM public.suppress_profile_review_otp(p_phone);
   UPDATE public.profile_hub_threads t SET notify_consent_at=NULL FROM public.profile_review_identities i WHERE i.id=t.identity_id AND i.profile_id=t.profile_id AND i.phone=p_phone;
   FOR contact IN SELECT c.* FROM public.profile_sms_contacts c JOIN public.profile_sms_programs p ON p.profile_id=c.profile_id WHERE c.phone=p_phone AND p.inbox_channel='hub' AND c.opted_out_at IS NULL LOOP
     UPDATE public.profile_sms_contacts SET opted_out_at=now(),ordering_opt_in=false,offers_opt_in=false,updated_at=now() WHERE id=contact.id;
     UPDATE public.profile_location_subscriptions SET revoked_at=now() WHERE contact_id=contact.id AND revoked_at IS NULL;
     UPDATE public.personal_email_captures SET sms_opt_in=false,sms_marketing_opt_in=false,sms_transactional_opt_in=false WHERE id=contact.capture_id;
     INSERT INTO public.profile_sms_consent_events(profile_id,contact_id,topic,action,source) VALUES(contact.profile_id,contact.id,'all','opt_out','verified-tapaway-stop');
   END LOOP;
 ELSE
   -- A signed START enables future verification and explicit new choices, never marketing.
   DELETE FROM public.profile_review_otp_suppressions WHERE phone=p_phone;
 END IF;
END $$;

REVOKE ALL ON FUNCTION public.profile_hub_chat_enabled(uuid),public.profile_hub_contact_text(uuid),public.get_profile_review_config(uuid),public.get_profile_review_session(uuid,text),
 public.save_verified_profile_review_with_contact(uuid,text,integer,text,uuid,text,boolean,integer,text,boolean,integer),
 public.profile_hub_customer_action(uuid,text,text,text,uuid,boolean,integer,text),public.claim_profile_hub_notification(uuid,boolean),public.profile_hub_notification_allowed(uuid),public.update_profile_hub_notification_delivery(text,text,text),public.set_profile_platform_sms_stop(text,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.profile_hub_chat_enabled(uuid),public.profile_hub_contact_text(uuid),public.get_profile_review_config(uuid),public.get_profile_review_session(uuid,text),
 public.save_verified_profile_review_with_contact(uuid,text,integer,text,uuid,text,boolean,integer,text,boolean,integer),
 public.profile_hub_customer_action(uuid,text,text,text,uuid,boolean,integer,text),public.claim_profile_hub_notification(uuid,boolean),public.profile_hub_notification_allowed(uuid),public.update_profile_hub_notification_delivery(text,text,text),public.set_profile_platform_sms_stop(text,boolean) TO service_role;
REVOKE ALL ON FUNCTION public.get_profile_customer_inbox(uuid,uuid,integer),public.mark_profile_customer_thread_read(uuid,uuid),public.reserve_profile_customer_reply(uuid,uuid,uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_profile_customer_inbox(uuid,uuid,integer),public.mark_profile_customer_thread_read(uuid,uuid),public.reserve_profile_customer_reply(uuid,uuid,uuid,text) TO authenticated,service_role;
-- This preference does not attest SMS activation or send a notification.
UPDATE public.profile_sms_programs SET inbox_channel='hub',inbox_enabled=true,updated_at=now() WHERE profile_id='45f38528-6c08-4d86-a095-54e1cdef73d9'
 AND EXISTS(SELECT 1 FROM public.personal_profiles WHERE id=profile_id AND username='avmeals');

-- Platform updates use explicit TapAway consent and a separately verified platform registration.
ALTER FUNCTION public.profile_sms_consent_text(uuid,text) RENAME TO profile_sms_consent_text_before_hub;
CREATE FUNCTION public.profile_sms_consent_text(p_profile_id uuid,p_topic text)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT CASE WHEN EXISTS(SELECT 1 FROM public.profile_sms_programs WHERE profile_id=p_profile_id AND inbox_channel='hub')
 THEN replace(replace(public.profile_sms_consent_text_before_hub(p_profile_id,p_topic),'texts with updates and offers from ','TapAway texts with updates and offers from '),'marketing text messages from ','TapAway marketing text messages from ')
 ELSE public.profile_sms_consent_text_before_hub(p_profile_id,p_topic) END;
$$;
ALTER FUNCTION public.get_profile_location_sms_recipients(uuid,text,uuid) RENAME TO get_profile_location_sms_recipients_before_hub;
CREATE FUNCTION public.get_profile_location_sms_recipients(p_profile_id uuid,p_campaign_type text,p_location_id uuid DEFAULT NULL)
RETURNS TABLE(phone text,capture_id uuid) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT r.phone,r.capture_id FROM public.get_profile_location_sms_recipients_before_hub(p_profile_id,p_campaign_type,p_location_id) r
 WHERE NOT EXISTS(SELECT 1 FROM public.profile_sms_programs WHERE profile_id=p_profile_id AND inbox_channel='hub') OR public.profile_review_otp_allowed(r.phone);
$$;
CREATE OR REPLACE FUNCTION public.profile_location_sms_recipient_allowed(p_profile_id uuid,p_phone text,p_campaign_type text,p_location_id uuid,p_sender_number text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT EXISTS(SELECT 1 FROM public.get_profile_location_sms_recipients(p_profile_id,p_campaign_type,p_location_id) r WHERE r.phone=p_phone)
 AND public.personal_profile_is_active(p_profile_id)
 AND EXISTS(SELECT 1 FROM public.profile_sms_programs p WHERE p.profile_id=p_profile_id AND
   ((p.inbox_channel='sms' AND p.sender_status='ready' AND p.sender_number=p_sender_number)
   OR (p.inbox_channel='hub' AND p.platform_sms_status='ready' AND nullif(trim(p.platform_registration_reference),'') IS NOT NULL AND p.platform_sms_verified_at IS NOT NULL AND p_sender_number ~ '^\+[1-9][0-9]{7,14}$')));
$$;
ALTER FUNCTION public.get_profile_sms_dashboard(uuid) RENAME TO get_profile_sms_dashboard_before_hub;
CREATE FUNCTION public.get_profile_sms_dashboard(p_profile_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE result jsonb; program public.profile_sms_programs%ROWTYPE;
BEGIN
 result:=public.get_profile_sms_dashboard_before_hub(p_profile_id);
 SELECT * INTO program FROM public.profile_sms_programs WHERE profile_id=p_profile_id;
 IF program.inbox_channel='hub' THEN
   result:=jsonb_set(result,'{program}',result->'program'||jsonb_build_object('channel','hub','sender_status',program.platform_sms_status,
     'sender_ready',program.platform_sms_status='ready' AND nullif(trim(program.platform_registration_reference),'') IS NOT NULL AND program.platform_sms_verified_at IS NOT NULL));
 END IF;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.profile_sms_consent_text(uuid,text),public.get_profile_location_sms_recipients(uuid,text,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.profile_sms_consent_text(uuid,text),public.get_profile_location_sms_recipients(uuid,text,uuid) TO service_role;
REVOKE ALL ON FUNCTION public.get_profile_sms_dashboard(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_profile_sms_dashboard(uuid) TO authenticated,service_role;
UPDATE public.profile_sms_programs SET consent_version=consent_version+1 WHERE profile_id='45f38528-6c08-4d86-a095-54e1cdef73d9' AND inbox_channel='hub';

-- A hub message uses the same verified identity with accurate, versioned code consent.
ALTER TABLE public.profile_review_challenges DROP CONSTRAINT profile_review_challenges_otp_consent_version_check;
ALTER TABLE public.profile_review_challenges ADD CONSTRAINT profile_review_challenges_otp_consent_version_check CHECK(otp_consent_version IN (1,2));
ALTER FUNCTION public.create_profile_review_challenge(uuid,text,uuid,text,boolean,integer,text) RENAME TO create_profile_review_challenge_before_hub;
CREATE FUNCTION public.create_profile_review_challenge(p_profile_id uuid,p_phone text,p_challenge_id uuid,p_code_hash text,p_otp_consent boolean,p_otp_consent_version integer,p_user_agent text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF p_otp_consent_version=2 AND NOT public.profile_hub_chat_enabled(p_profile_id) THEN RAISE EXCEPTION 'Check your phone number and verification consent.' USING ERRCODE='22023'; END IF;
 PERFORM public.create_profile_review_challenge_before_hub(p_profile_id,p_phone,p_challenge_id,p_code_hash,p_otp_consent,CASE WHEN p_otp_consent_version=2 THEN 1 ELSE p_otp_consent_version END,p_user_agent);
 IF p_otp_consent_version=2 THEN
   UPDATE public.profile_review_challenges SET otp_consent_version=2,otp_consent_text='By tapping Send code, I agree to receive a one-time TapAway text to verify my phone for reviews and private hub messages. Standard message and data rates may apply. This does not sign me up for offers.' WHERE id=p_challenge_id AND profile_id=p_profile_id;
 END IF;
END $$;
REVOKE ALL ON FUNCTION public.create_profile_review_challenge(uuid,text,uuid,text,boolean,integer,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.create_profile_review_challenge(uuid,text,uuid,text,boolean,integer,text) TO service_role;
