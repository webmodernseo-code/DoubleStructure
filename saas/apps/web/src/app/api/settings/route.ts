import { NextRequest, NextResponse } from "next/server";
import { getSql } from "@/lib/db";

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const sql = getSql();

    const currentRows = await sql`SELECT * FROM account_settings WHERE id = 1`;
    const cur = currentRows[0];

    const initialCapital = body.initial_capital !== undefined ? Math.max(100, Number(body.initial_capital)) : cur.initial_capital;
    const accountName = body.account_name !== undefined ? String(body.account_name).trim() || "Démo MT5" : cur.account_name;
    const baseRiskPct = body.base_risk_pct !== undefined ? Math.min(5, Math.max(0.25, Number(body.base_risk_pct))) : cur.base_risk_pct;
    const weeklyQuota = body.weekly_quota !== undefined ? Math.min(50, Math.max(1, Math.round(Number(body.weekly_quota)))) : cur.weekly_quota;
    const pausedUntilSunday = body.paused_until_sunday !== undefined ? Boolean(body.paused_until_sunday) : cur.paused_until_sunday;
    const scanIntervalHours = body.scan_interval_hours !== undefined ? Math.max(0.5, Number(body.scan_interval_hours)) : cur.scan_interval_hours;
    const alertEmail = body.alert_email !== undefined ? String(body.alert_email).trim() : cur.alert_email;
    const emailAlertsEnabled = body.email_alerts_enabled !== undefined ? Boolean(body.email_alerts_enabled) : cur.email_alerts_enabled;
    const sundayBriefingEnabled = body.sunday_briefing_enabled !== undefined ? Boolean(body.sunday_briefing_enabled) : cur.sunday_briefing_enabled;

    const updated = await sql`
      UPDATE account_settings
      SET
        account_name = ${accountName},
        initial_capital = ${initialCapital},
        base_risk_pct = ${baseRiskPct},
        weekly_quota = ${weeklyQuota},
        paused_until_sunday = ${pausedUntilSunday},
        scan_interval_hours = ${scanIntervalHours},
        alert_email = ${alertEmail},
        email_alerts_enabled = ${emailAlertsEnabled},
        sunday_briefing_enabled = ${sundayBriefingEnabled},
        updated_at = NOW()
      WHERE id = 1
      RETURNING *
    `;

    return NextResponse.json({ settings: updated[0] });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erreur de mise à jour des paramètres" },
      { status: 500 }
    );
  }
}
