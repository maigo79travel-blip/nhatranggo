-- NULL stock preserves on-request inventory. Zero explicitly closes sales.
ALTER TABLE rooms ADD COLUMN stock integer CHECK (stock BETWEEN 0 AND 10000);
ALTER TABLE bookings
  ADD COLUMN paid_amount bigint NOT NULL DEFAULT 0 CHECK (paid_amount BETWEEN 0 AND 1000000000000),
  ADD COLUMN partner_cost bigint NOT NULL DEFAULT 0 CHECK (partner_cost BETWEEN 0 AND 1000000000000),
  ADD COLUMN revision integer NOT NULL DEFAULT 0;
CREATE INDEX bookings_room_stays ON bookings(room_id,departure_date,return_date)
  WHERE room_id IS NOT NULL AND status <> 'cancelled';
CREATE TABLE booking_submissions (
  key uuid PRIMARY KEY, digest text NOT NULL,
  booking_id uuid NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE
);
CREATE TABLE notification_jobs (
  source text NOT NULL CHECK(source IN ('booking','inquiry')),
  request_id uuid NOT NULL, attempts int NOT NULL DEFAULT 0,
  next_attempt timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(source, request_id)
);
CREATE INDEX notification_due ON notification_jobs(next_attempt) WHERE attempts < 6;
DO $$
DECLARE item text; api_role text;
BEGIN
  FOREACH item IN ARRAY ARRAY['booking_submissions','notification_jobs'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',item);
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC',item);
    FOREACH api_role IN ARRAY ARRAY['anon','authenticated'] LOOP
      IF EXISTS(SELECT FROM pg_roles WHERE rolname=api_role) THEN
        EXECUTE format('REVOKE ALL ON public.%I FROM %I',item,api_role);
      END IF;
    END LOOP;
  END LOOP;
END $$;

-- Peak occupancy for a half-open interval. Count changes, not calendar days.
CREATE FUNCTION room_peak(room uuid, arrival date, checkout date)
RETURNS integer LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  WITH stays AS (
    SELECT greatest(arrival,departure_date) AS start_at, return_date AS end_at
    FROM bookings WHERE room_id=room AND status <> 'cancelled'
    AND departure_date < checkout AND return_date > arrival
  ), events AS (
    SELECT start_at AS day, 1 AS delta FROM stays
    UNION ALL SELECT end_at,-1 FROM stays
  )
  SELECT coalesce(max(used),0)::int FROM (
    SELECT sum(sum(delta)) OVER (ORDER BY day) AS used FROM events GROUP BY day
  ) daily
$$;
REVOKE EXECUTE ON FUNCTION room_peak(uuid,date,date) FROM PUBLIC;
