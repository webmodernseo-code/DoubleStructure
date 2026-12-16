import { NextRequest, NextResponse } from "next/server";
import { getSql } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const key = req.headers.get("x-scanner-key");
    if (process.env.SCANNER_API_KEY && key !== process.env.SCANNER_API_KEY) {
      return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    }
    const sql = getSql();
    const orders = await sql`
      SELECT * FROM mt5_order_queue
      WHERE status = 'pending'
      ORDER BY created_at ASC
      LIMIT 10
    `;
    return NextResponse.json({ orders });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Erreur" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const sql = getSql();

    const inserted = await sql`
      INSERT INTO mt5_order_queue (trade_id, pair, direction, lot_size, stop_loss, take_profit, status)
      VALUES (
        ${body.trade_id ? Number(body.trade_id) : null},
        ${body.pair},
        ${body.direction},
        ${Number(body.lot_size)},
        ${body.stop_loss ? Number(body.stop_loss) : null},
        ${body.take_profit ? Number(body.take_profit) : null},
        'pending'
      )
      RETURNING *
    `;
    return NextResponse.json({ order: inserted[0] });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Erreur d'envoi MT5" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const key = req.headers.get("x-scanner-key");
    if (process.env.SCANNER_API_KEY && key !== process.env.SCANNER_API_KEY) {
      return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    }
    const body = await req.json();
    const sql = getSql();

    const updated = await sql`
      UPDATE mt5_order_queue
      SET
        status = ${body.status},
        mt5_ticket = ${body.mt5_ticket ? Number(body.mt5_ticket) : null},
        error_message = ${body.error_message ?? null},
        executed_at = NOW()
      WHERE id = ${Number(body.id)}
      RETURNING *
    `;

    if (body.status === "executed" && updated[0]?.trade_id && body.mt5_ticket) {
      await sql`
        UPDATE trades SET mt5_ticket = ${Number(body.mt5_ticket)}, updated_at = NOW()
        WHERE id = ${Number(updated[0].trade_id)}
      `;
    }

    return NextResponse.json({ order: updated[0] });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Erreur" }, { status: 500 });
  }
}
