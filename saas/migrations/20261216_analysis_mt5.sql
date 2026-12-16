-- Stop older workers before migrating. Review existing queue entries first.
BEGIN;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS analysis_img text,
  ADD COLUMN IF NOT EXISTS tv_chart_url text;
ALTER TABLE trades ADD COLUMN IF NOT EXISTS mt5_ticket bigint;
CREATE TABLE IF NOT EXISTS mt5_order_queue (
  id serial PRIMARY KEY,
  trade_id bigint NOT NULL REFERENCES trades(id),
  pair text NOT NULL,
  direction text NOT NULL,
  lot_size numeric NOT NULL CHECK (lot_size > 0),
  stop_loss numeric NOT NULL CHECK (stop_loss > 0),
  take_profit numeric NOT NULL CHECK (take_profit > 0),
  status text NOT NULL DEFAULT 'pending',
  mt5_ticket bigint,
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now(),
  executed_at timestamptz
);
ALTER TABLE mt5_order_queue DROP CONSTRAINT IF EXISTS mt5_order_queue_status_check;
ALTER TABLE mt5_order_queue ADD CONSTRAINT mt5_order_queue_status_check
  CHECK (status IN ('pending','processing','executed','failed','cancelled'));
CREATE UNIQUE INDEX IF NOT EXISTS mt5_one_order_per_trade ON mt5_order_queue(trade_id)
  WHERE status IN ('pending','processing','executed');
COMMIT;
