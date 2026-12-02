-- Public fares observed 2026-12-02 at https://nhatranggo.vercel.app/xe-dua-don
-- Supplier figures are VND per vehicle per leg, from the MAIGO79 quotation dated 2026-11-19.
CREATE TABLE transfer_fare_evidence (
  route text NOT NULL, vehicle text NOT NULL, captured_price integer NOT NULL,
  captured_on date NOT NULL DEFAULT '2026-12-02', partner_cost integer,
  suggested_min integer, suggested_max integer, source_page text, conditions text NOT NULL,
  PRIMARY KEY(route,vehicle)
);

INSERT INTO transfer_fare_evidence
(route,vehicle,captured_price,partner_cost,suggested_min,suggested_max,source_page,conditions) VALUES
('BAI_DAI_CXR','16cho',350000,NULL,NULL,NULL,NULL,'Chưa có dòng tương ứng trong tài liệu. Điều hành xác nhận giá và điều kiện trước khi chốt.'),
('BAI_DAI_CXR','4cho',150000,NULL,NULL,NULL,NULL,'Chưa có dòng tương ứng trong tài liệu. Điều hành xác nhận giá và điều kiện trước khi chốt.'),
('BAI_DAI_CXR','7cho',180000,NULL,NULL,NULL,NULL,'Chưa có dòng tương ứng trong tài liệu. Điều hành xác nhận giá và điều kiện trước khi chốt.'),
('CXR_BAI_DAI','16cho',350000,NULL,NULL,NULL,NULL,'Chưa có dòng tương ứng trong tài liệu. Điều hành xác nhận giá và điều kiện trước khi chốt.'),
('CXR_BAI_DAI','4cho',150000,NULL,NULL,NULL,NULL,'Chưa có dòng tương ứng trong tài liệu. Điều hành xác nhận giá và điều kiện trước khi chốt.'),
('CXR_BAI_DAI','7cho',180000,NULL,NULL,NULL,NULL,'Chưa có dòng tương ứng trong tài liệu. Điều hành xác nhận giá và điều kiện trước khi chốt.'),
('CXR_NT_CENTER','16cho',550000,500000,550000,550000,'1–2','Bao gồm VAT, phí sân bay và cầu đường. 21:00–05:59 +50.000đ/xe/chiều. Miễn phí chờ. Điểm dừng thêm theo thỏa thuận.'),
('CXR_NT_CENTER','4cho',250000,250000,300000,300000,'1–2','Bao gồm VAT, phí sân bay và cầu đường. 21:00–05:59 +50.000đ/xe/chiều. Miễn phí chờ. Điểm dừng thêm theo thỏa thuận.'),
('CXR_NT_CENTER','7cho',300000,300000,350000,350000,'1–2','Bao gồm VAT, phí sân bay và cầu đường. 21:00–05:59 +50.000đ/xe/chiều. Miễn phí chờ. Điểm dừng thêm theo thỏa thuận.'),
('DALAT_NT_CENTER','16cho',2200000,2500000,2700000,3000000,'3–4','Bao gồm phí sân bay và cầu đường, chưa gồm VAT. Tài liệu không nêu phụ thu đêm.'),
('DALAT_NT_CENTER','4cho',1200000,1200000,1400000,1400000,'3–4','Bao gồm phí sân bay và cầu đường, chưa gồm VAT. Tài liệu không nêu phụ thu đêm.'),
('DALAT_NT_CENTER','7cho',1400000,1350000,1500000,1600000,'3–4','Bao gồm phí sân bay và cầu đường, chưa gồm VAT. Tài liệu không nêu phụ thu đêm.'),
('NT_CENTER_CXR','16cho',550000,500000,550000,550000,'1–2','Bao gồm VAT, phí sân bay và cầu đường. 21:00–05:59 +50.000đ/xe/chiều. Miễn phí chờ. Điểm dừng thêm theo thỏa thuận.'),
('NT_CENTER_CXR','4cho',250000,250000,300000,300000,'1–2','Bao gồm VAT, phí sân bay và cầu đường. 21:00–05:59 +50.000đ/xe/chiều. Miễn phí chờ. Điểm dừng thêm theo thỏa thuận.'),
('NT_CENTER_CXR','7cho',300000,300000,350000,350000,'1–2','Bao gồm VAT, phí sân bay và cầu đường. 21:00–05:59 +50.000đ/xe/chiều. Miễn phí chờ. Điểm dừng thêm theo thỏa thuận.'),
('NT_CENTER_DALAT','16cho',2200000,2500000,2700000,3000000,'3–4','Bao gồm phí sân bay và cầu đường, chưa gồm VAT. Tài liệu không nêu phụ thu đêm.'),
('NT_CENTER_DALAT','4cho',1200000,1200000,1400000,1400000,'3–4','Bao gồm phí sân bay và cầu đường, chưa gồm VAT. Tài liệu không nêu phụ thu đêm.'),
('NT_CENTER_DALAT','7cho',1400000,1350000,1500000,1600000,'3–4','Bao gồm phí sân bay và cầu đường, chưa gồm VAT. Tài liệu không nêu phụ thu đêm.'),
('NT_CENTER_DOC_LET','16cho',1100000,950000,1000000,1000000,'2','Bao gồm VAT và cầu đường. Vé vào cổng, khu vui chơi tính riêng. 21:00–05:59 +50.000đ/xe/chiều.'),
('NT_CENTER_DOC_LET','4cho',550000,500000,550000,550000,'2','Bao gồm VAT và cầu đường. Vé vào cổng, khu vui chơi tính riêng. 21:00–05:59 +50.000đ/xe/chiều.'),
('NT_CENTER_DOC_LET','7cho',650000,550000,600000,600000,'2','Bao gồm VAT và cầu đường. Vé vào cổng, khu vui chơi tính riêng. 21:00–05:59 +50.000đ/xe/chiều.'),
('NT_CENTER_TUY_HOA','16cho',2000000,2500000,2800000,2800000,'3–4','Bao gồm phí sân bay và cầu đường, chưa gồm VAT. Tài liệu không nêu phụ thu đêm.'),
('NT_CENTER_TUY_HOA','4cho',1100000,1000000,1200000,1300000,'3–4','Bao gồm phí sân bay và cầu đường, chưa gồm VAT. Tài liệu không nêu phụ thu đêm.'),
('NT_CENTER_TUY_HOA','7cho',1300000,1200000,1400000,1500000,'3–4','Bao gồm phí sân bay và cầu đường, chưa gồm VAT. Tài liệu không nêu phụ thu đêm.');

ALTER TABLE bookings ADD COLUMN transfer_quote jsonb, ADD COLUMN pickup_address text,
 ADD COLUMN dropoff_address text, ADD COLUMN bags integer CHECK (bags BETWEEN 0 AND 100);
