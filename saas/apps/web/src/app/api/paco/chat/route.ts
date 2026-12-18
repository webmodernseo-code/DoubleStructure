import { NextRequest, NextResponse } from "next/server";
import { getSql } from "@/lib/db";
import { PACO_BASE_STRATEGY_PROMPT, parseMessageImages, serializeMessageImages } from "@/lib/paco";
import { computeRiskSummary, type AccountSettings, type TradeRow } from "@/lib/risk";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type OpenAIContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string; detail: "high" | "low" | "auto" } };

type OpenAIMessage = {
  role: "system" | "user" | "assistant";
  content: string | OpenAIContentPart[];
};

function parseDataUrl(dataUrl: string): { mimeType: string; data: string } | null {
  const m = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!m) return null;
  return { mimeType: m[1], data: m[2] };
}

async function generateGeminiImage(geminiKey: string, prompt: string): Promise<string | null> {
  const models = ["gemini-3.1-flash-image", "gemini-nano-banana-3", "gemini-3-pro-image"];
  for (const m of models) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: { responseModalities: ["IMAGE", "TEXT"] },
          }),
        }
      );
      if (!res.ok) continue;
      const json = await res.json();
      const parts = json?.candidates?.[0]?.content?.parts || [];
      for (const p of parts) {
        const inline = p?.inlineData || p?.inline_data;
        if (inline?.data && inline?.mimeType) {
          return `data:${inline.mimeType};base64,${inline.data}`;
        }
      }
    } catch {
      // Try next model
    }
  }
  return null;
}

async function generatePacoImage(
  openaiKey: string | undefined,
  geminiKey: string | undefined,
  prompt: string
): Promise<string | null> {
  // 1) Try Google Gemini Image (Nano Banana quality) first if GEMINI_API_KEY is configured
  if (geminiKey) {
    const gemImg = await generateGeminiImage(geminiKey, prompt);
    if (gemImg) return gemImg;
  }
  if (!openaiKey) return null;
  // 2) Fallback to OpenAI Images API (gpt-image-2.6-flare -> gpt-image-2.6-sunburst -> gpt-image-2)
  const attempts: Array<{ body: Record<string, unknown> }> = [
    {
      body: {
        model: "gpt-image-2.6-flare",
        prompt,
        size: "1536x1024",
        quality: "medium",
      },
    },
    {
      body: {
        model: "gpt-image-2.6-sunburst",
        prompt,
        size: "1536x1024",
        quality: "medium",
      },
    },
    {
      body: {
        model: "gpt-image-2",
        prompt,
        size: "1536x1024",
        quality: "medium",
      },
    },
  ];

  for (const attempt of attempts) {
    try {
      const res = await fetch("https://api.openai.com/v1/images/generations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify(attempt.body),
      });
      if (!res.ok) continue;
      const json = await res.json();
      const b64 = json?.data?.[0]?.b64_json;
      if (typeof b64 === "string" && b64.length > 100) {
        return `data:image/png;base64,${b64}`;
      }
      const url = json?.data?.[0]?.url;
      if (typeof url === "string" && url.startsWith("https://")) {
        const imgRes = await fetch(url);
        if (imgRes.ok) {
          const buf = Buffer.from(await imgRes.arrayBuffer());
          return `data:image/png;base64,${buf.toString("base64")}`;
        }
      }
    } catch {
      // Try next fallback model
    }
  }
  return null;
}

