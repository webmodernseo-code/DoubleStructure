-- Table des alertes de prix programmées (surveillées H24 par le Worker MT5, zéro ordre auto)
CREATE TABLE IF NOT EXISTS price_alerts (
  id SERIAL PRIMARY KEY,
  pair VARCHAR(16) NOT NULL,
  timeframe VARCHAR(8) NOT NULL DEFAULT 'H1',
  condition_type VARCHAR(24) NOT NULL DEFAULT 'above', -- above | below | zone | breakeven | sl_watch | tp_watch
  target_price NUMERIC(12, 5) NOT NULL,
  target_price_high NUMERIC(12, 5),
  alert_category VARCHAR(32) NOT NULL DEFAULT 'Entrée / Cassure',
  note TEXT NOT NULL DEFAULT '',
  opportunity_id INTEGER REFERENCES opportunities(id) ON DELETE SET NULL,
  trade_id INTEGER REFERENCES trades(id) ON DELETE SET NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'active', -- active | triggered | paused
  triggered_price NUMERIC(12, 5),
  triggered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_price_alerts_status ON price_alerts(status, pair);
