CREATE TABLE amenities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 160),
  icon text NOT NULL DEFAULT 'check',
  position integer NOT NULL DEFAULT 0 CHECK (position >= 0),
  active boolean NOT NULL DEFAULT true,
  en text NOT NULL DEFAULT '', zh text NOT NULL DEFAULT '',
  ko text NOT NULL DEFAULT '', ru text NOT NULL DEFAULT ''
);
CREATE UNIQUE INDEX amenities_title ON amenities(lower(trim(title)));
ALTER TABLE amenities ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON amenities FROM PUBLIC;
DO $$ DECLARE r text; BEGIN
  FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF EXISTS (SELECT FROM pg_roles WHERE rolname=r) THEN
      EXECUTE format('REVOKE ALL ON public.amenities FROM %I',r);
    END IF;
  END LOOP;
END $$;

ALTER TABLE products ADD COLUMN amenity_ids uuid[] NOT NULL DEFAULT '{}';
ALTER TABLE rooms ADD COLUMN amenity_ids uuid[] NOT NULL DEFAULT '{}';

INSERT INTO amenities(title,icon,position,en,zh,ko,ru) VALUES
('WiFi','wifi',10,'WiFi','无线网络','와이파이','Wi-Fi'),
('Hồ bơi','pool',20,'Pool','泳池','수영장','Бассейн'),
('Nhà hàng','food',30,'Restaurant','餐厅','레스토랑','Ресторан'),
('Phòng gym','gym',40,'Gym','健身房','피트니스 센터','Тренажёрный зал'),
('Bãi biển riêng','beach',50,'Private beach','私人海滩','전용 해변','Частный пляж'),
('Khu vui chơi trẻ em','kids',60,'Kids’ play area','儿童游乐区','어린이 놀이터','Детская площадка'),
('Spa','spa',70,'Spa','水疗','스파','Спа'),
('Đưa đón sân bay','car',80,'Airport transfer','机场接送','공항 픽업','Трансфер из аэропорта'),
('Bữa sáng','food',90,'Breakfast','早餐','조식','Завтрак'),
('Điều hòa','ac',100,'Air conditioning','空调','에어컨','Кондиционер'),
('TV kết nối mạng','tv',110,'Smart TV','智能电视','스마트 TV','Смарт-ТВ'),
('Minibar','fridge',120,'Minibar','迷你吧','미니바','Мини-бар'),
('Két an toàn','safe',130,'Safe','保险箱','금고','Сейф'),
('Máy sấy tóc','dryer',140,'Hair dryer','吹风机','헤어드라이어','Фен'),
('Vòi sen','shower',150,'Shower','淋浴','샤워','Душ');

-- Import explicit, single-line entries only. Keep long custom notes as entered.
WITH legacy AS (
  SELECT content #>> '{hotel-amenities,value}' AS body FROM products WHERE type='hotel'
  UNION ALL SELECT amenities FROM rooms
), labels AS (
  SELECT trim(both E' \r\t' from line) title, n
  FROM legacy, unnest(string_to_array(body,E'\n')) WITH ORDINALITY AS t(line,n)
)
INSERT INTO amenities(title, icon, position)
SELECT title, CASE WHEN title ILIKE '%hồ bơi%' THEN 'pool'
 WHEN title ILIKE '%gym%' THEN 'gym' WHEN title ILIKE '%nhà hàng%' THEN 'food'
 ELSE 'check' END, least(min(n)*10+5,9999)
FROM labels WHERE length(title) BETWEEN 1 AND 160 GROUP BY title
ON CONFLICT DO NOTHING;

UPDATE amenities SET en='Infinity pool on floor 40',zh='40楼无边泳池',ko='40층 인피니티 풀',ru='Панорамный бассейн на 40-м этаже' WHERE title='Hồ bơi vô cực tầng 40';
UPDATE amenities SET en='East Garden restaurant',zh='East Garden 餐厅',ko='이스트 가든 레스토랑',ru='Ресторан East Garden' WHERE title='Nhà hàng East Garden';
UPDATE amenities SET en='Gym on floor 6',zh='6楼健身房',ko='6층 피트니스 센터',ru='Тренажёрный зал на 6-м этаже' WHERE title='Phòng gym tầng 6';

-- Retain the original text for the previous web release until each record is edited.
CREATE FUNCTION pg_temp.amenity_links(body text) RETURNS uuid[]
LANGUAGE sql AS $$
 SELECT coalesce(array_agg(DISTINCT a.id),'{}')
 FROM unnest(string_to_array(body,E'\n')) t(line)
 JOIN amenities a ON lower(a.title)=lower(trim(both E' \r\t' from line))
$$;
UPDATE rooms SET amenity_ids=pg_temp.amenity_links(amenities) WHERE amenities <> '';
UPDATE products SET amenity_ids=pg_temp.amenity_links(content #>> '{hotel-amenities,value}')
 WHERE type='hotel' AND jsonb_typeof(content #> '{hotel-amenities,value}')='string';

CREATE FUNCTION public_amenities(ids uuid[], lang text) RETURNS jsonb
LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'icon',icon,'position',position,
 'title',coalesce(nullif(CASE lang WHEN 'en' THEN en WHEN 'ko' THEN ko WHEN 'ru' THEN ru WHEN 'zh' THEN zh END,''),title))
 ORDER BY position,title,id),'[]'::jsonb)
 FROM amenities WHERE id=ANY(ids) AND active
$$;
-- Validate references under row locks, including concurrent edits/deletions.
CREATE FUNCTION check_amenity_links() RETURNS trigger LANGUAGE plpgsql SET search_path=public, pg_temp AS $$
BEGIN
 IF TG_OP='DELETE' THEN
   IF EXISTS(SELECT FROM products WHERE OLD.id=ANY(amenity_ids)) OR EXISTS(SELECT FROM rooms WHERE OLD.id=ANY(amenity_ids)) THEN
     RAISE foreign_key_violation USING MESSAGE='amenity_in_use';
   END IF;
   RETURN OLD;
 END IF;
 IF cardinality(NEW.amenity_ids) > 0 THEN
   PERFORM id FROM amenities WHERE id=ANY(NEW.amenity_ids) ORDER BY id FOR KEY SHARE;
   IF (SELECT count(*) FROM amenities WHERE id=ANY(NEW.amenity_ids)) <> cardinality(NEW.amenity_ids) THEN
     RAISE foreign_key_violation USING MESSAGE='invalid_amenity';
   END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER check_hotel_amenities BEFORE INSERT OR UPDATE OF amenity_ids ON products FOR EACH ROW EXECUTE FUNCTION check_amenity_links();
CREATE TRIGGER check_room_amenities BEFORE INSERT OR UPDATE OF amenity_ids ON rooms FOR EACH ROW EXECUTE FUNCTION check_amenity_links();
CREATE TRIGGER protect_amenities BEFORE DELETE ON amenities FOR EACH ROW EXECUTE FUNCTION check_amenity_links();
