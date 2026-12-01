-- Separate enrollment for future TapAway reply alerts from review contact and the OTP service.
ALTER TABLE public.profile_sms_programs
  ADD COLUMN reply_alert_preferences_enabled boolean NOT NULL DEFAULT false;

UPDATE public.profile_sms_programs p SET reply_alert_preferences_enabled=true
 WHERE p.profile_id='45f38528-6c08-4d86-a095-54e1cdef73d9'
   AND p.inbox_channel='hub' AND p.inbox_enabled
   AND EXISTS(SELECT 1 FROM public.personal_profiles h WHERE h.id=p.profile_id AND h.username='avmeals');

CREATE FUNCTION public.profile_hub_reply_alert_disclosure(p_profile_id uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT 'I agree to receive automated text alerts from TapAway when ' || p.brand_name ||
    ' replies to my private conversation. Once available, alerts for future replies include a link to this hub. ' ||
    'Private message content stays in the hub. Optional; no purchase or review required. No promotional texts. ' ||
    'Message frequency varies. Message and data rates may apply. Reply STOP to opt out or HELP for help. ' ||
    'I can turn off reply alerts in this conversation.'
    FROM public.profile_sms_programs p
   WHERE p.profile_id=p_profile_id AND p.reply_alert_preferences_enabled AND public.profile_hub_chat_enabled(p_profile_id);
$$;

CREATE FUNCTION public.get_profile_review_delivery_settings(p_profile_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT jsonb_build_object(
    'verify', public.get_profile_review_verify_settings(p_profile_id),
    'replyAlertConsentText', public.profile_hub_reply_alert_disclosure(p_profile_id));
$$;

REVOKE ALL ON FUNCTION public.profile_hub_reply_alert_disclosure(uuid),public.get_profile_review_delivery_settings(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.profile_hub_reply_alert_disclosure(uuid),public.get_profile_review_delivery_settings(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.save_verified_profile_review_with_contact(
 p_profile_id uuid,p_token_hash text,p_rating integer,p_comment text,p_submission_id uuid,p_request_hash text,
 p_marketing_consent boolean,p_consent_version integer,p_user_agent text,p_contact_consent boolean,p_contact_version integer
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE saved jsonb; identity public.profile_review_identities%ROWTYPE; thread public.profile_hub_threads%ROWTYPE; allowed boolean; copy text; preserve_alerts boolean;
BEGIN
 IF NOT public.profile_hub_chat_enabled(p_profile_id) THEN
   RETURN public.save_verified_profile_review_with_sms_contact(p_profile_id,p_token_hash,p_rating,p_comment,p_submission_id,p_request_hash,p_marketing_consent,p_consent_version,p_user_agent,p_contact_consent,p_contact_version);
 END IF;
 IF p_contact_consent IS TRUE AND coalesce(p_contact_version, 0) NOT IN (2,3) THEN RAISE EXCEPTION 'Refresh the review form before trying again.' USING ERRCODE='22023'; END IF;
 saved:=public.save_verified_profile_review(p_profile_id,p_token_hash,p_rating,p_comment,p_submission_id,p_request_hash,p_marketing_consent,p_consent_version,p_user_agent);
 IF p_contact_consent IS NULL THEN RETURN saved; END IF;
 SELECT i.* INTO identity FROM public.profile_review_identities i JOIN public.profile_review_sessions s ON s.identity_id=i.id AND s.profile_id=i.profile_id
   WHERE s.profile_id=p_profile_id AND s.token_hash=p_token_hash AND s.expires_at>now();
 IF NOT FOUND THEN RAISE EXCEPTION 'Verify your phone again to manage your review.' USING ERRCODE='28000'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('hub-thread:'||p_profile_id::text||':'||identity.id::text,0));
 INSERT INTO public.profile_hub_threads(profile_id,identity_id) VALUES(p_profile_id,identity.id) ON CONFLICT(profile_id,identity_id) DO NOTHING;
 SELECT * INTO thread FROM public.profile_hub_threads WHERE profile_id=p_profile_id AND identity_id=identity.id FOR UPDATE;
 copy:=CASE WHEN p_contact_version=3 THEN public.profile_hub_only_contact_text(p_profile_id) ELSE public.profile_hub_contact_text(p_profile_id) END;
 preserve_alerts:=thread.notify_consent_version IS NOT DISTINCT FROM 4 OR public.profile_hub_reply_alert_disclosure(p_profile_id) IS NOT NULL;
 allowed:=p_contact_consent AND p_contact_version=2 AND NOT preserve_alerts AND public.profile_review_otp_allowed(identity.phone);
 INSERT INTO public.profile_hub_contact_events(thread_id,request_id,kind,contact_allowed,notification_consent,consent_text,consent_version,user_agent)
   VALUES(thread.id,p_submission_id,'review',p_contact_consent,allowed,copy,coalesce(p_contact_version,2),left(p_user_agent,500)) ON CONFLICT DO NOTHING;
 IF FOUND THEN
   UPDATE public.profile_hub_threads SET review_contact_allowed=p_contact_consent,
     closed_at=CASE WHEN p_contact_consent THEN NULL ELSE closed_at END,
     -- A separate alert preference can only change through the verified preference action.
     notify_consent_at=CASE WHEN preserve_alerts THEN notify_consent_at WHEN allowed THEN now() END,
     notify_consent_text=CASE WHEN preserve_alerts THEN notify_consent_text WHEN coalesce(p_contact_version,2)=2 THEN copy END,
     notify_consent_version=CASE WHEN preserve_alerts THEN notify_consent_version ELSE coalesce(p_contact_version,2) END,
     updated_at=now() WHERE id=thread.id;
 END IF;
 SELECT * INTO thread FROM public.profile_hub_threads WHERE id=thread.id;
 RETURN saved||jsonb_build_object('contactStatus',CASE WHEN thread.review_contact_allowed AND thread.closed_at IS NULL THEN 'allowed' ELSE 'off' END,'replyAlerts',thread.notify_consent_at IS NOT NULL AND public.profile_review_otp_allowed(identity.phone));
END $$;

CREATE OR REPLACE FUNCTION public.profile_hub_customer_action(p_profile_id uuid,p_token_hash text,p_action text,p_body text DEFAULT NULL,p_request_id uuid DEFAULT NULL,p_notify boolean DEFAULT NULL,p_consent_version integer DEFAULT NULL,p_user_agent text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE identity public.profile_review_identities%ROWTYPE; thread public.profile_hub_threads%ROWTYPE; prior public.profile_hub_messages%ROWTYPE; copy text; notify boolean; preserve_alerts boolean;
BEGIN
 IF NOT public.profile_hub_chat_enabled(p_profile_id) THEN RAISE EXCEPTION 'Conversation unavailable.' USING ERRCODE='42501'; END IF;
 SELECT i.* INTO identity FROM public.profile_review_identities i JOIN public.profile_review_sessions s ON s.identity_id=i.id AND s.profile_id=i.profile_id
   WHERE s.profile_id=p_profile_id AND s.token_hash=p_token_hash AND s.expires_at>now();
 IF NOT FOUND THEN RAISE EXCEPTION 'Verify your phone again to manage your review.' USING ERRCODE='28000'; END IF;
 IF p_action NOT IN ('conversation','send_message','message_preferences','close_conversation') OR p_action IS NULL THEN RAISE EXCEPTION 'Invalid conversation action.' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('hub-thread:'||p_profile_id::text||':'||identity.id::text,0));
 SELECT * INTO thread FROM public.profile_hub_threads WHERE profile_id=p_profile_id AND identity_id=identity.id FOR UPDATE;
 IF p_action IN ('send_message','message_preferences','close_conversation') THEN
   IF p_request_id IS NULL OR (p_action<>'close_conversation' AND (p_notify IS NULL
     OR coalesce(p_consent_version,0) NOT IN (2,3,4)
     OR (p_consent_version=3 AND p_notify)
     OR (p_consent_version=4 AND p_action<>'message_preferences'))) THEN RAISE EXCEPTION 'Refresh the conversation before trying again.' USING ERRCODE='22023'; END IF;
   IF p_action='send_message' AND (p_body IS NULL OR char_length(trim(p_body)) NOT BETWEEN 1 AND 600) THEN RAISE EXCEPTION 'Enter a message of 1 to 600 characters.' USING ERRCODE='22023'; END IF;
   IF p_action='message_preferences' AND p_consent_version=4 THEN
     copy:=public.profile_hub_reply_alert_disclosure(p_profile_id);
     IF copy IS NULL THEN RAISE EXCEPTION 'Reply alert preferences are unavailable.' USING ERRCODE='42501'; END IF;
     IF p_notify AND (thread.closed_at IS NOT NULL OR NOT public.profile_review_otp_allowed(identity.phone)) THEN
       RAISE EXCEPTION 'Reply alerts are unavailable for this conversation.' USING ERRCODE='22023';
     END IF;
   END IF;
   IF thread.id IS NULL THEN
     INSERT INTO public.profile_hub_threads(profile_id,identity_id) VALUES(p_profile_id,identity.id) RETURNING * INTO thread;
   END IF;
   copy:=CASE WHEN p_action='close_conversation' THEN 'Close conversation'
     WHEN p_consent_version=4 THEN copy
     WHEN p_consent_version IS DISTINCT FROM 3 THEN public.profile_hub_contact_text(p_profile_id)
     WHEN p_action='send_message' THEN 'Sending lets this business reply privately here. It does not sign you up for offers.'
     ELSE 'Private inbox replies only.' END;
   notify:=p_consent_version IN (2,4) AND p_notify IS TRUE AND public.profile_review_otp_allowed(identity.phone);
   -- Old clients include a cached alert checkbox in every ordinary message. It cannot
   -- override a separately recorded choice or undo a STOP, close, or explicit opt-out.
   preserve_alerts:=(thread.notify_consent_version IS NOT DISTINCT FROM 4 OR public.profile_hub_reply_alert_disclosure(p_profile_id) IS NOT NULL)
     AND p_consent_version IS DISTINCT FROM 4 AND p_action<>'close_conversation';
   IF p_action='send_message' THEN
     SELECT * INTO prior FROM public.profile_hub_messages WHERE thread_id=thread.id AND request_id=p_request_id;
     IF prior.id IS NOT NULL AND (prior.body IS DISTINCT FROM trim(p_body) OR prior.direction<>'inbound') THEN RAISE EXCEPTION 'Message already submitted.' USING ERRCODE='22023'; END IF;
     IF prior.id IS NULL THEN
       IF (SELECT count(*) FROM public.profile_hub_messages WHERE thread_id=thread.id AND direction='inbound' AND created_at>now()-interval '1 hour')>=30 THEN RAISE EXCEPTION 'Please wait before sending more messages.' USING ERRCODE='P0001'; END IF;
       INSERT INTO public.profile_hub_messages(thread_id,profile_id,direction,body,request_id) VALUES(thread.id,p_profile_id,'inbound',trim(p_body),p_request_id);
     END IF;
   END IF;
   INSERT INTO public.profile_hub_contact_events(thread_id,request_id,kind,contact_allowed,notification_consent,consent_text,consent_version,user_agent)
     VALUES(thread.id,p_request_id,CASE WHEN p_action='send_message' THEN 'message' ELSE 'preferences' END,CASE WHEN p_action='message_preferences' AND p_consent_version=4
     THEN thread.closed_at IS NULL AND (thread.review_contact_allowed OR thread.customer_started_at IS NOT NULL)
     ELSE p_action<>'close_conversation' END,
     notify AND p_action<>'close_conversation' AND preserve_alerts IS NOT TRUE,
     copy,coalesce(p_consent_version,2),left(p_user_agent,500)) ON CONFLICT DO NOTHING;
   IF FOUND THEN
     UPDATE public.profile_hub_threads SET
       customer_started_at=CASE WHEN p_action='send_message' THEN now() ELSE customer_started_at END,
       closed_at=CASE WHEN p_action='send_message' THEN NULL WHEN p_action='close_conversation' THEN now() ELSE closed_at END,
       review_contact_allowed=CASE WHEN p_action='close_conversation' THEN false ELSE review_contact_allowed END,
       notify_consent_at=CASE
         WHEN preserve_alerts THEN notify_consent_at
         WHEN notify AND p_action<>'close_conversation' THEN
           CASE WHEN notify_consent_version=4 AND notify_consent_at IS NOT NULL THEN notify_consent_at ELSE clock_timestamp() END END,
       notify_consent_text=CASE
         WHEN preserve_alerts OR (notify_consent_version=4 AND p_action='close_conversation') THEN notify_consent_text
         WHEN coalesce(p_consent_version,2) IN (2,4) THEN copy END,
       notify_consent_version=CASE WHEN preserve_alerts THEN notify_consent_version WHEN notify_consent_version=4 THEN 4 ELSE coalesce(p_consent_version,2) END,
       updated_at=now() WHERE id=thread.id;
   END IF;
 END IF;
 IF thread.id IS NOT NULL THEN
   UPDATE public.profile_hub_threads SET customer_read_at=now() WHERE id=thread.id RETURNING * INTO thread;
 END IF;
 RETURN jsonb_build_object('success',true,'brandName',(SELECT brand_name FROM public.profile_sms_programs WHERE profile_id=p_profile_id),
   'closed',thread.closed_at IS NOT NULL,'reviewContact',coalesce(thread.review_contact_allowed AND thread.closed_at IS NULL,false),
   'notifications',thread.notify_consent_at IS NOT NULL AND public.profile_review_otp_allowed(identity.phone),
   'smsSuppressed',NOT public.profile_review_otp_allowed(identity.phone),'consentVersion',2,'consentText',public.profile_hub_contact_text(p_profile_id),
   'messages',coalesce((SELECT jsonb_agg(q ORDER BY q.created_at,q.id) FROM (
     SELECT m.id,m.direction,m.body,m.created_at,CASE WHEN m.direction='inbound' AND thread.owner_read_at>=m.created_at THEN 'read' ELSE 'sent' END AS status
     FROM public.profile_hub_messages m WHERE m.thread_id=thread.id AND m.profile_id=p_profile_id ORDER BY m.created_at DESC,m.id DESC LIMIT 100) q),'[]'::jsonb));
END $$;

-- A delayed claim must not notify about a reply written before the customer's opt-in.
CREATE OR REPLACE FUNCTION public.claim_profile_hub_notification(p_message_id uuid,p_transport_ready boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE m public.profile_hub_messages%ROWTYPE; t public.profile_hub_threads%ROWTYPE; phone text; state text; brand text; slug text;
BEGIN
 SELECT * INTO m FROM public.profile_hub_messages WHERE id=p_message_id AND direction='outbound'; IF NOT FOUND THEN RETURN NULL; END IF;
 SELECT * INTO t FROM public.profile_hub_threads WHERE id=m.thread_id AND profile_id=m.profile_id FOR UPDATE;
 IF EXISTS(SELECT 1 FROM public.profile_hub_notifications WHERE message_id=m.id) THEN RETURN jsonb_build_object('claimed',false); END IF;
 SELECT i.phone INTO phone FROM public.profile_review_identities i WHERE i.id=t.identity_id AND i.profile_id=t.profile_id;
 SELECT p.brand_name,h.username INTO brand,slug FROM public.profile_sms_programs p JOIN public.personal_profiles h ON h.id=p.profile_id WHERE p.profile_id=t.profile_id;
 state:=CASE WHEN t.notify_consent_at IS NULL OR (t.notify_consent_version=4 AND t.notify_consent_at>m.created_at) THEN 'not_requested' WHEN t.closed_at IS NOT NULL OR NOT public.profile_review_otp_allowed(phone) OR NOT public.profile_hub_chat_enabled(t.profile_id) THEN 'suppressed'
   WHEN (t.notify_consent_version=4 AND public.profile_hub_reply_alert_disclosure(t.profile_id) IS NULL) OR p_transport_ready IS DISTINCT FROM true THEN 'unavailable' ELSE 'pending' END;
 IF state='pending' AND (EXISTS(SELECT 1 FROM public.profile_hub_notifications n JOIN public.profile_hub_messages x ON x.id=n.message_id WHERE x.thread_id=t.id AND n.status IN ('pending','accepted','delivered','unconfirmed') AND n.created_at>now()-interval '5 minutes')
   OR (SELECT count(*) FROM public.profile_hub_notifications n JOIN public.profile_hub_messages x ON x.id=n.message_id WHERE x.thread_id=t.id AND n.status IN ('pending','accepted','delivered','unconfirmed') AND n.created_at>now()-interval '24 hours')>=6) THEN state:='throttled'; END IF;
 INSERT INTO public.profile_hub_notifications(message_id,status) VALUES(m.id,state);
 RETURN jsonb_build_object('claimed',state='pending','status',state,'phone',CASE WHEN state='pending' THEN phone END,'brandName',brand,'username',slug);
END $$;
CREATE OR REPLACE FUNCTION public.profile_hub_notification_allowed(p_message_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT EXISTS(SELECT 1 FROM public.profile_hub_notifications n JOIN public.profile_hub_messages m ON m.id=n.message_id
 JOIN public.profile_hub_threads t ON t.id=m.thread_id AND t.profile_id=m.profile_id JOIN public.profile_review_identities i ON i.id=t.identity_id AND i.profile_id=t.profile_id
 WHERE n.message_id=p_message_id AND n.status='pending' AND t.closed_at IS NULL AND t.notify_consent_at IS NOT NULL
 AND (t.notify_consent_version IS DISTINCT FROM 4 OR (t.notify_consent_at<=m.created_at AND public.profile_hub_reply_alert_disclosure(t.profile_id) IS NOT NULL)) AND public.profile_review_otp_allowed(i.phone) AND public.profile_hub_chat_enabled(t.profile_id));
$$;
