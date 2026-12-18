-- Extension de price_alerts pour l'exécution automatique armée sur compte MT5 DÉMO uniquement
ALTER TABLE price_alerts
  ADD COLUMN IF NOT EXISTS auto_execute BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS auto_action VARCHAR(20) NOT NULL DEFAULT 'notify', -- notify | open_trade | modify_sltp
  ADD COLUMN IF NOT EXISTS wait_candle_close BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS direction VARCHAR(10),
  ADD COLUMN IF NOT EXISTS stop_loss NUMERIC(12, 5),
  ADD COLUMN IF NOT EXISTS take_profit NUMERIC(12, 5),
  ADD COLUMN IF NOT EXISTS mt5_account_id INTEGER REFERENCES mt5_accounts(id) ON DELETE SET NULL;
