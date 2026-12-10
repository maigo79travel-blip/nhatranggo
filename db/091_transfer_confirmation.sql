ALTER TABLE bookings ADD COLUMN assignee text,
 ADD COLUMN availability_checked boolean NOT NULL DEFAULT false,
 ADD COLUMN needs_followup boolean NOT NULL DEFAULT false;
ALTER TABLE booking_history ADD COLUMN confirmed_total bigint;
ALTER TABLE transfer_fare_evidence ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON transfer_fare_evidence FROM PUBLIC;
DO $$
DECLARE api_role text;
BEGIN
  FOREACH api_role IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF EXISTS (SELECT FROM pg_roles WHERE rolname=api_role) THEN
      EXECUTE format('REVOKE ALL ON transfer_fare_evidence FROM %I', api_role);
    END IF;
  END LOOP;
END $$;
