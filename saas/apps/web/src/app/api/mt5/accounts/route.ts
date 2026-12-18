import { NextRequest, NextResponse } from "next/server";
import { getSql } from "@/lib/db";
import { encryptMt5Password } from "@/lib/mt5-credentials";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try {
    const sql = getSql();
    const accounts = await sql`
      SELECT id,label,login,server,account_mode,currency,balance,equity,margin_free,margin_used,floating_profit,
             connection_status,connection_message,scan_enabled,last_checked_at,created_at
      FROM mt5_accounts WHERE is_active = true ORDER BY created_at ASC
    `;
    return NextResponse.json({ accounts }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Erreur de lecture des comptes MT5" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const label = typeof body.label === "string" ? body.label.trim() : "";
    const login = typeof body.login === "string" ? body.login.trim() : "";
    const server = typeof body.server === "string" ? body.server.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!label || label.length > 80 || !/^\d{4,16}$/.test(login) || !server || server.length > 120 || !password || password.length > 256) {
      return NextResponse.json({ error: "Renseigne un nom, un login numérique, le serveur MT5 et le mot de passe." }, { status: 400 });
    }
    const encrypted = encryptMt5Password(password);
    const sql = getSql();
    const [account] = await sql`
      INSERT INTO mt5_accounts (label,login,server,password_ciphertext,password_iv,password_tag)
      VALUES (${label},${login},${server},${encrypted.ciphertext},${encrypted.iv},${encrypted.tag})
      ON CONFLICT (login,server) DO UPDATE SET
        label = EXCLUDED.label,
        password_ciphertext = EXCLUDED.password_ciphertext,
        password_iv = EXCLUDED.password_iv,
        password_tag = EXCLUDED.password_tag,
        is_active = true,
        connection_status = 'not_tested',
        connection_message = NULL,
        last_checked_at = NULL,
        updated_at = NOW()
      RETURNING id,label,login,server,account_mode,currency,balance,equity,margin_free,margin_used,floating_profit,connection_status,connection_message,scan_enabled,last_checked_at,created_at
    `;
    return NextResponse.json({ account }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Erreur d'enregistrement du compte MT5" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const id = Number(body.account_id);
    if (!Number.isSafeInteger(id) || id <= 0) return NextResponse.json({ error: "Compte MT5 invalide." }, { status: 400 });
    const sql = getSql();
    const [target] = await sql`SELECT id FROM mt5_accounts WHERE id = ${id} AND is_active = true AND connection_status = 'connected'`;
    if (!target) return NextResponse.json({ error: "Teste d'abord la connexion de ce compte MT5." }, { status: 409 });
    await sql`UPDATE mt5_accounts SET scan_enabled = false, updated_at = NOW() WHERE scan_enabled = true`;
    await sql`UPDATE mt5_accounts SET scan_enabled = true, updated_at = NOW() WHERE id = ${id}`;
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Erreur de sélection du compte de scan" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const id = Number(req.nextUrl.searchParams.get("id"));
  if (!Number.isSafeInteger(id) || id <= 0) return NextResponse.json({ error: "Identifiant de compte invalide." }, { status: 400 });
  try {
    const sql = getSql();
    const [activeOrder] = await sql`
      SELECT id FROM mt5_order_queue WHERE mt5_account_id = ${id} AND status IN ('pending','processing') LIMIT 1
    `;
    if (activeOrder) return NextResponse.json({ error: "Ce compte est utilisé par un ordre en attente." }, { status: 409 });
    const [deleted] = await sql`
      UPDATE mt5_accounts SET is_active = false, scan_enabled = false,
        password_ciphertext = '', password_iv = '', password_tag = '',
        connection_status = 'failed', connection_message = 'Compte retiré du tableau.', updated_at = NOW()
      WHERE id = ${id} AND is_active = true RETURNING id
    `;
    return deleted ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Compte MT5 introuvable." }, { status: 404 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Erreur de suppression du compte MT5" }, { status: 500 });
  }
}
