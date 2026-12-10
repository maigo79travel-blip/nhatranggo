-- An earlier version of 095 marked the nine sample tours verified.
-- Both updated_at and schema_migrations.applied_at used transaction now().
-- Leave products reviewed by staff since that migration untouched.
UPDATE products p
SET supply_verified = false, price_verified = false, updated_at = now()
FROM schema_migrations m
WHERE m.name = '095_telegram_settings_and_tours.sql'
  AND p.updated_at = m.applied_at
  AND p.type = 'tour'
  AND p.id ~ '^tours-[1-9]$'
  AND p.supply_verified AND p.price_verified;
