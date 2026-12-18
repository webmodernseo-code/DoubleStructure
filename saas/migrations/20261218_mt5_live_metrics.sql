-- Live MT5 account metrics synchronized every 30s by the 24/7 MT5 Worker
ALTER TABLE mt5_accounts
  ADD COLUMN IF NOT EXISTS equity NUMERIC(14,2),
  ADD COLUMN IF NOT EXISTS margin_free NUMERIC(14,2),
  ADD COLUMN IF NOT EXISTS margin_used NUMERIC(14,2),
  ADD COLUMN IF NOT EXISTS floating_profit NUMERIC(14,2);
