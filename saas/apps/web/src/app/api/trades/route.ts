import { NextRequest, NextResponse } from "next/server";
import { getSql } from "@/lib/db";
import { computeRiskSummary, estimateLotSize, type AccountSettings, type TradeRow } from "@/lib/risk";
import { CHECKLIST_12_ITEMS } from "@/lib/constants";

const DAYS_FR = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
const MONTHS_FR = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const sql = getSql();

    const [settingsRows, existingTrades] = await Promise.all([
      sql`SELECT * FROM account_settings WHERE id = 1`,
      sql`SELECT * FROM trades`,
    ]);
    const settings = settingsRows[0] as AccountSettings;
    const risk = computeRiskSummary(settings, existingTrades as TradeRow[]);

    const now = new Date();
    const dayOfWeek = body.day_of_week || DAYS_FR[now.getDay()];
    const monthName = body.month_name || MONTHS_FR[now.getMonth()];
    const entryHour = body.entry_hour || `${String(now.getHours()).padStart(2, "0")}h`;

    const riskPct = body.risk_pct !== undefined ? Number(body.risk_pct) : risk.currentRiskPct;
    const riskAmount = Number(((risk.initialCapital * riskPct) / 100).toFixed(2));
    let lotSize = body.lot_size !== undefined && body.lot_size !== null ? Number(body.lot_size) : null;
    if (lotSize === null && body.entry_price && body.stop_loss) {
      lotSize = estimateLotSize(body.pair, Number(body.entry_price), Number(body.stop_loss), riskAmount).lotSize;
    }

    const checklist = Array.isArray(body.checklist_json)
      ? body.checklist_json
      : CHECKLIST_12_ITEMS.map(() => false);

    const status = body.status || "En cours";
    const resultR = body.result_r !== undefined && body.result_r !== null && body.result_r !== "" ? Number(body.result_r) : null;
    const resultPct = resultR !== null ? Number((resultR * riskPct).toFixed(2)) : null;

    const inserted = await sql`
      INSERT INTO trades (
        opportunity_id, title, pair, timeframe, direction, structure_1, structure_2, foundation,
        entry_type, swap_status, plan_respected, risk_pct, risk_amount, lot_size,
        entry_price, stop_loss, take_profit, is_breakeven, status, result_r, result_pct,
        day_of_week, month_name, entry_hour, checklist_json, notes_entry, notes_management, notes_exit, img_entry
      ) VALUES (
        ${body.opportunity_id ?? null},
        ${body.title || `${body.pair} · ${body.direction} ${body.timeframe}`},
        ${body.pair},
        ${body.timeframe || "M30"},
        ${body.direction || "Achat"},
        ${body.structure_1 || (body.direction === "Vente" ? "Tendance haussière" : "Tendance baissière")},
        ${body.structure_2 || "Consolidation"},
        ${body.foundation || "Structure détachée"},
        ${body.entry_type || "Cassure directe"},
        ${body.swap_status || "Neutre"},
        ${body.plan_respected || "Conforme"},
        ${riskPct},
        ${riskAmount},
        ${lotSize},
        ${body.entry_price ? Number(body.entry_price) : null},
        ${body.stop_loss ? Number(body.stop_loss) : null},
        ${body.take_profit ? Number(body.take_profit) : null},
        ${Boolean(body.is_breakeven)},
        ${status},
        ${resultR},
        ${resultPct},
        ${dayOfWeek},
        ${monthName},
        ${entryHour},
        ${JSON.stringify(checklist)}::jsonb,
        ${body.notes_entry || ""},
        ${body.notes_management || ""},
        ${body.notes_exit || ""},
        ${body.img_entry ?? null}
      )
      RETURNING *
    `;

    if (body.opportunity_id) {
      await sql`UPDATE opportunities SET phase = 'En cours', updated_at = NOW() WHERE id = ${Number(body.opportunity_id)}`;
    }

    return NextResponse.json({ trade: inserted[0] });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erreur de création du trade" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const sql = getSql();
    const id = Number(body.id);

    const rows = await sql`SELECT * FROM trades WHERE id = ${id}`;
    if (rows.length === 0) {
      return NextResponse.json({ error: "Trade introuvable" }, { status: 404 });
    }
    const cur = rows[0];

    const status = body.status ?? cur.status;
    const isClosed = status === "Take profit" || status === "Gains" || status === "Stop loss";
    const resultR =
      body.result_r !== undefined
        ? body.result_r === null || body.result_r === ""
          ? null
          : Number(body.result_r)
        : cur.result_r;
    const riskPct = body.risk_pct !== undefined ? Number(body.risk_pct) : Number(cur.risk_pct);
    const resultPct = resultR !== null ? Number((resultR * riskPct).toFixed(2)) : null;

    const entryPrice =
      body.entry_price !== undefined
        ? body.entry_price === null || body.entry_price === ""
          ? null
          : Number(body.entry_price)
        : cur.entry_price;
    const stopLoss =
      body.stop_loss !== undefined
        ? body.stop_loss === null || body.stop_loss === ""
          ? null
          : Number(body.stop_loss)
        : cur.stop_loss;
    const takeProfit =
      body.take_profit !== undefined
        ? body.take_profit === null || body.take_profit === ""
          ? null
          : Number(body.take_profit)
        : cur.take_profit;
    let lotSize =
      body.lot_size !== undefined
        ? body.lot_size === null || body.lot_size === ""
          ? null
          : Number(body.lot_size)
        : cur.lot_size;
    if (
      body.lot_size === undefined &&
      (body.entry_price !== undefined || body.stop_loss !== undefined) &&
      entryPrice &&
      stopLoss &&
      Number(entryPrice) !== Number(stopLoss)
    ) {
      lotSize = estimateLotSize(cur.pair, Number(entryPrice), Number(stopLoss), Number(cur.risk_amount)).lotSize;
    }

    const updated = await sql`
      UPDATE trades
      SET
        status = ${status},
        is_breakeven = ${body.is_breakeven !== undefined ? Boolean(body.is_breakeven) : cur.is_breakeven},
        plan_respected = ${body.plan_respected ?? cur.plan_respected},
        entry_type = ${body.entry_type ?? cur.entry_type},
        swap_status = ${body.swap_status ?? cur.swap_status},
        entry_price = ${entryPrice},
        stop_loss = ${stopLoss},
        take_profit = ${takeProfit},
        lot_size = ${lotSize},
        result_r = ${resultR},
        result_pct = ${resultPct},
        checklist_json = ${body.checklist_json ? JSON.stringify(body.checklist_json) : JSON.stringify(cur.checklist_json)}::jsonb,
        notes_entry = ${body.notes_entry !== undefined ? body.notes_entry : cur.notes_entry},
        notes_management = ${body.notes_management !== undefined ? body.notes_management : cur.notes_management},
        notes_exit = ${body.notes_exit !== undefined ? body.notes_exit : cur.notes_exit},
        bg_trend = ${body.bg_trend !== undefined ? body.bg_trend : (cur.bg_trend ?? "Neutre")},
        img_entry = ${body.img_entry !== undefined ? body.img_entry : cur.img_entry},
        img_management = ${body.img_management !== undefined ? body.img_management : cur.img_management},
        img_exit = ${body.img_exit !== undefined ? body.img_exit : cur.img_exit},
        closed_at = ${isClosed ? cur.closed_at || new Date().toISOString() : null},
        updated_at = NOW()
      WHERE id = ${id}
      RETURNING *
    `;

    if (isClosed && cur.opportunity_id) {
      await sql`UPDATE opportunities SET phase = 'Clôturé', updated_at = NOW() WHERE id = ${Number(cur.opportunity_id)}`;
    }

    return NextResponse.json({ trade: updated[0] });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erreur de mise à jour du trade" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = Number(searchParams.get("id"));
    const sql = getSql();
    await sql`DELETE FROM trades WHERE id = ${id}`;
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Erreur de suppression" }, { status: 500 });
  }
}
