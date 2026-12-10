-- Retire imported promotional text while retaining locally edited CMS copy.
UPDATE site_content SET value=to_jsonb('Khách sạn và resort'::text) WHERE key='home.text-095' AND value=to_jsonb('
          Khách sạn có giá tốt nhất
        '::text);
UPDATE site_content SET value=to_jsonb('Tour du lịch'::text) WHERE key='home.text-103' AND value=to_jsonb('
          Tour hàng ngày giá tốt
        '::text);
UPDATE site_content SET value=jsonb_set(value,'{title}',to_jsonb('Khách sạn và resort'::text)) WHERE key='metadata.hotels' AND value->>'title'='Khách sạn & Resort giá tốt';
UPDATE site_content SET value=jsonb_set(value,'{title}',to_jsonb('Tour du lịch Nha Trang'::text)) WHERE key='metadata.tours' AND value->>'title'='Tour đảo Nha Trang hằng ngày';
UPDATE site_content SET value=jsonb_set(value,'{description}',to_jsonb('Tìm khách sạn, tour và xe đưa đón tại Nha Trang, Cam Ranh. Gửi yêu cầu để xác nhận lịch trình và báo giá.'::text)) WHERE key='site.metadata' AND value->>'description'='Khám phá Nha Trang, Cam Ranh: khách sạn, resort, tour đảo và xe đưa đón. Tư vấn 24/7.';
UPDATE translations SET value=jsonb_set(value,'{value}',to_jsonb('Hotels and resorts'::text)) WHERE entity='content' AND entity_key='home.text-095' AND locale='en' AND value->>'value'='Best-Value Hotels';
UPDATE translations SET value=jsonb_set(value,'{value}',to_jsonb('Tours'::text)) WHERE entity='content' AND entity_key='home.text-103' AND locale='en' AND value->>'value'='Best-Value Daily Tours';
UPDATE translations SET value=jsonb_set(value,'{value}',to_jsonb('Отели и курорты'::text)) WHERE entity='content' AND entity_key='home.text-095' AND locale='ru' AND value->>'value'='Отели по лучшим ценам';
UPDATE translations SET value=jsonb_set(value,'{value}',to_jsonb('Экскурсии'::text)) WHERE entity='content' AND entity_key='home.text-103' AND locale='ru' AND value->>'value'='Выгодные ежедневные туры';
UPDATE translations SET value=jsonb_set(value,'{value}',to_jsonb('호텔 및 리조트'::text)) WHERE entity='content' AND entity_key='home.text-095' AND locale='ko' AND value->>'value'='최저가 추천 호텔';
UPDATE translations SET value=jsonb_set(value,'{value}',to_jsonb('투어'::text)) WHERE entity='content' AND entity_key='home.text-103' AND locale='ko' AND value->>'value'='가성비 최고 데일리 투어';
UPDATE translations SET value=jsonb_set(value,'{value}',to_jsonb('酒店与度假村'::text)) WHERE entity='content' AND entity_key='home.text-095' AND locale='zh' AND value->>'value'='超值精选酒店';
UPDATE translations SET value=jsonb_set(value,'{value}',to_jsonb('旅游线路'::text)) WHERE entity='content' AND entity_key='home.text-103' AND locale='zh' AND value->>'value'='超值每日精选游';
