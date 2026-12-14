-- Seeded inventory stays private until a staff member checks the supplier.
ALTER TABLE products
  ADD COLUMN supply_verified boolean NOT NULL DEFAULT false,
  ADD COLUMN price_verified boolean NOT NULL DEFAULT false,
  ADD COLUMN verified_details text NOT NULL DEFAULT '',
  ADD CONSTRAINT products_verified_price_positive CHECK (NOT price_verified OR price > 0);
ALTER TABLE rooms
  ADD COLUMN supply_verified boolean NOT NULL DEFAULT false,
  ADD COLUMN price_verified boolean NOT NULL DEFAULT false,
  ADD CONSTRAINT rooms_verified_price_positive CHECK (NOT price_verified OR price > 0);
ALTER TABLE departures ADD COLUMN supply_verified boolean NOT NULL DEFAULT false;
