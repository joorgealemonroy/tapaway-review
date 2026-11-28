-- Enable contact preferences without marking a business sender ready.
UPDATE public.profile_sms_programs SET inbox_enabled=true, updated_at=now()
WHERE profile_id='45f38528-6c08-4d86-a095-54e1cdef73d9'
  AND EXISTS(SELECT 1 FROM public.personal_profiles WHERE id=profile_id AND username='avmeals');
