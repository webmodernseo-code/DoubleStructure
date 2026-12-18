import { NextRequest, NextResponse } from "next/server";

const COOKIE = "ds_session";
const encoder = new TextEncoder();

function decodeBase64Url(value: string) {
  const raw = atob(value.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (char) => char.charCodeAt(0));
}

async function validSession(value: string | undefined, secret: string) {
  if (!value) return false;
  const [expires, signature, extra] = value.split(".");
  if (!expires || !signature || extra || !/^\d+$/.test(expires) ||
      Number(expires) < Math.floor(Date.now() / 1000)) return false;
  try {
    const key = await crypto.subtle.importKey("raw", encoder.encode(secret),
      { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    return crypto.subtle.verify("HMAC", key, decodeBase64Url(signature), encoder.encode(expires));
  } catch {
    return false;
  }
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname === "/login" || pathname === "/api/auth/login" ||
      pathname.startsWith("/_next/") || pathname === "/favicon.ico") {
    return NextResponse.next();
  }

  const scanner = process.env.SCANNER_API_KEY;
  if (scanner && req.headers.get("x-scanner-key") === scanner &&
      ((pathname === "/api/opportunities" && req.method === "POST") ||
       (pathname === "/api/scanner/config" && req.method === "GET") ||
       (pathname === "/api/scanner/heartbeat" && req.method === "POST") ||
       (pathname === "/api/mt5/accounts/worker" && ["GET", "PATCH"].includes(req.method)) ||
       (pathname === "/api/mt5/accounts/credentials" && req.method === "GET") ||
       pathname === "/api/alerts/send" ||
       (pathname === "/api/alerts" && ["GET", "PATCH"].includes(req.method)) ||
       (pathname === "/api/mt5/orders" && ["GET", "PATCH"].includes(req.method)))) {
    return NextResponse.next();
  }

  const secret = process.env.DASHBOARD_SESSION_SECRET;
  const valid = secret && await validSession(req.cookies.get(COOKIE)?.value, secret);
  if (valid) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Connexion requise" }, { status: 401 });
  }
  const login = req.nextUrl.clone();
  login.pathname = "/login";
  login.search = "";
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
