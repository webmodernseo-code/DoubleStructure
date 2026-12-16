import { NextRequest, NextResponse } from "next/server";
import { getSql } from "@/lib/db";
import { computeRiskSummary, estimateLotSize, type AccountSettings, type TradeRow } from "@/lib/risk";
import { buildOpportunityEmailHtml, sendResendEmail } from "@/lib/email";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const sql = getSql();

    const [settingsRows, opportunities, trades] = await Promise.all([
      sql`SELECT * FROM account_settings WHERE id = 1`,
      sql`SELECT * FROM opportunities WHERE phase IN ('Surveillance','Construction') ORDER BY CASE phase WHEN 'Surveillance' THEN 1 ELSE 2 END, estimated_rr DESC LIMIT 5`,
      sql`SELECT * FROM trades`,
    ]);

    const settings = settingsRows[0] as AccountSettings;
    const risk = computeRiskSummary(settings, trades as TradeRow[]);
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

    if (body.type === "opportunity" && body.opportunity_id) {
      const oppRows = await sql`SELECT * FROM opportunities WHERE id = ${Number(body.opportunity_id)}`;
      if (oppRows.length === 0) {
        return NextResponse.json({ error: "Opportunité introuvable" }, { status: 404 });
      }
      const opp = oppRows[0];
      const { slPips, lotSize } = estimateLotSize(opp.pair, opp.entry_price, opp.stop_loss, risk.currentRiskAmount);
      const subject = `[DS · ${opp.direction.toUpperCase()}] ${opp.pair} ${opp.timeframe} — Ratio ${Number(opp.estimated_rr).toFixed(2)}R · Lot ${lotSize}`;
      const html = buildOpportunityEmailHtml({
        pair: opp.pair,
        timeframe: opp.timeframe,
        direction: opp.direction,
        foundation: opp.foundation,
        triggerCondition: opp.trigger_condition,
        entryPrice: opp.entry_price,
        stopLoss: opp.stop_loss,
        takeProfit: opp.take_profit,
        rr: Number(opp.estimated_rr),
        slPips,
        lotSize,
        riskPct: risk.currentRiskPct,
        riskAmount: risk.currentRiskAmount,
        managementZones: opp.management_zones,
        newsWarning: opp.news_warning,
        weeklyTaken: risk.weeklyTakenCount,
        weeklyQuota: risk.weeklyQuota,
        appUrl,
      });

      const res = await sendResendEmail({ to: settings.alert_email, subject, html });
      await sql`
        INSERT INTO alert_logs (alert_type, pair, recipient, subject, status, error_message)
        VALUES ('opportunity', ${opp.pair}, ${settings.alert_email}, ${subject}, ${res.ok ? "sent" : "error"}, ${res.error ?? null})
      `;
      return NextResponse.json(res, { status: res.ok ? 200 : 400 });
    }

    // Default: Sunday briefing email
    const rowsHtml = opportunities
      .map((o) => {
        const { lotSize } = estimateLotSize(o.pair, o.entry_price, o.stop_loss, risk.currentRiskAmount);
        return `
        <tr>
          <td style="padding:10px 8px;border-bottom:1px solid #f3f4f6;font-weight:600;">${o.pair} <span style="color:#6b7280;font-weight:400;">(${o.timeframe})</span></td>
          <td style="padding:10px 8px;border-bottom:1px solid #f3f4f6;color:${o.direction === "Achat" ? "#059669" : "#dc2626"};font-weight:600;">${o.direction}</td>
          <td style="padding:10px 8px;border-bottom:1px solid #f3f4f6;">${o.phase}</td>
          <td style="padding:10px 8px;border-bottom:1px solid #f3f4f6;text-align:right;font-weight:600;">${Number(o.estimated_rr).toFixed(2)} R</td>
          <td style="padding:10px 8px;border-bottom:1px solid #f3f4f6;text-align:right;">${lotSize}</td>
        </tr>`;
      })
      .join("");

    const subject = `[Double Structure] Briefing de la semaine — ${opportunities.length} opportunités à suivre (Quota ${risk.weeklyTakenCount}/${risk.weeklyQuota})`;
    const html = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f9fafb;padding:24px;color:#111827;">
      <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">
        <div style="padding:20px 24px;border-bottom:1px solid #e5e7eb;">
          <div style="font-size:12px;color:#6b7280;">Double Structure · ${settings.account_name} (${risk.initialCapital.toLocaleString("fr-FR")} €)</div>
          <div style="font-size:19px;font-weight:700;margin-top:4px;">Briefing hebdomadaire des opportunités</div>
          <div style="font-size:13px;color:#4b5563;margin-top:4px;">Palier actif : ${risk.currentRiskPct} % (${risk.currentRiskAmount} € / trade) · Objectif max : ${risk.weeklyQuota} opportunités prises cette semaine.</div>
        </div>
        <div style="padding:20px 24px;">
          <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:20px;">
            <thead>
              <tr style="text-align:left;color:#6b7280;font-size:12px;border-bottom:1px solid #e5e7eb;">
                <th style="padding:8px;">Paire</th>
                <th style="padding:8px;">Sens</th>
                <th style="padding:8px;">Phase</th>
                <th style="padding:8px;text-align:right;">Ratio</th>
                <th style="padding:8px;text-align:right;">Lot MT5</th>
              </tr>
            </thead>
            <tbody>${rowsHtml || '<tr><td colspan="5" style="padding:12px;color:#6b7280;">Aucune opportunité détectée pour le moment.</td></tr>'}</tbody>
          </table>
          <a href="${appUrl}" style="display:inline-block;background:#111827;color:#ffffff;text-decoration:none;font-size:13px;font-weight:600;padding:10px 18px;border-radius:8px;">
            Ouvrir mon Pilote Double Structure
          </a>
        </div>
      </div>
    </div>`;

    const res = await sendResendEmail({ to: settings.alert_email, subject, html });
    await sql`
      INSERT INTO alert_logs (alert_type, pair, recipient, subject, status, error_message)
      VALUES ('sunday_briefing', NULL, ${settings.alert_email}, ${subject}, ${res.ok ? "sent" : "error"}, ${res.error ?? null})
    `;

    return NextResponse.json(res, { status: res.ok ? 200 : 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erreur d'envoi Resend" },
      { status: 500 }
    );
  }
}
