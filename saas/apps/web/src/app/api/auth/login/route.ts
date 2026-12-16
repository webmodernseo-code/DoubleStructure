import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
const COOKIE = "ds_session";
const encoder = new TextEncoder();

export async function POST(req: NextRequest) {
  const password = process.env.DASHBOARD_PASSWORD;
  const secret = process.env.DASHBOARD_SESSION_SECRET;
  if (!password || !secret) return NextResponse.json({ error: "Connexion non configurée" }, { status: 503 });
  const body = await req.json().catch(() => null);
  const submitted = typeof body?.password === "string" ? body.password : "";
  const expectedBytes = encoder.encode(password);
  const actualBytes = encoder.encode(submitted);
  const match = expectedBytes.length === actualBytes.length &&
    timingSafeEqual(expectedBytes, actualBytes);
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
