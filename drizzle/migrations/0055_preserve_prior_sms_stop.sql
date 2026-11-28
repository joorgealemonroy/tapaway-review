CREATE OR REPLACE FUNCTION public.receive_profile_customer_message(p_sender_number text,p_phone text,p_sid text,p_body text,p_event text)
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
 -- Preserve STOP recorded before the inbox existed. Only a later signed START
 -- restores service replies; an ordinary inbound message cannot silently do so.
 IF p_event<>'start' THEN
   UPDATE public.profile_customer_threads t SET opted_out_at=c.opted_out_at,review_contact_revoked_at=c.opted_out_at
   FROM public.profile_sms_contacts c WHERE t.id=thread.id AND c.profile_id=t.profile_id AND c.phone=t.phone
     AND c.opted_out_at IS NOT NULL AND c.opted_out_at>coalesce(t.support_consent_at,'-infinity'::timestamptz);
 END IF;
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
