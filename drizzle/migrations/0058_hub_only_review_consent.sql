-- Version 3 permits a private review conversation only. Version 2 retains its existing SMS disclosure.
CREATE FUNCTION public.profile_hub_only_contact_text(p_profile_id uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT 'I allow ' || brand_name || ' to reply to this review in my private TapAway inbox. I can close the conversation at any time. This choice is optional and applies only to messages in this hub.'
  FROM public.profile_sms_programs WHERE profile_id=p_profile_id AND inbox_channel='hub' AND inbox_enabled;
$$;
REVOKE ALL ON FUNCTION public.profile_hub_only_contact_text(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.profile_hub_only_contact_text(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.get_profile_review_session(p_profile_id uuid,p_token_hash text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE result jsonb;
BEGIN
 result:=public.get_profile_review_session_before_hub(p_profile_id,p_token_hash);
 IF result IS NOT NULL AND public.profile_hub_chat_enabled(p_profile_id) THEN
   SELECT result || jsonb_build_object(
     'contactConsent', coalesce(t.review_contact_allowed AND t.closed_at IS NULL, false),
     'replyAlerts', t.notify_consent_at IS NOT NULL AND t.closed_at IS NULL AND public.profile_review_otp_allowed(i.phone)
   ) INTO result
   FROM public.profile_review_sessions s
   JOIN public.profile_review_identities i ON i.id=s.identity_id AND i.profile_id=s.profile_id
   LEFT JOIN public.profile_hub_threads t ON t.identity_id=s.identity_id AND t.profile_id=s.profile_id
   WHERE s.profile_id=p_profile_id AND s.token_hash=p_token_hash AND s.expires_at>now();
 END IF;
 RETURN result;
END $$;

CREATE OR REPLACE FUNCTION public.save_verified_profile_review_with_contact(
 p_profile_id uuid,p_token_hash text,p_rating integer,p_comment text,p_submission_id uuid,p_request_hash text,
 p_marketing_consent boolean,p_consent_version integer,p_user_agent text,p_contact_consent boolean,p_contact_version integer
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE saved jsonb; identity public.profile_review_identities%ROWTYPE; thread public.profile_hub_threads%ROWTYPE; allowed boolean; copy text;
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
 allowed:=p_contact_consent AND p_contact_version=2 AND public.profile_review_otp_allowed(identity.phone);
 INSERT INTO public.profile_hub_contact_events(thread_id,request_id,kind,contact_allowed,notification_consent,consent_text,consent_version,user_agent)
   VALUES(thread.id,p_submission_id,'review',p_contact_consent,allowed,copy,coalesce(p_contact_version,2),left(p_user_agent,500)) ON CONFLICT DO NOTHING;
 IF FOUND THEN
   UPDATE public.profile_hub_threads SET review_contact_allowed=p_contact_consent,
     closed_at=CASE WHEN p_contact_consent THEN NULL ELSE closed_at END,
     notify_consent_at=CASE WHEN allowed THEN now() ELSE NULL END,notify_consent_text=CASE WHEN coalesce(p_contact_version,2)=2 THEN copy END,notify_consent_version=coalesce(p_contact_version,2),updated_at=now() WHERE id=thread.id;
 END IF;
 SELECT * INTO thread FROM public.profile_hub_threads WHERE id=thread.id;
 RETURN saved||jsonb_build_object('contactStatus',CASE WHEN thread.review_contact_allowed AND thread.closed_at IS NULL THEN 'allowed' ELSE 'off' END,'replyAlerts',thread.notify_consent_at IS NOT NULL AND public.profile_review_otp_allowed(identity.phone));
END $$;

CREATE OR REPLACE FUNCTION public.profile_hub_customer_action(p_profile_id uuid,p_token_hash text,p_action text,p_body text DEFAULT NULL,p_request_id uuid DEFAULT NULL,p_notify boolean DEFAULT NULL,p_consent_version integer DEFAULT NULL,p_user_agent text DEFAULT NULL)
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
   IF p_request_id IS NULL OR (p_action<>'close_conversation' AND (p_notify IS NULL OR coalesce(p_consent_version,0) NOT IN (2,3) OR (p_consent_version=3 AND p_notify))) THEN RAISE EXCEPTION 'Refresh the conversation before trying again.' USING ERRCODE='22023'; END IF;
   IF p_action='send_message' AND (p_body IS NULL OR char_length(trim(p_body)) NOT BETWEEN 1 AND 600) THEN RAISE EXCEPTION 'Enter a message of 1 to 600 characters.' USING ERRCODE='22023'; END IF;
   IF thread.id IS NULL THEN
     INSERT INTO public.profile_hub_threads(profile_id,identity_id) VALUES(p_profile_id,identity.id) RETURNING * INTO thread;
   END IF;
   copy:=CASE WHEN p_consent_version IS DISTINCT FROM 3 THEN public.profile_hub_contact_text(p_profile_id)
     WHEN p_action='send_message' THEN 'Sending lets this business reply privately here. It does not sign you up for offers.'
     WHEN p_action='close_conversation' THEN 'Close conversation'
     ELSE 'Private inbox replies only.' END;
   notify:=p_consent_version=2 AND p_notify IS TRUE AND public.profile_review_otp_allowed(identity.phone);
   IF p_action='send_message' THEN
     SELECT * INTO prior FROM public.profile_hub_messages WHERE thread_id=thread.id AND request_id=p_request_id;
     IF prior.id IS NOT NULL AND (prior.body IS DISTINCT FROM trim(p_body) OR prior.direction<>'inbound') THEN RAISE EXCEPTION 'Message already submitted.' USING ERRCODE='22023'; END IF;
     IF prior.id IS NULL THEN
       IF (SELECT count(*) FROM public.profile_hub_messages WHERE thread_id=thread.id AND direction='inbound' AND created_at>now()-interval '1 hour')>=30 THEN RAISE EXCEPTION 'Please wait before sending more messages.' USING ERRCODE='P0001'; END IF;
       INSERT INTO public.profile_hub_messages(thread_id,profile_id,direction,body,request_id) VALUES(thread.id,p_profile_id,'inbound',trim(p_body),p_request_id);
     END IF;
   END IF;
   INSERT INTO public.profile_hub_contact_events(thread_id,request_id,kind,contact_allowed,notification_consent,consent_text,consent_version,user_agent)
     VALUES(thread.id,p_request_id,CASE WHEN p_action='send_message' THEN 'message' ELSE 'preferences' END,p_action<>'close_conversation',notify AND p_action<>'close_conversation',copy,coalesce(p_consent_version,2),left(p_user_agent,500)) ON CONFLICT DO NOTHING;
   IF FOUND THEN
     UPDATE public.profile_hub_threads SET
       customer_started_at=CASE WHEN p_action='send_message' THEN now() ELSE customer_started_at END,
       closed_at=CASE WHEN p_action='send_message' THEN NULL WHEN p_action='close_conversation' THEN now() ELSE closed_at END,
       review_contact_allowed=CASE WHEN p_action='close_conversation' THEN false ELSE review_contact_allowed END,
       notify_consent_at=CASE WHEN notify AND p_action<>'close_conversation' THEN now() ELSE NULL END,
       notify_consent_text=CASE WHEN coalesce(p_consent_version,2)=2 THEN copy END,notify_consent_version=coalesce(p_consent_version,2),updated_at=now() WHERE id=thread.id;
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
