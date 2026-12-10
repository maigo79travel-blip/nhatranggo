ALTER TABLE bookings ADD COLUMN distance_km double precision CHECK (distance_km BETWEEN 0 AND 10000);
ALTER TABLE travel_inquiries ADD COLUMN distance_km double precision CHECK (distance_km BETWEEN 0 AND 10000);
