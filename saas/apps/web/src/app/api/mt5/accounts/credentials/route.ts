import { NextRequest, NextResponse } from "next/server";
import { getSql } from "@/lib/db";
import { decryptMt5Password } from "@/lib/mt5-credentials";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function authorizedWorker(req: NextRequest) {
  const key = process.env.SCANNER_API_KEY;
  return Boolean(key && req.headers.get("x-scanner-key") === key);
}

export async function GET(req: NextRequest) {
  if (!authorizedWorker(req)) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  const id = Number(req.nextUrl.searchParams.get("id"));
  if (!Number.isSafeInteger(id) || id <= 0) return NextResponse.json({ error: "Compte invalide." }, { status: 400 });
  try {
    const sql = getSql();
    const [account] = await sql`
      SELECT id,label,login,server,account_mode,currency,balance,connection_status,
             password_ciphertext,password_iv,password_tag
      FROM mt5_accounts WHERE id = ${id} AND is_active = true AND connection_status = 'connected'
    `;
    if (!account) return NextResponse.json({ error: "Compte absent ou non vérifié." }, { status: 404 });
    const password = decryptMt5Password(account as { password_ciphertext: string; password_iv: string; password_tag: string });
    const { password_ciphertext: _ciphertext, password_iv: _iv, password_tag: _tag, ...safeAccount } = account;
    return NextResponse.json({ account: { ...safeAccount, password } }, { headers: { "Cache-Control": "no-store, private" } });
  } catch {
    return NextResponse.json({ error: "Impossible de lire les identifiants chiffrés." }, { status: 500 });
  }
}
