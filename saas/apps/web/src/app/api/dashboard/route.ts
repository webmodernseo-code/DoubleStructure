import { NextResponse } from "next/server";
import { getSql } from "@/lib/db";
import { computeRiskSummary, type AccountSettings, type TradeRow } from "@/lib/risk";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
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

    return NextResponse.json({
      settings,
      risk,
      opportunities,
      trades,
      alertLogs,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erreur de chargement du dashboard" },
      { status: 500 }
    );
  }
}
