BEGIN;
DO $$
DECLARE av_profile uuid := '45f38528-6c08-4d86-a095-54e1cdef73d9';
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.personal_profiles WHERE id=av_profile AND username='avmeals' AND is_approved) THEN
    RAISE EXCEPTION 'Inspect AV Meals before updating pickup locations.';
  END IF;
  UPDATE public.profile_locations SET name='Bakersfield pickup', subtitle=NULL,
    address=E'1601 Panama Ln, Unit D109\nBakersfield, CA 93307',
    directions_url='https://www.google.com/maps/dir/?api=1&destination=1601%20Panama%20Ln%20Unit%20D109%2C%20Bakersfield%2C%20CA%2093307%2C%20United%20States',
    is_placeholder=false
  WHERE id='f3deca8b-baf4-4fc9-bc76-e2ada52948a5' AND profile_id=av_profile AND is_active;
  IF NOT FOUND THEN RAISE EXCEPTION 'Bakersfield pickup record changed.'; END IF;
  UPDATE public.profile_locations SET name='Lamont pickup', subtitle=NULL,
    address=E'11111 Main St\nLamont, CA 93241',
    directions_url='https://www.google.com/maps/dir/?api=1&destination=11111%20Main%20St%2C%20Lamont%2C%20CA%2093241%2C%20United%20States',
    is_placeholder=false
  WHERE id='99fc8cd2-b1ba-491a-ba4d-f92dd872f685' AND profile_id=av_profile AND is_active;
  IF NOT FOUND THEN RAISE EXCEPTION 'Lamont pickup record changed.'; END IF;
END $$;
COMMIT;
