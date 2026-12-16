import { NextRequest, NextResponse } from "next/server";
import { getSql } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const key = process.env.SCANNER_API_KEY;
  if (!key || req.headers.get("x-scanner-key") !== key) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }
  const body = await req.json().catch(() => null);
  const pairsScanned = Number(body?.pairs_scanned);
  const candidateCount = Number(body?.candidate_count);
  if (!Number.isSafeInteger(pairsScanned) || pairsScanned < 0 || pairsScanned > 28 ||
      !Number.isSafeInteger(candidateCount) || candidateCount < 0 || candidateCount > 112) {
    return NextResponse.json({ error: "Résumé de scan invalide" }, { status: 400 });
  }
  try {
    const sql = getSql();
    const [settings] = await sql`UPDATE account_settings SET last_scan_at = NOW(), updated_at = NOW() WHERE id = 1 RETURNING last_scan_at`;
    if (!settings) return NextResponse.json({ error: "Compte non configuré" }, { status: 503 });
    return NextResponse.json({ ok: true, last_scan_at: settings.last_scan_at });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Erreur" }, { status: 500 });
  }
}
