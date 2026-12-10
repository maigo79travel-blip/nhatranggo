-- Clarify Nha Trang ward zones and populate all MAIGO79 (2026-11-19) routes/fares
-- WITHOUT overwriting any already-published fares.

UPDATE destinations
SET name = 'Trung tâm Nha Trang (P. Nha Trang)'
WHERE code = 'NT_CENTER';

UPDATE destinations
SET active = false
WHERE code = 'NT_NORTH_WEST';

INSERT INTO destinations (id, code, name, active)
VALUES
  (gen_random_uuid(), 'NT_NORTH', 'Bắc Nha Trang (P. Bắc Nha Trang)', true),
  (gen_random_uuid(), 'NT_WEST', 'Tây Nha Trang (P. Tây Nha Trang)', true),
  (gen_random_uuid(), 'VINWONDER', 'Cảng du lịch / VinWonders', true),
  (gen_random_uuid(), 'BAI_DAI', 'Resort Cam Ranh / Bãi Dài', true),
  (gen_random_uuid(), 'BA_HO', 'Thác Ba Hồ', true),
  (gen_random_uuid(), 'YANG_BAY', 'KDL Yang Bay', true),
  (gen_random_uuid(), 'CITY_10H', 'City tour Nha Trang trọn ngày (10 tiếng)', true),
  (gen_random_uuid(), 'CITY_1H', 'City tour Nha Trang theo giờ (1 giờ)', true),
  (gen_random_uuid(), 'MUI_NE', 'Mũi Né', true),
  (gen_random_uuid(), 'HCM', 'TP. Hồ Chí Minh', true),
  (gen_random_uuid(), 'QUY_NHON', 'Quy Nhơn', true),
  (gen_random_uuid(), 'DANANG', 'Đà Nẵng', true),
  (gen_random_uuid(), 'DALAT_1D', 'Tour Đà Lạt trong ngày', true),
  (gen_random_uuid(), 'DALAT_2D1N', 'Tour Đà Lạt 2 ngày 1 đêm', true)
ON CONFLICT (code) DO UPDATE
SET name = EXCLUDED.name,
    active = true;

-- Ensure intercity routes added earlier are classified accurately as 'intercity'.
UPDATE transfer_routes r
SET category = 'intercity'
FROM destinations pu, destinations doff
WHERE r.pickup_id = pu.id
  AND r.dropoff_id = doff.id
  AND r.category <> 'intercity'
  AND (
    pu.code IN ('DALAT','TUY_HOA','MUI_NE','HCM','QUY_NHON','DANANG','DALAT_1D','DALAT_2D1N')
    OR doff.code IN ('DALAT','TUY_HOA','MUI_NE','HCM','QUY_NHON','DANANG','DALAT_1D','DALAT_2D1N')
  );

-- Refresh route titles when NT_CENTER or ward names were clarified, keeping existing codes/categories intact.
UPDATE transfer_routes r
SET title = pu.name || ' → ' || doff.name
FROM destinations pu, destinations doff
WHERE r.pickup_id = pu.id
  AND r.dropoff_id = doff.id
  AND (pu.code = 'NT_CENTER' OR doff.code = 'NT_CENTER');

