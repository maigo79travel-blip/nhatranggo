CREATE TABLE empty_search_counts (
  day date NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,
  kind text NOT NULL CHECK (kind IN ('hotel','tour','combo','transfer')),
  searches integer NOT NULL DEFAULT 1,
  PRIMARY KEY (day,kind)
);
ALTER TABLE empty_search_counts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON empty_search_counts FROM PUBLIC;
