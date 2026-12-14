ALTER TABLE travel_inquiries ADD COLUMN return_time time;
ALTER TABLE travel_inquiries ADD CONSTRAINT inquiry_return_time_requires_date CHECK (return_time IS NULL OR return_date IS NOT NULL);