WITH maigo_routes(code, pickup_code, dropoff_code, category, p4, p7, p16, c4, c7, c16, s4_min, s4_max, s7_min, s7_max, s16_min, s16_max, source_page, conditions) AS (
  VALUES
    -- Airport routes (page 1-2)
    ('CXR_NT_NORTH', 'CXR', 'NT_NORTH', 'airport', 350000, 400000, 600000, 300000, 350000, 550000, 350000, 350000, 400000, 400000, 600000, 600000, '1–2', 'Bao gồm VAT, phí sân bay và cầu đường. 21:00–05:59 +50.000đ/xe/chiều. Miễn phí chờ. Điểm dừng thêm theo thỏa thuận.'),
    ('NT_NORTH_CXR', 'NT_NORTH', 'CXR', 'airport', 350000, 400000, 600000, 300000, 350000, 550000, 350000, 350000, 400000, 400000, 600000, 600000, '1–2', 'Bao gồm VAT, phí sân bay và cầu đường. 21:00–05:59 +50.000đ/xe/chiều. Miễn phí chờ. Điểm dừng thêm theo thỏa thuận.'),
    ('CXR_NT_WEST', 'CXR', 'NT_WEST', 'airport', 350000, 400000, 600000, 300000, 350000, 550000, 350000, 350000, 400000, 400000, 600000, 600000, '1–2', 'Bao gồm VAT, phí sân bay và cầu đường. 21:00–05:59 +50.000đ/xe/chiều. Miễn phí chờ. Điểm dừng thêm theo thỏa thuận.'),
    ('NT_WEST_CXR', 'NT_WEST', 'CXR', 'airport', 350000, 400000, 600000, 300000, 350000, 550000, 350000, 350000, 400000, 400000, 600000, 600000, '1–2', 'Bao gồm VAT, phí sân bay và cầu đường. 21:00–05:59 +50.000đ/xe/chiều. Miễn phí chờ. Điểm dừng thêm theo thỏa thuận.'),

    -- Local routes within Khanh Hoa (page 2)
    ('NT_CENTER_VINWONDER', 'NT_CENTER', 'VINWONDER', 'local', 120000, 170000, 350000, 100000, 150000, 300000, 120000, 120000, 170000, 170000, 350000, 350000, '2', 'Bao gồm VAT và cầu đường. Chưa gồm vé vào cổng, khu vui chơi. 21:00–05:59 +50.000đ/xe/chiều.'),
    ('VINWONDER_NT_CENTER', 'VINWONDER', 'NT_CENTER', 'local', 120000, 170000, 350000, 100000, 150000, 300000, 120000, 120000, 170000, 170000, 350000, 350000, '2', 'Bao gồm VAT và cầu đường. Chưa gồm vé vào cổng, khu vui chơi. 21:00–05:59 +50.000đ/xe/chiều.'),
    ('NT_NORTH_VINWONDER', 'NT_NORTH', 'VINWONDER', 'local', 170000, 220000, 400000, 150000, 200000, 350000, 170000, 170000, 220000, 220000, 400000, 400000, '2', 'Bao gồm VAT và cầu đường. Chưa gồm vé vào cổng, khu vui chơi. 21:00–05:59 +50.000đ/xe/chiều.'),
    ('VINWONDER_NT_NORTH', 'VINWONDER', 'NT_NORTH', 'local', 170000, 220000, 400000, 150000, 200000, 350000, 170000, 170000, 220000, 220000, 400000, 400000, '2', 'Bao gồm VAT và cầu đường. Chưa gồm vé vào cổng, khu vui chơi. 21:00–05:59 +50.000đ/xe/chiều.'),
    ('NT_WEST_VINWONDER', 'NT_WEST', 'VINWONDER', 'local', 170000, 220000, 400000, 150000, 200000, 350000, 170000, 170000, 220000, 220000, 400000, 400000, '2', 'Bao gồm VAT và cầu đường. Chưa gồm vé vào cổng, khu vui chơi. 21:00–05:59 +50.000đ/xe/chiều.'),
    ('VINWONDER_NT_WEST', 'VINWONDER', 'NT_WEST', 'local', 170000, 220000, 400000, 150000, 200000, 350000, 170000, 170000, 220000, 220000, 400000, 400000, '2', 'Bao gồm VAT và cầu đường. Chưa gồm vé vào cổng, khu vui chơi. 21:00–05:59 +50.000đ/xe/chiều.'),
    ('BAI_DAI_VINWONDER', 'BAI_DAI', 'VINWONDER', 'local', 300000, 350000, 550000, 250000, 300000, 500000, 300000, 300000, 350000, 350000, 550000, 550000, '2', 'Bao gồm VAT và cầu đường. Chưa gồm vé vào cổng, khu vui chơi. 21:00–05:59 +50.000đ/xe/chiều.'),
    ('VINWONDER_BAI_DAI', 'VINWONDER', 'BAI_DAI', 'local', 300000, 350000, 550000, 250000, 300000, 500000, 300000, 300000, 350000, 350000, 550000, 550000, '2', 'Bao gồm VAT và cầu đường. Chưa gồm vé vào cổng, khu vui chơi. 21:00–05:59 +50.000đ/xe/chiều.'),
    ('CXR_VINWONDER', 'CXR', 'VINWONDER', 'local', 300000, 350000, 550000, 250000, 300000, 500000, 300000, 300000, 350000, 350000, 550000, 550000, '2', 'Bao gồm VAT và cầu đường. Chưa gồm vé vào cổng, khu vui chơi. 21:00–05:59 +50.000đ/xe/chiều.'),
    ('VINWONDER_CXR', 'VINWONDER', 'CXR', 'local', 300000, 350000, 550000, 250000, 300000, 500000, 300000, 300000, 350000, 350000, 550000, 550000, '2', 'Bao gồm VAT và cầu đường. Chưa gồm vé vào cổng, khu vui chơi. 21:00–05:59 +50.000đ/xe/chiều.'),
    ('NT_CENTER_BAI_DAI', 'NT_CENTER', 'BAI_DAI', 'local', 300000, 350000, 550000, 250000, 300000, 500000, 300000, 300000, 350000, 350000, 550000, 550000, '2', 'Bao gồm VAT và cầu đường. Chưa gồm vé vào cổng, khu vui chơi. 21:00–05:59 +50.000đ/xe/chiều.'),
    ('BAI_DAI_NT_CENTER', 'BAI_DAI', 'NT_CENTER', 'local', 300000, 350000, 550000, 250000, 300000, 500000, 300000, 300000, 350000, 350000, 550000, 550000, '2', 'Bao gồm VAT và cầu đường. Chưa gồm vé vào cổng, khu vui chơi. 21:00–05:59 +50.000đ/xe/chiều.'),
    ('NT_CENTER_BA_HO', 'NT_CENTER', 'BA_HO', 'local', 350000, 400000, 600000, 300000, 350000, 550000, 350000, 350000, 400000, 400000, 600000, 600000, '2', 'Bao gồm VAT và cầu đường. Chưa gồm vé vào cổng, khu vui chơi. 21:00–05:59 +50.000đ/xe/chiều.'),
    ('BA_HO_NT_CENTER', 'BA_HO', 'NT_CENTER', 'local', 350000, 400000, 600000, 300000, 350000, 550000, 350000, 350000, 400000, 400000, 600000, 600000, '2', 'Bao gồm VAT và cầu đường. Chưa gồm vé vào cổng, khu vui chơi. 21:00–05:59 +50.000đ/xe/chiều.'),
    ('DOC_LET_NT_CENTER', 'DOC_LET', 'NT_CENTER', 'local', 550000, 600000, 1000000, 500000, 550000, 950000, 550000, 550000, 600000, 600000, 1000000, 1000000, '2', 'Bao gồm VAT và cầu đường. Chưa gồm vé vào cổng, khu vui chơi. 21:00–05:59 +50.000đ/xe/chiều.'),
    ('NT_CENTER_YANG_BAY', 'NT_CENTER', 'YANG_BAY', 'local', 500000, 550000, 600000, 450000, 500000, 550000, 500000, 500000, 550000, 550000, 600000, 600000, '2', 'Bao gồm VAT và cầu đường. Chưa gồm vé vào cổng, khu vui chơi. 21:00–05:59 +50.000đ/xe/chiều.'),
    ('YANG_BAY_NT_CENTER', 'YANG_BAY', 'NT_CENTER', 'local', 500000, 550000, 600000, 450000, 500000, 550000, 500000, 500000, 550000, 550000, 600000, 600000, '2', 'Bao gồm VAT và cầu đường. Chưa gồm vé vào cổng, khu vui chơi. 21:00–05:59 +50.000đ/xe/chiều.'),
    ('NT_CENTER_CITY_10H', 'NT_CENTER', 'CITY_10H', 'local', 1200000, 1500000, 2500000, 1000000, 1300000, 2300000, 1200000, 1200000, 1500000, 1500000, 2500000, 2500000, '2', 'Trọn ngày 10 tiếng. Bao gồm VAT và cầu đường. Chưa gồm vé vào cổng. 21:00–05:59 +50.000đ/xe/chiều.'),
    ('NT_CENTER_CITY_1H', 'NT_CENTER', 'CITY_1H', 'local', 120000, 140000, 190000, 100000, 120000, 170000, 120000, 120000, 140000, 140000, 190000, 190000, '2', 'Theo giờ (1 giờ). Bao gồm VAT và cầu đường. Chưa gồm vé vào cổng. 21:00–05:59 +50.000đ/xe/chiều.'),

    -- Intercity routes (page 3-4)
    ('TUY_HOA_NT_CENTER', 'TUY_HOA', 'NT_CENTER', 'intercity', 1200000, 1400000, 2800000, 1000000, 1200000, 2500000, 1200000, 1300000, 1400000, 1500000, 2800000, 2800000, '3–4', 'Bao gồm phí sân bay và cầu đường, chưa gồm VAT. Tài liệu không nêu phụ thu đêm.'),
    ('NT_CENTER_MUI_NE', 'NT_CENTER', 'MUI_NE', 'intercity', 1500000, 1700000, 2700000, 1350000, 1550000, 2500000, 1500000, 1500000, 1700000, 1700000, 2700000, 2700000, '3–4', 'Bao gồm phí sân bay và cầu đường, chưa gồm VAT. Tài liệu không nêu phụ thu đêm.'),
    ('MUI_NE_NT_CENTER', 'MUI_NE', 'NT_CENTER', 'intercity', 1500000, 1700000, 2700000, 1350000, 1550000, 2500000, 1500000, 1500000, 1700000, 1700000, 2700000, 2700000, '3–4', 'Bao gồm phí sân bay và cầu đường, chưa gồm VAT. Tài liệu không nêu phụ thu đêm.'),
    ('CXR_MUI_NE', 'CXR', 'MUI_NE', 'intercity', 1500000, 1700000, 2700000, 1350000, 1550000, 2500000, 1500000, 1500000, 1700000, 1700000, 2700000, 2700000, '3–4', 'Bao gồm phí sân bay và cầu đường, chưa gồm VAT. Tài liệu không nêu phụ thu đêm.'),
    ('MUI_NE_CXR', 'MUI_NE', 'CXR', 'intercity', 1500000, 1700000, 2700000, 1350000, 1550000, 2500000, 1500000, 1500000, 1700000, 1700000, 2700000, 2700000, '3–4', 'Bao gồm phí sân bay và cầu đường, chưa gồm VAT. Tài liệu không nêu phụ thu đêm.'),
    ('NT_CENTER_HCM', 'NT_CENTER', 'HCM', 'intercity', 4400000, 4800000, 8000000, 4000000, 4500000, 7500000, 4400000, 4400000, 4800000, 4800000, 8000000, 8000000, '3–4', 'Bao gồm phí sân bay và cầu đường, chưa gồm VAT. Tài liệu không nêu phụ thu đêm.'),
    ('HCM_NT_CENTER', 'HCM', 'NT_CENTER', 'intercity', 4400000, 4800000, 8000000, 4000000, 4500000, 7500000, 4400000, 4400000, 4800000, 4800000, 8000000, 8000000, '3–4', 'Bao gồm phí sân bay và cầu đường, chưa gồm VAT. Tài liệu không nêu phụ thu đêm.'),
    ('CXR_HCM', 'CXR', 'HCM', 'intercity', 4400000, 4800000, 8000000, 4000000, 4500000, 7500000, 4400000, 4400000, 4800000, 4800000, 8000000, 8000000, '3–4', 'Bao gồm phí sân bay và cầu đường, chưa gồm VAT. Tài liệu không nêu phụ thu đêm.'),
    ('HCM_CXR', 'HCM', 'CXR', 'intercity', 4400000, 4800000, 8000000, 4000000, 4500000, 7500000, 4400000, 4400000, 4800000, 4800000, 8000000, 8000000, '3–4', 'Bao gồm phí sân bay và cầu đường, chưa gồm VAT. Tài liệu không nêu phụ thu đêm.'),
    ('NT_CENTER_QUY_NHON', 'NT_CENTER', 'QUY_NHON', 'intercity', 2500000, 2900000, 3800000, 2200000, 2600000, 3500000, 2500000, 2500000, 2900000, 2900000, 3800000, 3800000, '3–4', 'Giá 1 chiều đi. Bao gồm phí sân bay và cầu đường, chưa gồm VAT. Tài liệu không nêu phụ thu đêm.'),
    ('CXR_QUY_NHON', 'CXR', 'QUY_NHON', 'intercity', 2500000, 2900000, 3800000, 2200000, 2600000, 3500000, 2500000, 2500000, 2900000, 2900000, 3800000, 3800000, '3–4', 'Giá 1 chiều đi. Bao gồm phí sân bay và cầu đường, chưa gồm VAT. Tài liệu không nêu phụ thu đêm.'),
    ('NT_CENTER_DANANG', 'NT_CENTER', 'DANANG', 'intercity', 4800000, 5200000, 7000000, 4400000, 4800000, 6500000, 4800000, 5000000, 5200000, 5500000, 7000000, 7000000, '3–4', 'Bao gồm phí sân bay và cầu đường, chưa gồm VAT. Tài liệu không nêu phụ thu đêm.'),
    ('DANANG_NT_CENTER', 'DANANG', 'NT_CENTER', 'intercity', 4800000, 5200000, 7000000, 4400000, 4800000, 6500000, 4800000, 5000000, 5200000, 5500000, 7000000, 7000000, '3–4', 'Bao gồm phí sân bay và cầu đường, chưa gồm VAT. Tài liệu không nêu phụ thu đêm.'),
    ('NT_CENTER_DALAT_1D', 'NT_CENTER', 'DALAT_1D', 'intercity', 2700000, 3000000, 4200000, 2500000, 2800000, 3800000, 2700000, 2700000, 3000000, 3000000, 4200000, 4200000, '3–4', 'Xe đi Đà Lạt trong ngày. Bao gồm phí sân bay và cầu đường, chưa gồm VAT.'),
    ('NT_CENTER_DALAT_2D1N', 'NT_CENTER', 'DALAT_2D1N', 'intercity', 3800000, 4100000, 4800000, 3500000, 3800000, 4500000, 3800000, 3800000, 4100000, 4100000, 4800000, 5000000, '3–4', 'Xe đi Đà Lạt 2 ngày 1 đêm. Bao gồm phí sân bay và cầu đường, chưa gồm VAT.'),
    ('HCM_MUI_NE', 'HCM', 'MUI_NE', 'intercity', 1500000, 1700000, 2700000, 1350000, 1550000, 2500000, 1500000, 1500000, 1700000, 1700000, 2700000, 2700000, '3–4', 'Bao gồm phí sân bay và cầu đường, chưa gồm VAT. Tài liệu không nêu phụ thu đêm.'),
    ('MUI_NE_HCM', 'MUI_NE', 'HCM', 'intercity', 1500000, 1700000, 2700000, 1350000, 1550000, 2500000, 1500000, 1500000, 1700000, 1700000, 2700000, 2700000, '3–4', 'Bao gồm phí sân bay và cầu đường, chưa gồm VAT. Tài liệu không nêu phụ thu đêm.')
),
ins_routes AS (
  INSERT INTO transfer_routes (id, code, pickup_id, dropoff_id, title, active, category)
  SELECT gen_random_uuid(), m.code, pu.id, doff.id, pu.name || ' → ' || doff.name, true, m.category
  FROM maigo_routes m
  JOIN destinations pu ON pu.code = m.pickup_code
  JOIN destinations doff ON doff.code = m.dropoff_code
  WHERE pu.id <> doff.id
  ON CONFLICT (code) DO NOTHING
),
route_vehicles AS (
  SELECT m.code AS route, '4cho'::text AS vehicle, m.p4 AS price, m.c4 AS partner_cost, m.s4_min AS smin, m.s4_max AS smax, m.source_page, m.conditions, m.pickup_code, m.dropoff_code FROM maigo_routes m
  UNION ALL
  SELECT m.code, '7cho', m.p7, m.c7, m.s7_min, m.s7_max, m.source_page, m.conditions, m.pickup_code, m.dropoff_code FROM maigo_routes m
  UNION ALL
  SELECT m.code, '16cho', m.p16, m.c16, m.s16_min, m.s16_max, m.source_page, m.conditions, m.pickup_code, m.dropoff_code FROM maigo_routes m
),
ins_fares AS (
  INSERT INTO transfer_fares (route, vehicle, price, active)
  SELECT rv.route, rv.vehicle, rv.price, true
  FROM route_vehicles rv
  ON CONFLICT (route, vehicle) DO NOTHING
),
ins_products AS (
  INSERT INTO products (id, type, title, price, location, description, active, supply_verified, price_verified, destination_id)
  SELECT
    'transfer-' || rv.route || '-' || rv.vehicle,
    'transfer',
    'Xe ' || CASE rv.vehicle WHEN '4cho' THEN '4 chỗ' WHEN '7cho' THEN '7 chỗ' ELSE '16 chỗ' END || ' · ' || pu.name || ' → ' || doff.name,
    rv.price,
    pu.name || ' → ' || doff.name,
    'Giá tham khảo mỗi xe mỗi chiều. Nhân viên liên hệ xác nhận chuyến và giá cuối cùng.',
    true,
    true,
    true,
    doff.id
  FROM route_vehicles rv
  JOIN destinations pu ON pu.code = rv.pickup_code
  JOIN destinations doff ON doff.code = rv.dropoff_code
  ON CONFLICT (id) DO NOTHING
)
INSERT INTO transfer_fare_evidence (route, vehicle, captured_price, captured_on, partner_cost, suggested_min, suggested_max, source_page, conditions)
SELECT
  rv.route,
  rv.vehicle,
  COALESCE(f.price, rv.price),
  '2026-11-19'::date,
  rv.partner_cost,
  rv.smin,
  rv.smax,
  rv.source_page,
  rv.conditions
FROM route_vehicles rv
LEFT JOIN transfer_fares f ON f.route = rv.route AND f.vehicle = rv.vehicle
ON CONFLICT (route, vehicle) DO NOTHING;