export async function POST(req: NextRequest) {
  try {
    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    const apiKey = process.env.OPENAI_API_KEY?.trim();
    if (!geminiKey && !apiKey) {
      return NextResponse.json(
        {
          error:
            "Aucune clé IA configurée (ajoute GEMINI_API_KEY ou OPENAI_API_KEY dans .env.local et Coolify).",
        },
        { status: 400 }
      );
    }

    const body = await req.json();
    const rawMessage = typeof body.message === "string" ? body.message.trim() : "";
    const rawImages: string[] = Array.isArray(body.image_data_urls)
      ? body.image_data_urls
          .filter((u: unknown): u is string => typeof u === "string" && u.startsWith("data:image/"))
          .slice(0, 5)
      : typeof body.image_data_url === "string" && body.image_data_url.startsWith("data:image/")
      ? [body.image_data_url]
      : [];
    const serializedImages = serializeMessageImages(rawImages);
    const contextLabel =
      typeof body.context_label === "string" && body.context_label.trim()
        ? body.context_label.trim().slice(0, 120)
        : null;

    if (!rawMessage && rawImages.length === 0) {
      return NextResponse.json({ error: "Écris un message ou joins jusqu'à 5 captures de graphique." }, { status: 400 });
    }
    if (rawMessage.length > 8000) {
      return NextResponse.json({ error: "Message trop long (8 000 caractères maximum)." }, { status: 400 });
    }
    const totalImgLen = rawImages.reduce((acc, img) => acc + img.length, 0);
    if (totalImgLen > 16_000_000) {
      return NextResponse.json({ error: "Ensemble d'images trop lourd (max ~12 Mo au total pour 5 images)." }, { status: 400 });
    }

    const userContent =
      rawMessage ||
      (rawImages.length > 1
        ? `Analyse ces ${rawImages.length} captures de graphique selon ma stratégie Double Structure.`
        : "Analyse cette capture de graphique selon ma stratégie Double Structure.");
    const sql = getSql();

    let threadId = Number(body.thread_id || 0);
    let thread;
    if (Number.isSafeInteger(threadId) && threadId > 0) {
      const found = await sql`SELECT id, title, created_at, updated_at FROM paco_threads WHERE id = ${threadId}`;
      thread = found[0];
    }
    if (!thread) {
      const autoTitle = (contextLabel || userContent).replace(/\s+/g, " ").slice(0, 60);
      const [created] = await sql`
        INSERT INTO paco_threads (title)
        VALUES (${autoTitle || "Discussion Paco"})
        RETURNING id, title, created_at, updated_at
      `;
      thread = created;
      threadId = Number(created.id);
    }

    const editMessageId = Number(body.edit_message_id || 0);
    if (Number.isSafeInteger(editMessageId) && editMessageId > 0 && threadId > 0) {
      await sql`
        DELETE FROM paco_messages
        WHERE thread_id = ${threadId} AND id >= ${editMessageId}
      `;
    }

    const [savedUserMsg] = await sql`
      INSERT INTO paco_messages (thread_id, role, content, image_data_url, context_label)
      VALUES (${threadId}, 'user', ${userContent}, ${serializedImages}, ${contextLabel})
      RETURNING id, thread_id, role, content, image_data_url, context_label, created_at
    `;

    // Gather strategy knowledge, live account/pipeline context, and recent thread history
    const [knowledgeRows, settingsRows, opportunities, trades, historyRows] = await Promise.all([
      sql`SELECT title, category, content FROM paco_knowledge WHERE is_active = true ORDER BY updated_at DESC LIMIT 40`,
      sql`SELECT * FROM account_settings WHERE id = 1`,
      sql`SELECT pair, timeframe, direction, phase, foundation, estimated_rr, entry_price, stop_loss, take_profit FROM opportunities WHERE phase IN ('Surveillance','Construction','En cours') ORDER BY estimated_rr DESC LIMIT 6`,
      sql`SELECT pair, timeframe, direction, status, result_r, result_pct, opened_at FROM trades ORDER BY opened_at DESC LIMIT 8`,
      sql`SELECT id, role, content, image_data_url, context_label FROM paco_messages WHERE thread_id = ${threadId} ORDER BY created_at DESC, id DESC LIMIT 16`,
    ]);

    const settings = settingsRows[0] as AccountSettings | undefined;
    const liveContextLines: string[] = [];
    if (settings) {
      const risk = computeRiskSummary(settings, trades as TradeRow[]);
      liveContextLines.push(
        `## Contexte live du compte (${settings.account_name})`,
        `- Capital initial : ${risk.initialCapital} € · Palier actif : ${risk.currentRiskPct} % (${risk.currentRiskAmount} € / trade)`,
        `- Quota semaine : ${risk.weeklyTakenCount} / ${risk.weeklyQuota} · Nouveaux trades autorisés : ${risk.canTakeNewTrade ? "Oui" : `Non (${risk.blockReason ?? "Plafond atteint"})`}`
      );
    }
    if (opportunities.length > 0) {
      liveContextLines.push("## Opportunités actives dans le Pipeline");
      for (const o of opportunities) {
        liveContextLines.push(
          `- ${o.pair} (${o.timeframe}) ${o.direction} · Phase: ${o.phase} · Fondation: ${o.foundation} · R:R ${Number(o.estimated_rr).toFixed(2)} · Entrée ${o.entry_price ?? "?"} / SL ${o.stop_loss ?? "?"} / TP ${o.take_profit ?? "?"}`
        );
      }
    }
    if (trades.length > 0) {
      liveContextLines.push("## Derniers trades du Journal");
      for (const t of trades.slice(0, 5)) {
        liveContextLines.push(
          `- ${t.pair} (${t.timeframe}) ${t.direction} · Statut: ${t.status}${t.result_r != null ? ` · ${t.result_r} R` : ""}`
        );
      }
    }

    const customKnowledgeBlock =
      knowledgeRows.length > 0
        ? [
            "## Règles & Notes additionnelles ajoutées par Jean-Prosper (prioritaires)",
            ...knowledgeRows.map((k) => `### [${k.category}] ${k.title}\n${k.content}`),
          ].join("\n\n")
        : "";

    const systemPrompt = [
      PACO_BASE_STRATEGY_PROMPT,
      customKnowledgeBlock,
      liveContextLines.join("\n"),
    ]
      .filter(Boolean)
      .join("\n\n---\n\n");

    const orderedHistory = [...historyRows].reverse();
    const openAIMessages: OpenAIMessage[] = [{ role: "system", content: systemPrompt }];

    // Find the most recent user image in the thread so follow-up requests ("génère le tracé", etc.) still see the chart!
    let latestThreadImages: string[] = [];
    for (let i = orderedHistory.length - 1; i >= 0; i--) {
      const m = orderedHistory[i];
      if (m.role === "user") {
        const imgs = parseMessageImages(m.image_data_url as string | null);
        if (imgs.length > 0) {
          latestThreadImages = imgs;
          break;
        }
      }
    }

    orderedHistory.forEach((msg, idx) => {
      const msgImages = parseMessageImages(msg.image_data_url as string | null);
      const isCurrentTurn = idx === orderedHistory.length - 1;
      const isRecentImage = msgImages.length > 0 && idx >= orderedHistory.length - 6;
      const prefix = msg.context_label ? `[Contexte: ${msg.context_label}]\n` : "";

      // If current user message asks for traces/analysis without re-attaching the chart, re-inject the thread's chart!
      const wantsChartTrace =
        isCurrentTurn &&
        msg.role === "user" &&
        msgImages.length === 0 &&
        latestThreadImages.length > 0 &&
        /\b(trac[eé]|image|graph|sch[eé]ma|annot|niveau|sl|tp|entr[eé]e|structure|zone|analys)/i.test(String(msg.content));

      const effectiveImages = msgImages.length > 0 ? msgImages : wantsChartTrace ? latestThreadImages : [];

      if (msg.role === "user" && (isRecentImage || wantsChartTrace) && effectiveImages.length > 0) {
        const annotationReminder = isCurrentTurn
          ? `\n\n[Rappel interne : n'utilise PAS <paco_generate_image>. Commence OBLIGATOIREMENT ta réponse EN TOUT PREMIER par le bloc <paco_annotations>{"imageIndex":0,"title":"...","priceTop":...,"priceBottom":...,"verdictTitle":"...","verdictNote":"...","items":[...],"opportunity":{...}}</paco_annotations> en JSON pur sans backticks, suivi seulement ensuite d'un commentaire court et direct (4-6 lignes max).]`
          : "";
        const parts: OpenAIContentPart[] = [
          {
            type: "text",
            text:
              effectiveImages.length > 1
                ? `${prefix}${msg.content}\n(${effectiveImages.length} captures jointes, numérotées imageIndex 0 à ${effectiveImages.length - 1})${annotationReminder}`
                : `${prefix}${msg.content}${annotationReminder}`,
          },
          ...effectiveImages.map(
            (url): OpenAIContentPart => ({
              type: "image_url",
              image_url: { url, detail: "high" },
            })
          ),
        ];
        openAIMessages.push({
          role: "user",
          content: parts,
        });
      } else {
        openAIMessages.push({
          role: msg.role === "assistant" ? "assistant" : "user",
          content: `${prefix}${msg.content}`,
        });
      }
    });

    // Hybrid routing:
    // - Pure text strategy chat -> OpenAI gpt-5.4
    // - Chart vision / traces / image generation -> Google Gemini (2.5 Pro -> 2.5 Flash) when GEMINI_API_KEY is set, fallback to OpenAI
    const currentWantsVisual =
      rawImages.length > 0 ||
      latestThreadImages.length > 0 &&
        /\b(trac[eé]|image|graph|sch[eé]ma|annot|niveau|sl|tp|entr[eé]e|structure|zone|analys)/i.test(userContent) ||
      /\b(g[eé]n[eè]re.*(image|sch[eé]ma|trac[eé])|dessin(e|er)?|montre.*en image)/i.test(userContent);

    let provider: "gemini" | "openai" = "openai";
    let upstreamRes: Response | null = null;

    if (geminiKey && currentWantsVisual) {
      const geminiContents = openAIMessages
        .filter((m) => m.role !== "system")
        .map((m) => {
          const role = m.role === "assistant" ? "model" : "user";
          if (typeof m.content === "string") {
            return { role, parts: [{ text: m.content }] };
          }
          const parts: Array<Record<string, unknown>> = [];
          for (const part of m.content) {
            if (part.type === "text") {
              parts.push({ text: part.text });
            } else if (part.type === "image_url") {
              const parsed = parseDataUrl(part.image_url.url);
              if (parsed) {
                parts.push({ inline_data: { mime_type: parsed.mimeType, data: parsed.data } });
              }
            }
          }
          return { role, parts };
        });

      const preferredModel = process.env.GEMINI_MODEL?.trim() || "gemini-3.8-flash";
      const geminiCandidates = Array.from(new Set([preferredModel, "gemini-3.7-flash", "gemini-3.5-flash"]));

      for (const gm of geminiCandidates) {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(gm)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(geminiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemPrompt }] },
              contents: geminiContents,
              generationConfig: {
                temperature: 0.45,
                maxOutputTokens: 3200,
              },
            }),
          }
        );
        if (res.ok && res.body) {
          provider = "gemini";
          upstreamRes = res;
          break;
        }
      }
    }

    if (!upstreamRes && apiKey) {
      const model = process.env.OPENAI_MODEL?.trim() || "gpt-5.4";
      const isNextGenModel = /^(gpt-5|o[1-9])/i.test(model);
      const requestPayload: Record<string, unknown> = {
        model,
        stream: true,
        messages: openAIMessages,
      };
      if (isNextGenModel) {
        requestPayload.max_completion_tokens = 2800;
      } else {
        requestPayload.temperature = 0.55;
        requestPayload.max_tokens = 2400;
      }

      const openaiRes = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(requestPayload),
      });
      if (!openaiRes.ok || !openaiRes.body) {
        const openaiJson = await openaiRes.json().catch(() => ({}));
        const apiErr = openaiJson?.error?.message || `Erreur OpenAI (HTTP ${openaiRes.status})`;
        return NextResponse.json({ error: apiErr }, { status: 502 });
      }
      provider = "openai";
      upstreamRes = openaiRes;
    }

    if (!upstreamRes || !upstreamRes.body) {
      return NextResponse.json({ error: "Aucun fournisseur IA n'a répondu (vérifie GEMINI_API_KEY / OPENAI_API_KEY)." }, { status: 502 });
    }

    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    const reader = upstreamRes.body.getReader();

    const stream = new ReadableStream({
      async start(controller) {
        const sendEvent = (payload: Record<string, unknown>) => {
          controller.enqueue(encoder.encode(`${JSON.stringify(payload)}\n`));
        };

        sendEvent({ type: "meta", thread, userMessage: savedUserMsg });

        let fullText = "";
        let buffer = "";

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() ?? "";

            for (const rawLine of lines) {
              const line = rawLine.trim();
              if (!line.startsWith("data:")) continue;
              const dataStr = line.slice(5).trim();
              if (!dataStr || dataStr === "[DONE]") continue;
              try {
                const parsed = JSON.parse(dataStr);
                const delta =
                  provider === "gemini"
                    ? (parsed?.candidates?.[0]?.content?.parts || [])
                        .map((p: { text?: string }) => p?.text || "")
                        .join("")
                    : parsed?.choices?.[0]?.delta?.content;
                if (typeof delta === "string" && delta.length > 0) {
                  fullText += delta;
                  sendEvent({ type: "delta", text: delta });
                }
              } catch {
                // Ignore partial JSON frames
              }
            }
          }

          let finalReply = fullText.trim() || "Je n'ai pas pu générer de réponse pour le moment.";
          let generatedImageDataUrl: string | null = null;

          // If Paco requested an image generation from scratch, run Gemini Image -> OpenAI Images fallback
          const genMatch = finalReply.match(/<paco_generate_image>([\s\S]*?)<\/paco_generate_image>/);
          if (genMatch && genMatch[1]?.trim()) {
            const imagePrompt = genMatch[1].trim();
            finalReply = finalReply.replace(genMatch[0], "").trim();
            sendEvent({ type: "status", text: "Génération du schéma visuel en cours…" });
            generatedImageDataUrl = await generatePacoImage(apiKey, geminiKey, imagePrompt);
            if (!generatedImageDataUrl) {
              finalReply = `${finalReply}\n\n*(La génération d'image OpenAI n'a pas abouti pour le moment — vérifie le solde / les droits Images API de ta clé OpenAI.)*`;
            }
          }

          const [savedAssistantMsg] = await sql`
            INSERT INTO paco_messages (thread_id, role, content, image_data_url)
            VALUES (${threadId}, 'assistant', ${finalReply}, ${generatedImageDataUrl})
            RETURNING id, thread_id, role, content, image_data_url, context_label, created_at
          `;

          const [updatedThread] = await sql`
            UPDATE paco_threads
            SET updated_at = NOW()
            WHERE id = ${threadId}
            RETURNING id, title, created_at, updated_at
          `;

          sendEvent({
            type: "done",
            thread: updatedThread,
            assistantMessage: savedAssistantMsg,
          });
        } catch (err) {
          sendEvent({
            type: "error",
            error: err instanceof Error ? err.message : "Erreur pendant la réponse de Paco",
          });
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erreur Paco" },
      { status: 500 }
    );
  }
}
