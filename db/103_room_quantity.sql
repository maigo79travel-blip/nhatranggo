ALTER TABLE bookings ADD COLUMN room_count integer NOT NULL DEFAULT 1
  CHECK (room_count BETWEEN 1 AND 100 AND (room_id IS NOT NULL OR room_count = 1) AND room_count <= guests);

CREATE OR REPLACE FUNCTION room_peak(room uuid, arrival date, checkout date)
RETURNS integer LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  WITH stays AS (
    SELECT room_count, greatest(arrival,departure_date) AS start_at, return_date AS end_at
    FROM bookings WHERE room_id=room AND status <> 'cancelled'
    AND departure_date < checkout AND return_date > arrival
  ), events AS (
    SELECT start_at AS day, room_count AS delta FROM stays
    UNION ALL SELECT end_at,-room_count FROM stays
  )
  SELECT coalesce(max(used),0)::int FROM (
    SELECT sum(sum(delta)) OVER (ORDER BY day) AS used FROM events GROUP BY day
  ) daily
$$;
