-- These local catalog values differ from the 24 public fares recorded in
-- migration 090 and independently rechecked on the public site, 2026-12-10.
-- Correct only the specific mismatches, preserving subsequent custom prices.
WITH stale(route, p4, p7, p16) AS (
  VALUES
    ('CXR_NT_CENTER', 300000, 350000, 550000),
    ('NT_CENTER_CXR', 300000, 350000, 550000),
    ('NT_CENTER_DALAT', 1400000, 1600000, 3000000),
    ('DALAT_NT_CENTER', 1400000, 1600000, 3000000),
    ('NT_CENTER_DOC_LET', 550000, 600000, 1000000),
    ('NT_CENTER_TUY_HOA', 1300000, 1500000, 2800000)
), corrected AS (
  UPDATE transfer_fares f SET price = e.captured_price
  FROM stale s
  CROSS JOIN LATERAL (VALUES ('4cho', s.p4), ('7cho', s.p7), ('16cho', s.p16)) v(vehicle, price)
  JOIN transfer_fare_evidence e ON e.vehicle = v.vehicle
  WHERE f.route = s.route AND f.vehicle = v.vehicle
    AND e.route = f.route AND e.captured_on = DATE '2026-12-02'
    AND f.price = v.price AND f.price <> e.captured_price
  RETURNING f.route, f.vehicle, f.price, v.price AS previous_price
)
UPDATE products p SET price = corrected.price
FROM corrected
WHERE p.id = 'transfer-' || corrected.route || '-' || corrected.vehicle
  AND p.type = 'transfer' AND p.price = corrected.previous_price;
