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
  try {
    const sql = getSql();
    const accounts = await sql`
      SELECT id,label,login,server,password_ciphertext,password_iv,password_tag
      FROM mt5_accounts WHERE is_active = true AND connection_status = 'pending'
      ORDER BY updated_at ASC LIMIT 1
    `;
    const result = accounts.map((account) => {
      const password = decryptMt5Password(account as { password_ciphertext: string; password_iv: string; password_tag: string });
      const { password_ciphertext: _ciphertext, password_iv: _iv, password_tag: _tag, ...safeAccount } = account;
      return { ...safeAccount, password };
    });
    return NextResponse.json({ accounts: result }, { headers: { "Cache-Control": "no-store, private" } });
  } catch {
    return NextResponse.json({ error: "Impossible de lire les identifiants chiffrés." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  if (!authorizedWorker(req)) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  try {
    const body = await req.json();
    const id = Number(body.account_id);
    const status = body.status;
    if (!Number.isSafeInteger(id) || id <= 0 || !["connected", "failed"].includes(status)) {
      return NextResponse.json({ error: "État de connexion invalide." }, { status: 400 });
    }
    const accountMode = ["demo", "contest", "real"].includes(body.account_mode) ? body.account_mode : null;
    const currency = typeof body.currency === "string" && /^[A-Z]{3}$/.test(body.currency) ? body.currency : null;
    const balance = Number.isFinite(Number(body.balance)) && Number(body.balance) >= 0 ? Number(body.balance) : null;
    const message = status === "connected"
      ? "Connexion vérifiée."
      : "Connexion refusée. Vérifie le login, le mot de passe et le serveur MT5.";
    const sql = getSql();
    const [account] = await sql`
      UPDATE mt5_accounts SET connection_status = ${status}, connection_message = ${message},
        account_mode = ${accountMode}, currency = ${currency}, balance = ${balance},
        last_checked_at = NOW(), updated_at = NOW()
      WHERE id = ${id} AND connection_status = 'pending' RETURNING id,connection_status
    `;
    return account ? NextResponse.json({ account }) : NextResponse.json({ error: "Test MT5 expiré ou déjà traité." }, { status: 409 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Erreur de mise à jour MT5" }, { status: 500 });
  }
}
