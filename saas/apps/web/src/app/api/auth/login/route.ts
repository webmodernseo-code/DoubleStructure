import { createHmac } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSql } from "@/lib/db";
import { verifyDashboardPassword } from "@/lib/password";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const COOKIE = "ds_session";

export async function POST(req: NextRequest) {
  const envPassword = process.env.DASHBOARD_PASSWORD;
  const secret = process.env.DASHBOARD_SESSION_SECRET;
  if (!secret) return NextResponse.json({ error: "Connexion non configurée" }, { status: 503 });

  const body = await req.json().catch(() => null);
  const submitted = typeof body?.password === "string" ? body.password : "";

  let storedHash: string | null = null;
  try {
    const sql = getSql();
    const [row] = await sql`SELECT dashboard_password_hash FROM account_settings WHERE id = 1`;
    if (typeof row?.dashboard_password_hash === "string") {
      storedHash = row.dashboard_password_hash;
    }
  } catch {
    // Fallback to env DASHBOARD_PASSWORD if DB column lookup fails
  }

  if (!storedHash && !envPassword) {
    return NextResponse.json({ error: "Connexion non configurée" }, { status: 503 });
  }

  const match = verifyDashboardPassword(submitted, storedHash, envPassword);
  if (!match) return NextResponse.json({ error: "Mot de passe incorrect" }, { status: 401 });

  const expires = String(Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7);
  const signature = createHmac("sha256", secret).update(expires).digest("base64url");
  const response = NextResponse.json({ ok: true });
  response.cookies.set(COOKIE, `${expires}.${signature}`, {
    httpOnly: true, secure: process.env.NODE_ENV === "production",
    sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 7,
  });
  return response;
}
