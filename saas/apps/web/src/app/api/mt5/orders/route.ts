import { NextRequest, NextResponse } from "next/server";
import { getSql } from "@/lib/db";
import { computeRiskSummary, type AccountSettings, type TradeRow } from "@/lib/risk";

export const dynamic = "force-dynamic";

const supportedPairs = new Set([
  "EUR/USD", "GBP/USD", "AUD/USD", "NZD/USD", "USD/CAD", "USD/CHF", "USD/JPY",
  "EUR/GBP", "EUR/JPY", "EUR/CHF", "EUR/CAD", "EUR/AUD", "EUR/NZD",
  "GBP/JPY", "GBP/CHF", "GBP/CAD", "GBP/AUD", "GBP/NZD", "AUD/JPY", "AUD/CHF",
  "AUD/CAD", "AUD/NZD", "NZD/JPY", "NZD/CHF", "NZD/CAD", "CAD/JPY", "CAD/CHF", "CHF/JPY",
]);

function authorizedWorker(req: NextRequest) {
  const key = process.env.SCANNER_API_KEY;
  return Boolean(key && key !== "change-this-secret-token" && req.headers.get("x-scanner-key") === key);
}

// GET/PATCH are for the private worker. POST is protected by the dashboard session in middleware.
export async function GET(req: NextRequest) {
  const requestedId = Number(req.nextUrl.searchParams.get("id"));
  if (req.cookies.get("ds_session") && Number.isSafeInteger(requestedId) && requestedId > 0) {
    try {
      const sql = getSql();
      const [order] = await sql`SELECT id,status,mt5_ticket,error_message FROM mt5_order_queue WHERE id = ${requestedId}`;
      return order ? NextResponse.json({ order }, { headers: { "Cache-Control": "no-store" } })
        : NextResponse.json({ error: "Ordre introuvable" }, { status: 404 });
    } catch (error) {
      return NextResponse.json({ error: error instanceof Error ? error.message : "Erreur" }, { status: 500 });
    }
  }
  if (!authorizedWorker(req)) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  try {
    const sql = getSql();
    const orders = await sql`
      SELECT * FROM mt5_order_queue
      WHERE status = 'pending' AND mt5_account_id IS NOT NULL AND created_at > NOW() - INTERVAL '5 minutes'
      ORDER BY created_at ASC LIMIT 1
    `;
    return NextResponse.json({ orders }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Erreur" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const id = Number(req.nextUrl.searchParams.get("id"));
  if (!Number.isSafeInteger(id) || id <= 0) return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  try {
    const sql = getSql();
    const [order] = await sql`
      UPDATE mt5_order_queue SET status = 'cancelled', error_message = 'Worker MT5 indisponible après confirmation'
      WHERE id = ${id} AND status = 'pending' AND created_at > NOW() - INTERVAL '5 minutes'
      RETURNING id,status
    `;
    return order ? NextResponse.json({ order })
      : NextResponse.json({ error: "L'ordre a déjà commencé ou n'est plus annulable" }, { status: 409 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Erreur" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const tradeId = Number(body?.trade_id);
    const mt5AccountId = Number(body?.mt5_account_id);
    const pair = typeof body?.pair === "string" ? body.pair : "";
    const lotSize = Number(body?.lot_size);
    const stopLoss = Number(body?.stop_loss);
    const takeProfit = Number(body?.take_profit);
    if (!Number.isSafeInteger(tradeId) || tradeId <= 0 || !Number.isSafeInteger(mt5AccountId) || mt5AccountId <= 0 || !supportedPairs.has(pair) ||
        !["Achat", "Vente"].includes(body?.direction) ||
        ![lotSize, stopLoss, takeProfit].every((value) => Number.isFinite(value) && value > 0)) {
      return NextResponse.json({ error: "Paramètres d'ordre invalides." }, { status: 400 });
    }

    const sql = getSql();
    const [tradeRows, settingsRows, allTrades, accountRows] = await Promise.all([
      sql`SELECT * FROM trades WHERE id = ${tradeId} AND status = 'En cours' AND mt5_ticket IS NULL`,
      sql`SELECT * FROM account_settings WHERE id = 1`,
      sql`SELECT * FROM trades`,
      sql`SELECT id,connection_status,balance,currency FROM mt5_accounts WHERE id = ${mt5AccountId} AND is_active = true`,
    ]);
    const trade = tradeRows[0];
    const mt5Account = accountRows[0];
    if (!mt5Account || mt5Account.connection_status !== "connected") {
      return NextResponse.json({ error: "Teste d'abord la connexion du compte MT5 sélectionné." }, { status: 409 });
    }
    if (!trade || trade.pair !== pair || trade.direction !== body.direction ||
        Number(trade.lot_size) !== lotSize || Number(trade.stop_loss) !== stopLoss || Number(trade.take_profit) !== takeProfit) {
      return NextResponse.json({ error: "Le trade a changé, est fermé ou a déjà été envoyé." }, { status: 409 });
    }
    const entry = Number(trade.entry_price);
    const riskDistance = trade.direction === "Achat" ? entry - stopLoss : stopLoss - entry;
    const rewardDistance = trade.direction === "Achat" ? takeProfit - entry : entry - takeProfit;
    if (![entry, riskDistance, rewardDistance].every(Number.isFinite) || riskDistance <= 0 || rewardDistance < riskDistance * 2.5) {
      return NextResponse.json({ error: "Ordre bloqué : SL/TP invalide ou ratio inférieur à 2,5." }, { status: 400 });
    }
    if (!settingsRows.length) return NextResponse.json({ error: "Compte non configuré." }, { status: 503 });
    const risk = computeRiskSummary(settingsRows[0] as AccountSettings, allTrades as TradeRow[]);
    if (!risk.canTakeNewTrade) return NextResponse.json({ error: risk.blockReason || "Nouveaux trades bloqués." }, { status: 409 });

    if (mt5Account.currency !== "EUR" || Number(mt5Account.balance) <= 0) {
      return NextResponse.json({ error: "Les comptes MT5 doivent être en EUR pour appliquer correctement le risque." }, { status: 409 });
    }
    const accountRiskCap = Number(mt5Account.balance) > 0
      ? Math.min(risk.currentRiskAmount, Number(mt5Account.balance) * risk.currentRiskPct / 100)
      : 0;
    if (accountRiskCap <= 0) return NextResponse.json({ error: "Risque disponible invalide pour ce compte." }, { status: 409 });
    const inserted = await sql`
      INSERT INTO mt5_order_queue (trade_id, mt5_account_id, pair, direction, lot_size, stop_loss, take_profit, risk_cap_eur, status)
      SELECT id, ${mt5AccountId}, pair, direction, lot_size, stop_loss, take_profit, ${accountRiskCap}, 'pending'
      FROM trades WHERE id = ${tradeId} AND status = 'En cours' AND mt5_ticket IS NULL
        AND pair = ${pair} AND direction = ${body.direction}
        AND lot_size = ${lotSize} AND stop_loss = ${stopLoss} AND take_profit = ${takeProfit}
      ON CONFLICT DO NOTHING RETURNING *
    `;
    if (!inserted.length) return NextResponse.json({ error: "Trade déjà transmis ou modifié." }, { status: 409 });
    return NextResponse.json({ order: inserted[0] }, { status: 202 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Erreur d'envoi MT5" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  if (!authorizedWorker(req)) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  try {
    const body = await req.json();
    const sql = getSql();
    if (!Number.isSafeInteger(body.id) || !["processing", "failed", "executed"].includes(body.status) ||
        (body.status === "executed" && !(Number.isSafeInteger(body.mt5_ticket) && body.mt5_ticket > 0))) {
      return NextResponse.json({ error: "Transition invalide" }, { status: 400 });
    }
    if (body.status === "processing") {
      const [order] = await sql`
        UPDATE mt5_order_queue q SET status = 'processing'
        FROM trades t WHERE q.id = ${body.id} AND q.status = 'pending'
          AND q.created_at > NOW() - INTERVAL '5 minutes'
          AND t.id = q.trade_id AND t.status = 'En cours' AND t.mt5_ticket IS NULL
          AND (t.pair,t.direction,t.lot_size,t.stop_loss,t.take_profit) =
              (q.pair,q.direction,q.lot_size,q.stop_loss,q.take_profit)
        RETURNING q.*`;
      return order ? NextResponse.json({ order }) : NextResponse.json({ error: "Ordre indisponible" }, { status: 409 });
    }
    const updated = await sql`
      WITH done AS (
        UPDATE mt5_order_queue SET status = ${body.status},
          mt5_ticket = ${body.status === "executed" ? body.mt5_ticket : null},
          error_message = ${body.error_message ?? null}, executed_at = NOW()
        WHERE id = ${body.id} AND status = 'processing' RETURNING *
      ), linked AS (
        UPDATE trades t SET mt5_ticket = d.mt5_ticket,
          mt5_account_id = (SELECT mt5_account_id FROM mt5_order_queue WHERE id = d.id),
          updated_at = NOW()
        FROM done d WHERE t.id = d.trade_id AND d.mt5_ticket IS NOT NULL
      ) SELECT * FROM done
    `;
    if (!updated.length) return NextResponse.json({ error: "Ordre indisponible" }, { status: 409 });
    return NextResponse.json({ order: updated[0] });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Erreur" }, { status: 500 });
  }
}
