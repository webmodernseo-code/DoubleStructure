import { NextRequest, NextResponse } from "next/server";
import { getSql } from "@/lib/db";
import { computeRiskSummary, estimateLotSize, type AccountSettings, type TradeRow } from "@/lib/risk";
import { buildOpportunityEmailHtml, sendResendEmail } from "@/lib/email";

export async function POST(req: NextRequest) {
  // Browser requests are protected by the dashboard session middleware;
  // machine requests must carry the scanner secret.
  const scannerKey = req.headers.get("x-scanner-key");
  if (scannerKey && (!process.env.SCANNER_API_KEY || scannerKey !== process.env.SCANNER_API_KEY)) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }
  try {
    const body = await req.json();
    const sql = getSql();

    // Optional scanner auth when coming from MT5 Python worker
    const isFromScanner = Boolean(scannerKey && process.env.SCANNER_API_KEY && scannerKey === process.env.SCANNER_API_KEY);

    const items = Array.isArray(body.opportunities) ? body.opportunities : [body];
    const [settingsRows, trades] = await Promise.all([
      sql`SELECT * FROM account_settings WHERE id = 1`,
      sql`SELECT * FROM trades`,
    ]);
    const settings = settingsRows[0] as AccountSettings;
    const risk = computeRiskSummary(settings, trades as TradeRow[]);

    const saved = [];
    for (const item of items) {
      const safeFoundation =
        item.foundation === "Two in One" ? "Two in One" : "Structure détachée";
      const existing = await sql`
        SELECT id, phase, alert_sent FROM opportunities
        WHERE pair = ${item.pair} AND timeframe = ${item.timeframe} AND phase IN ('Construction','Surveillance','En cours')
        LIMIT 1
      `;

      let row;
      if (existing.length > 0) {
        const res = await sql`
          UPDATE opportunities SET
            phase = ${item.phase ?? existing[0].phase},
            direction = ${item.direction},
            foundation = ${safeFoundation},
            structure_1 = ${item.structure_1 ?? ""},
            structure_2 = ${item.structure_2 ?? ""},
            s2_type = ${item.s2_type ?? "Consolidation"},
            psych_zone = ${item.psych_zone ?? ""},
            trigger_condition = ${item.trigger_condition ?? ""},
            entry_price = ${Number(item.entry_price)},
            stop_loss = ${Number(item.stop_loss)},
            take_profit = ${Number(item.take_profit)},
            estimated_rr = ${Number(item.estimated_rr)},
            ema_100 = ${item.ema_100 !== undefined ? Number(item.ema_100) : null},
            ema_note = ${item.ema_note ?? ""},
            management_zones = ${item.management_zones ?? ""},
            swap_status = ${item.swap_status ?? "Neutre"},
            candles_json = ${item.candles_json ? JSON.stringify(item.candles_json) : null}::jsonb,
            updated_at = NOW()
          WHERE id = ${existing[0].id}
          RETURNING *
        `;
        row = res[0];
      } else {
        const res = await sql`
          INSERT INTO opportunities (
            pair, phase, direction, timeframe, foundation, structure_1, structure_2, s2_type,
            psych_zone, trigger_condition, entry_price, stop_loss, take_profit, estimated_rr,
            ema_100, ema_note, management_zones, swap_status, news_warning, comment, candles_json
          ) VALUES (
            ${item.pair}, ${item.phase ?? "Construction"}, ${item.direction}, ${item.timeframe},
            ${safeFoundation}, ${item.structure_1 ?? ""}, ${item.structure_2 ?? ""},
            ${item.s2_type ?? "Consolidation"}, ${item.psych_zone ?? ""}, ${item.trigger_condition ?? ""},
            ${Number(item.entry_price)}, ${Number(item.stop_loss)}, ${Number(item.take_profit)},
            ${Number(item.estimated_rr)}, ${item.ema_100 !== undefined ? Number(item.ema_100) : null},
            ${item.ema_note ?? ""}, ${item.management_zones ?? ""}, ${item.swap_status ?? "Neutre"},
            ${item.news_warning ?? ""}, ${item.comment ?? ""},
            ${item.candles_json ? JSON.stringify(item.candles_json) : null}::jsonb
          )
          RETURNING *
        `;
        row = res[0];
      }

      // Auto-send Resend email alert if Surveillance, not yet alerted, alerts enabled, and quota not reached
      if (
        isFromScanner &&
        row.phase === "Surveillance" &&
        !row.alert_sent &&
        settings.email_alerts_enabled &&
        risk.canTakeNewTrade &&
        Number(row.estimated_rr) >= 2.5
      ) {
        const { slPips, lotSize } = estimateLotSize(row.pair, row.entry_price, row.stop_loss, risk.currentRiskAmount);
        const subject = `[DS · ${row.direction.toUpperCase()}] ${row.pair} ${row.timeframe} — Ratio ${Number(row.estimated_rr).toFixed(2)}R · Lot ${lotSize}`;
        const html = buildOpportunityEmailHtml({
          pair: row.pair,
          timeframe: row.timeframe,
          direction: row.direction,
          foundation: row.foundation,
          triggerCondition: row.trigger_condition,
          entryPrice: row.entry_price,
          stopLoss: row.stop_loss,
          takeProfit: row.take_profit,
          rr: Number(row.estimated_rr),
          slPips,
          lotSize,
          riskPct: risk.currentRiskPct,
          riskAmount: risk.currentRiskAmount,
          managementZones: row.management_zones,
          newsWarning: row.news_warning,
          weeklyTaken: risk.weeklyTakenCount,
          weeklyQuota: risk.weeklyQuota,
          appUrl: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
        });

        const emailRes = await sendResendEmail({ to: settings.alert_email, subject, html });
        await sql`
          INSERT INTO alert_logs (alert_type, pair, recipient, subject, status, error_message)
          VALUES ('opportunity', ${row.pair}, ${settings.alert_email}, ${subject}, ${emailRes.ok ? "sent" : "error"}, ${emailRes.error ?? null})
        `;
        if (emailRes.ok) {
          await sql`UPDATE opportunities SET alert_sent = TRUE WHERE id = ${row.id}`;
        }
      }

      saved.push(row);
    }

    if (isFromScanner) {
      await sql`UPDATE account_settings SET last_scan_at = NOW() WHERE id = 1`;
    }

    return NextResponse.json({ opportunities: saved });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erreur lors de l'enregistrement de l'opportunité" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const sql = getSql();
    const id = Number(body.id);
    const res = await sql`
      UPDATE opportunities
      SET
        phase = COALESCE(${body.phase ?? null}, phase),
        comment = COALESCE(${body.comment ?? null}, comment),
        news_warning = COALESCE(${body.news_warning ?? null}, news_warning),
        tv_chart_url = COALESCE(${body.tv_chart_url ?? null}, tv_chart_url),
        analysis_img = CASE WHEN ${body.analysis_img !== undefined} THEN ${body.analysis_img ?? null} ELSE analysis_img END,
        updated_at = NOW()
      WHERE id = ${id}
      RETURNING *
    `;
    if (!res.length) return NextResponse.json({ error: "Opportunité introuvable" }, { status: 404 });
    return NextResponse.json({ opportunity: res[0] });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Erreur" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = Number(searchParams.get("id"));
    const sql = getSql();
    await sql`DELETE FROM opportunities WHERE id = ${id}`;
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Erreur" }, { status: 500 });
  }
}
