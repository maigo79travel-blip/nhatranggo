-- Support 'contacted' ("Đã liên hệ") status in bookings and travel_inquiries,
-- plus structured transfer fields on travel_inquiries for unpriced transfer requests.

ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_status_check;
ALTER TABLE bookings
  ADD CONSTRAINT bookings_status_check
  CHECK (status IN ('pending', 'contacted', 'confirmed', 'completed', 'cancelled'));

DO $$
DECLARE
  constraint_name text;
BEGIN
  FOR constraint_name IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'travel_inquiries'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%status%'
      AND pg_get_constraintdef(oid) NOT LIKE '%availability_checked%'
  LOOP
    EXECUTE format('ALTER TABLE travel_inquiries DROP CONSTRAINT %I', constraint_name);
  END LOOP;
END $$;

ALTER TABLE travel_inquiries
  ADD CONSTRAINT travel_inquiries_status_check
  CHECK (status IN ('pending', 'contacted', 'confirmed', 'completed', 'cancelled'));

ALTER TABLE travel_inquiries
  ADD COLUMN IF NOT EXISTS pickup_address text,
  ADD COLUMN IF NOT EXISTS dropoff_address text,
  ADD COLUMN IF NOT EXISTS vehicle text,
  ADD COLUMN IF NOT EXISTS flight_number text CHECK (char_length(flight_number) <= 30),
  ADD COLUMN IF NOT EXISTS bags integer CHECK (bags BETWEEN 0 AND 100);
