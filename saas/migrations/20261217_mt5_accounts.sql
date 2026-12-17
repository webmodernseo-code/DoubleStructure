BEGIN;

CREATE TABLE IF NOT EXISTS mt5_accounts (
  id bigserial PRIMARY KEY,
  label text NOT NULL CHECK (char_length(label) BETWEEN 1 AND 80),
  login text NOT NULL CHECK (login ~ '^[0-9]{4,16}$'),
  server text NOT NULL CHECK (char_length(server) BETWEEN 1 AND 120),
  password_ciphertext text NOT NULL,
  password_iv text NOT NULL,
  password_tag text NOT NULL,
  account_mode text CHECK (account_mode IN ('demo','contest','real')),
  currency text,
  balance numeric,
  connection_status text NOT NULL DEFAULT 'not_tested'
    CHECK (connection_status IN ('not_tested','pending','connected','failed')),
  connection_message text,
  scan_enabled boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  last_checked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS mt5_accounts_unique_login_server
  ON mt5_accounts (login, server);
CREATE UNIQUE INDEX IF NOT EXISTS mt5_accounts_single_scan_source
  ON mt5_accounts (scan_enabled) WHERE scan_enabled = true;

ALTER TABLE mt5_order_queue
  ADD COLUMN IF NOT EXISTS mt5_account_id bigint REFERENCES mt5_accounts(id) ON DELETE SET NULL;
ALTER TABLE mt5_order_queue ADD COLUMN IF NOT EXISTS risk_cap_eur numeric;
ALTER TABLE trades
  ADD COLUMN IF NOT EXISTS mt5_account_id bigint REFERENCES mt5_accounts(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS mt5_order_queue_account_pending
  ON mt5_order_queue (mt5_account_id, status, created_at);

COMMIT;
