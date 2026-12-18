import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.OPENAI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        { error: "OPENAI_API_KEY non configurée sur le serveur." },
        { status: 400 }
      );
    }

    const incoming = await req.formData();
    const audio = incoming.get("audio");
    if (!(audio instanceof Blob) || audio.size === 0) {
      return NextResponse.json({ error: "Aucun audio reçu." }, { status: 400 });
    }
    if (audio.size > 15 * 1024 * 1024) {
      return NextResponse.json({ error: "Note vocale trop lourde (max 15 Mo)." }, { status: 400 });
    }

    const mime = audio.type || "audio/webm";
    const ext = mime.includes("mp4") || mime.includes("m4a")
      ? "m4a"
      : mime.includes("ogg")
      ? "ogg"
      : mime.includes("wav")
      ? "wav"
      : "webm";

    const formData = new FormData();
    formData.append("file", audio, `voice.${ext}`);
    formData.append("model", "whisper-1");
    formData.append("language", "fr");

    const openaiRes = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: formData,
    });

    const json = await openaiRes.json().catch(() => ({}));
    if (!openaiRes.ok) {
      return NextResponse.json(
        { error: json?.error?.message || `Erreur Whisper (HTTP ${openaiRes.status})` },
        { status: 502 }
      );
    }

    return NextResponse.json({ text: typeof json.text === "string" ? json.text.trim() : "" });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erreur de transcription vocale" },
      { status: 500 }
    );
  }
}
