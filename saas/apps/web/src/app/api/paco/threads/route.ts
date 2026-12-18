import { NextRequest, NextResponse } from "next/server";
import { getSql } from "@/lib/db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    const sql = getSql();
    const threadIdParam = req.nextUrl.searchParams.get("thread_id");

    const threads = await sql`
      SELECT id, title, created_at, updated_at
      FROM paco_threads
      ORDER BY updated_at DESC, id DESC
      LIMIT 40
    `;

    let messages: unknown[] = [];
    if (threadIdParam && /^\d+$/.test(threadIdParam)) {
      messages = await sql`
        SELECT id, thread_id, role, content, image_data_url, context_label, created_at
        FROM paco_messages
        WHERE thread_id = ${Number(threadIdParam)}
        ORDER BY created_at ASC, id ASC
      `;
    }

    const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim());
    const hasOpenai = Boolean(process.env.OPENAI_API_KEY?.trim());
    const activeModelLabel =
      hasGemini && hasOpenai
        ? `${process.env.OPENAI_MODEL?.trim() || "gpt-5.4"} + Gemini 3.8 Vision`
        : hasGemini
        ? `Gemini · ${process.env.GEMINI_MODEL?.trim() || "gemini-3.8-flash"}`
        : `OpenAI · ${process.env.OPENAI_MODEL?.trim() || "gpt-5.4"}`;

    return NextResponse.json(
      {
        threads,
        messages,
        openaiConfigured: hasGemini || hasOpenai,
        model: activeModelLabel,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erreur de lecture des discussions Paco" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const title =
      typeof body.title === "string" && body.title.trim()
        ? body.title.trim().slice(0, 100)
        : "Nouvelle discussion";

    const sql = getSql();
    const [thread] = await sql`
      INSERT INTO paco_threads (title)
      VALUES (${title})
      RETURNING id, title, created_at, updated_at
    `;
    return NextResponse.json({ thread }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erreur de création de discussion" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const id = Number(req.nextUrl.searchParams.get("id"));
  if (!Number.isSafeInteger(id) || id <= 0) {
    return NextResponse.json({ error: "Discussion invalide." }, { status: 400 });
  }
  try {
    const sql = getSql();
    await sql`DELETE FROM paco_threads WHERE id = ${id}`;
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erreur de suppression" },
      { status: 500 }
    );
  }
}
