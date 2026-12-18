import { getSql } from "@/lib/db";
import { computeRiskSummary, type AccountSettings, type TradeRow } from "@/lib/risk";
import { DashboardApp, type AlertLogRow, type OpportunityRow } from "@/components/DashboardApp";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const sql = getSql();
  const [settingsRows, opportunities, trades, alertLogs] = await Promise.all([
    sql`SELECT * FROM account_settings WHERE id = 1`,
    sql`SELECT * FROM opportunities ORDER BY CASE phase WHEN 'Surveillance' THEN 1 WHEN 'En cours' THEN 2 WHEN 'Construction' THEN 3 WHEN 'Clôturé' THEN 4 ELSE 5 END, estimated_rr DESC, updated_at DESC`,
    sql`SELECT * FROM trades ORDER BY opened_at DESC`,
    sql`SELECT * FROM alert_logs ORDER BY created_at DESC LIMIT 20`,
  ]);

  const rawSettings = (settingsRows[0] ?? {}) as Record<string, unknown>;
  const { dashboard_password_hash: _hash, ...safeSettings } = rawSettings;
  void _hash;
  const settings = safeSettings as unknown as AccountSettings;
  const risk = computeRiskSummary(settings, trades as TradeRow[]);

  return (
    <DashboardApp
      initialData={{
        settings,
        risk,
        opportunities: opportunities as OpportunityRow[],
        trades: trades as TradeRow[],
        alertLogs: alertLogs as AlertLogRow[],
      }}
    />
  );
}
