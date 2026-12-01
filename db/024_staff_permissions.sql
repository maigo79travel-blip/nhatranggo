ALTER TABLE admin_users
  DROP CONSTRAINT admin_users_role_check,
  ADD CONSTRAINT admin_users_role_check CHECK (role IN ('super_admin', 'booking', 'editor', 'staff')),
  ADD COLUMN permissions jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(permissions) = 'array');
