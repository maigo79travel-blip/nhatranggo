UPDATE products SET location='Phú Quốc',updated_at=now()
WHERE id IN ('home-1','home-2') AND type='combo'
AND title LIKE '%Phú Quốc%' AND location='Nha Trang, Khánh Hòa';
