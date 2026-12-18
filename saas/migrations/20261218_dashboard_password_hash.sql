-- Store salted scrypt hash when user changes the dashboard password from Settings
ALTER TABLE account_settings
  ADD COLUMN IF NOT EXISTS dashboard_password_hash TEXT,
  ADD COLUMN IF NOT EXISTS password_updated_at TIMESTAMPTZ;
