-- The authenticator secret remains in the server environment.
ALTER TABLE admin_users ADD COLUMN last_totp_step bigint;
