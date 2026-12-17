import { NextRequest, NextResponse } from "next/server";
import { getSql } from "@/lib/db";
import { computeRiskSummary, type AccountSettings, type TradeRow } from "@/lib/risk";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const key = process.env.SCANNER_API_KEY;
  if (!key || req.headers.get("x-scanner-key") !== key) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }

  try {
    const sql = getSql();
    const [settingsRows, trades, scanAccounts] = await Promise.all([
      sql`SELECT * FROM account_settings WHERE id = 1`,
      sql`SELECT * FROM trades`,
      sql`SELECT id FROM mt5_accounts WHERE scan_enabled = true AND connection_status = 'connected' LIMIT 1`,
    ]);
    const settings = settingsRows[0] as AccountSettings | undefined;
    if (!settings) return NextResponse.json({ error: "Compte non configuré" }, { status: 503 });
    const risk = computeRiskSummary(settings, trades as TradeRow[]);
    return NextResponse.json({
      scan_interval_hours: Math.max(0.5, Number(settings.scan_interval_hours) || 1),
      weekly_quota: Number(settings.weekly_quota) || 2,
      last_scan_at: settings.last_scan_at,
      can_take_new_trade: risk.canTakeNewTrade,
      risk_block_reason: risk.blockReason,
      current_risk_amount_eur: risk.currentRiskAmount,
      current_risk_pct: risk.currentRiskPct,
      scan_account_id: scanAccounts[0]?.id ?? null,
      initial_capital_eur: risk.initialCapital,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Erreur de lecture" }, { status: 500 });
  }
}
