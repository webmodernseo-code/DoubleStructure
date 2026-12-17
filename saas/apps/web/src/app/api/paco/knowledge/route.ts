import { NextRequest, NextResponse } from "next/server";
import { getSql } from "@/lib/db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try {
    const sql = getSql();
    const items = await sql`
      SELECT id, title, category, content, is_active, created_at, updated_at
      FROM paco_knowledge
      ORDER BY updated_at DESC, id DESC
    `;
    return NextResponse.json({ items }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erreur de lecture de la mémoire de Paco" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const category = typeof body.category === "string" ? body.category.trim() || "Règle personnelle" : "Règle personnelle";
    const content = typeof body.content === "string" ? body.content.trim() : "";

    if (!title || title.length > 140 || !content || content.length > 6000) {
      return NextResponse.json(
        { error: "Renseigne un titre (max 140 car.) et un contenu (max 6 000 car.)." },
        { status: 400 }
      );
    }

    const sql = getSql();
    const [item] = await sql`
      INSERT INTO paco_knowledge (title, category, content)
      VALUES (${title}, ${category}, ${content})
      RETURNING id, title, category, content, is_active, created_at, updated_at
    `;
    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erreur d'ajout dans la mémoire de Paco" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const id = Number(body.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
      return NextResponse.json({ error: "Note invalide." }, { status: 400 });
    }

    const sql = getSql();
    const existing = await sql`SELECT * FROM paco_knowledge WHERE id = ${id}`;
    if (existing.length === 0) {
      return NextResponse.json({ error: "Note introuvable." }, { status: 404 });
    }
    const cur = existing[0];
    const title = typeof body.title === "string" ? body.title.trim() || cur.title : cur.title;
    const category = typeof body.category === "string" ? body.category.trim() || cur.category : cur.category;
    const content = typeof body.content === "string" ? body.content.trim() || cur.content : cur.content;
    const isActive = body.is_active !== undefined ? Boolean(body.is_active) : cur.is_active;

    const [item] = await sql`
      UPDATE paco_knowledge
      SET title = ${title}, category = ${category}, content = ${content}, is_active = ${isActive}, updated_at = NOW()
      WHERE id = ${id}
      RETURNING id, title, category, content, is_active, created_at, updated_at
    `;
    return NextResponse.json({ item });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erreur de mise à jour de la note" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const id = Number(req.nextUrl.searchParams.get("id"));
  if (!Number.isSafeInteger(id) || id <= 0) {
    return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  }
  try {
    const sql = getSql();
    await sql`DELETE FROM paco_knowledge WHERE id = ${id}`;
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erreur de suppression" },
      { status: 500 }
    );
  }
}
