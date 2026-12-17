-- Actions MT5 manuelles complètes : ouverture, modification SL/TP et clôture + lien compte sur trades
ALTER TABLE mt5_order_queue
  ADD COLUMN IF NOT EXISTS action_type TEXT NOT NULL DEFAULT 'open';

ALTER TABLE mt5_order_queue
  ADD COLUMN IF NOT EXISTS target_ticket BIGINT;

ALTER TABLE mt5_order_queue
  ADD COLUMN IF NOT EXISTS closed_profit_eur DOUBLE PRECISION;

ALTER TABLE trades
  ADD COLUMN IF NOT EXISTS mt5_account_id BIGINT REFERENCES mt5_accounts(id);
