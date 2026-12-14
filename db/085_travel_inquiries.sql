CREATE TABLE travel_inquiries (
  id uuid PRIMARY KEY,
  submission_key uuid NOT NULL UNIQUE,
  kind text NOT NULL CHECK (kind IN ('hotel','transfer','tour','combo')),
  title text NOT NULL,
  name text NOT NULL,
  phone text NOT NULL,
  departure_date date NOT NULL,
  return_date date,
  departure_time time,
  guests integer NOT NULL CHECK (guests BETWEEN 1 AND 100),
  details text NOT NULL,
  assignee text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','completed','cancelled')),
  confirmed_total integer CHECK (confirmed_total >= 0),
  availability_checked boolean NOT NULL DEFAULT false,
  needs_followup boolean NOT NULL DEFAULT false,
  admin_notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (status NOT IN ('confirmed','completed') OR
    (confirmed_total IS NOT NULL AND availability_checked AND length(trim(assignee)) > 0))
);
CREATE INDEX travel_inquiries_created ON travel_inquiries(created_at DESC);
ALTER TABLE travel_inquiries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON travel_inquiries FROM PUBLIC;
