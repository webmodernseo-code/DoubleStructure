import { NextRequest, NextResponse } from "next/server";
import { getSql } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const id = Number(body.account_id);
    if (!Number.isSafeInteger(id) || id <= 0) return NextResponse.json({ error: "Compte MT5 invalide." }, { status: 400 });
    const sql = getSql();
    const [account] = await sql`
      UPDATE mt5_accounts SET connection_status = 'pending', connection_message = NULL, updated_at = NOW()
      WHERE id = ${id} AND is_active = true RETURNING id
    `;
    return account ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Compte MT5 introuvable." }, { status: 404 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Erreur de test MT5" }, { status: 500 });
  }
}
