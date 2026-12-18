import { NextRequest, NextResponse } from "next/server";
import { getSql } from "@/lib/db";
import { hashDashboardPassword, verifyDashboardPassword } from "@/lib/password";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const currentPassword = typeof body?.currentPassword === "string" ? body.currentPassword : "";
    const newPassword = typeof body?.newPassword === "string" ? body.newPassword : "";
    const confirmPassword = typeof body?.confirmPassword === "string" ? body.confirmPassword : "";

    if (!currentPassword || !newPassword || !confirmPassword) {
      return NextResponse.json({ error: "Remplis tous les champs de mot de passe." }, { status: 400 });
    }
    if (newPassword.length < 8) {
      return NextResponse.json(
        { error: "Le nouveau mot de passe doit contenir au moins 8 caractères." },
        { status: 400 }
      );
    }
    if (newPassword.length > 128) {
      return NextResponse.json({ error: "Le mot de passe est trop long (128 caractères max)." }, { status: 400 });
    }
    if (newPassword !== confirmPassword) {
      return NextResponse.json({ error: "La confirmation ne correspond pas au nouveau mot de passe." }, { status: 400 });
    }

    const sql = getSql();
    const [row] = await sql`SELECT dashboard_password_hash FROM account_settings WHERE id = 1`;
    const storedHash = typeof row?.dashboard_password_hash === "string" ? row.dashboard_password_hash : null;

    const valid = verifyDashboardPassword(currentPassword, storedHash, process.env.DASHBOARD_PASSWORD);
    if (!valid) {
      return NextResponse.json({ error: "Le mot de passe actuel est incorrect." }, { status: 401 });
    }

    const nextHash = hashDashboardPassword(newPassword);
    await sql`
      UPDATE account_settings
      SET dashboard_password_hash = ${nextHash},
          password_updated_at = NOW(),
          updated_at = NOW()
      WHERE id = 1
    `;

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Impossible de modifier le mot de passe." },
      { status: 500 }
    );
  }
}
