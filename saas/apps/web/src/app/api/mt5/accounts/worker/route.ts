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
  const mode = req.nextUrl.searchParams.get("mode");
  try {
    const sql = getSql();
    const accounts =
      mode === "connected"
        ? await sql`
            SELECT id,label,login,server,password_ciphertext,password_iv,password_tag
            FROM mt5_accounts WHERE is_active = true AND connection_status = 'connected'
            ORDER BY scan_enabled DESC, id ASC LIMIT 10
          `
        : await sql`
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

function finiteOrNull(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

export async function PATCH(req: NextRequest) {
  if (!authorizedWorker(req)) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  try {
    const body = await req.json();
    const id = Number(body.account_id);
    if (!Number.isSafeInteger(id) || id <= 0) {
      return NextResponse.json({ error: "Compte MT5 invalide." }, { status: 400 });
    }
    const accountMode = ["demo", "contest", "real"].includes(body.account_mode) ? body.account_mode : null;
    const currency = typeof body.currency === "string" && /^[A-Z]{3}$/.test(body.currency) ? body.currency : null;
    const balance = finiteOrNull(body.balance);
    const equity = finiteOrNull(body.equity);
    const marginFree = finiteOrNull(body.margin_free);
    const marginUsed = finiteOrNull(body.margin_used);
    const floatingProfit = finiteOrNull(body.floating_profit);
    const sql = getSql();

    if (body.sync_metrics === true) {
      const [account] = await sql`
        UPDATE mt5_accounts
        SET account_mode = COALESCE(${accountMode}, account_mode),
            currency = COALESCE(${currency}, currency),
            balance = COALESCE(${balance}, balance),
            equity = ${equity},
            margin_free = ${marginFree},
            margin_used = ${marginUsed},
            floating_profit = ${floatingProfit},
            last_checked_at = NOW(),
            updated_at = NOW()
        WHERE id = ${id} AND is_active = true AND connection_status = 'connected'
        RETURNING id, balance, equity, margin_free
      `;
      return account ? NextResponse.json({ account }) : NextResponse.json({ error: "Compte MT5 non connecté." }, { status: 404 });
    }

    const status = body.status;
    if (!["connected", "failed"].includes(status)) {
      return NextResponse.json({ error: "État de connexion invalide." }, { status: 400 });
    }
    const message = status === "connected"
      ? "Connexion vérifiée."
      : "Connexion refusée. Vérifie le login, le mot de passe et le serveur MT5.";
    const [account] = await sql`
      UPDATE mt5_accounts SET connection_status = ${status}, connection_message = ${message},
        account_mode = ${accountMode}, currency = ${currency}, balance = ${balance},
        equity = ${equity}, margin_free = ${marginFree}, margin_used = ${marginUsed}, floating_profit = ${floatingProfit},
        last_checked_at = NOW(), updated_at = NOW()
      WHERE id = ${id} AND connection_status = 'pending' RETURNING id,connection_status
    `;
    return account ? NextResponse.json({ account }) : NextResponse.json({ error: "Test MT5 expiré ou déjà traité." }, { status: 409 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Erreur de mise à jour MT5" }, { status: 500 });
  }
}
