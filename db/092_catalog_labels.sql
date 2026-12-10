-- Earlier imports preserved line endings from the source HTML.
UPDATE site_content SET value=to_jsonb('Khách sạn và resort'::text)
WHERE key='home.text-095' AND btrim(value #>> '{}', E' \t\r\n')='Khách sạn có giá tốt nhất';
UPDATE site_content SET value=to_jsonb('Tour du lịch'::text)
WHERE key='home.text-103' AND btrim(value #>> '{}', E' \t\r\n')='Tour hàng ngày giá tốt';

DO $$
DECLARE api_role text;
BEGIN
  FOREACH api_role IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF EXISTS (SELECT FROM pg_roles WHERE rolname=api_role) THEN
      EXECUTE format('REVOKE ALL ON travel_inquiries, empty_search_counts FROM %I',api_role);
    END IF;
  END LOOP;
END $$;
