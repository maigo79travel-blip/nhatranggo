ALTER TABLE rooms
  ADD COLUMN gallery text NOT NULL DEFAULT '',
  ADD COLUMN amenities text NOT NULL DEFAULT '',
  ADD COLUMN stay_rules text NOT NULL DEFAULT '';
