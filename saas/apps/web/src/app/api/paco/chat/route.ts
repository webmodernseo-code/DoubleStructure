import { NextRequest, NextResponse } from "next/server";
import { getSql } from "@/lib/db";
import { PACO_BASE_STRATEGY_PROMPT } from "@/lib/paco";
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

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.OPENAI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "OPENAI_API_KEY n'est pas encore configurée sur le serveur (ajoute-la dans .env.local et dans Coolify).",
        },
        { status: 400 }
      );
    }

    const body = await req.json();
    const rawMessage = typeof body.message === "string" ? body.message.trim() : "";
    const imageDataUrl =
      typeof body.image_data_url === "string" && body.image_data_url.startsWith("data:image/")
        ? body.image_data_url
        : null;
    const contextLabel =
      typeof body.context_label === "string" && body.context_label.trim()
        ? body.context_label.trim().slice(0, 120)
        : null;

    if (!rawMessage && !imageDataUrl) {
      return NextResponse.json({ error: "Écris un message ou joins une capture de graphique." }, { status: 400 });
    }
    if (rawMessage.length > 8000) {
      return NextResponse.json({ error: "Message trop long (8 000 caractères maximum)." }, { status: 400 });
    }
    if (imageDataUrl && imageDataUrl.length > 8_000_000) {
      return NextResponse.json({ error: "Image trop lourde (max ~6 Mo)." }, { status: 400 });
    }

    const userContent = rawMessage || "Analyse cette capture de graphique selon ma stratégie Double Structure.";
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

    const [savedUserMsg] = await sql`
      INSERT INTO paco_messages (thread_id, role, content, image_data_url, context_label)
      VALUES (${threadId}, 'user', ${userContent}, ${imageDataUrl}, ${contextLabel})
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

    orderedHistory.forEach((msg, idx) => {
      const isRecentImage = Boolean(msg.image_data_url) && idx >= orderedHistory.length - 4;
      const prefix = msg.context_label ? `[Contexte: ${msg.context_label}]\n` : "";
      if (msg.role === "user" && isRecentImage && msg.image_data_url) {
        openAIMessages.push({
          role: "user",
          content: [
            { type: "text", text: `${prefix}${msg.content}` },
            { type: "image_url", image_url: { url: msg.image_data_url, detail: "high" } },
          ],
        });
      } else {
        openAIMessages.push({
          role: msg.role === "assistant" ? "assistant" : "user",
          content: `${prefix}${msg.content}`,
        });
      }
    });

    const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o";
    const openaiRes = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.55,
        max_tokens: 1800,
        stream: true,
        messages: openAIMessages,
      }),
    });

    if (!openaiRes.ok || !openaiRes.body) {
      const openaiJson = await openaiRes.json().catch(() => ({}));
      const apiErr = openaiJson?.error?.message || `Erreur OpenAI (HTTP ${openaiRes.status})`;
      return NextResponse.json({ error: apiErr }, { status: 502 });
    }

    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    const reader = openaiRes.body.getReader();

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
                const delta = parsed?.choices?.[0]?.delta?.content;
                if (typeof delta === "string" && delta.length > 0) {
                  fullText += delta;
                  sendEvent({ type: "delta", text: delta });
                }
              } catch {
                // Ignore partial JSON frames
              }
            }
          }

          const finalReply = fullText.trim() || "Je n'ai pas pu générer de réponse pour le moment.";

          const [savedAssistantMsg] = await sql`
            INSERT INTO paco_messages (thread_id, role, content)
            VALUES (${threadId}, 'assistant', ${finalReply})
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
