-- Admin-configurable Telegram notifications.

CREATE TABLE IF NOT EXISTS notification_settings (
  id text PRIMARY KEY,
  enabled boolean NOT NULL DEFAULT false,
  bot_token text NOT NULL DEFAULT '',
  chat_id text NOT NULL DEFAULT '',
  thread_id text NOT NULL DEFAULT '',
  notify_transfers boolean NOT NULL DEFAULT true,
  notify_tours boolean NOT NULL DEFAULT true,
  notify_other boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by text NOT NULL DEFAULT ''
);

INSERT INTO notification_settings (id)
VALUES ('telegram')
ON CONFLICT (id) DO NOTHING;

ALTER TABLE notification_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON notification_settings FROM PUBLIC;

DO $$
DECLARE api_role text;
BEGIN
  FOREACH api_role IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = api_role) THEN
      EXECUTE format('REVOKE ALL ON notification_settings FROM %I', api_role);
    END IF;
  END LOOP;
END $$;

