-- Keep imported names distinct from editable labels even after a rename or archive.
ALTER TABLE amenities ADD COLUMN imported_title text;
UPDATE amenities a SET imported_title=title
 WHERE EXISTS (SELECT FROM products WHERE a.id=ANY(amenity_ids))
    OR EXISTS (SELECT FROM rooms WHERE a.id=ANY(amenity_ids));

CREATE FUNCTION extra_amenities(body text, ids uuid[]) RETURNS text
LANGUAGE sql STABLE SET search_path=public,pg_temp AS $$
  SELECT CASE WHEN cardinality(ids)=0 THEN body ELSE coalesce((
    SELECT string_agg(line,E'\n' ORDER BY n)
    FROM unnest(string_to_array(body,E'\n')) WITH ORDINALITY AS t(line,n)
    WHERE NOT EXISTS (SELECT FROM amenities a WHERE a.id=ANY(ids)
      AND lower(a.imported_title)=lower(trim(both E' \r\t' from line)))
  ),'') END
$$;
CREATE FUNCTION hotel_content(body jsonb, ids uuid[]) RETURNS jsonb
LANGUAGE sql STABLE SET search_path=public,pg_temp AS $$
  SELECT CASE WHEN cardinality(ids)>0 AND jsonb_typeof(body#>'{hotel-amenities,value}')='string'
    THEN jsonb_set(body,'{hotel-amenities,value}',to_jsonb(extra_amenities(body#>>'{hotel-amenities,value}',ids)))
    ELSE body END
$$;
