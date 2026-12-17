"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  BookMarked,
  Check,
  ImagePlus,
  MessageSquare,
  Plus,
  Send,
  Trash2,
  X,
} from "lucide-react";
import type { PacoKnowledgeRow, PacoMessageRow, PacoThreadRow } from "@/lib/paco";
import { PacoNavIcon } from "./PremiumIcons";

function renderInlineFormatting(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      parts.push(
        <strong key={key++} className="font-semibold text-inherit">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      parts.push(
        <code
          key={key++}
          className="rounded px-1.5 py-0.5 text-[12.5px] font-mono bg-black/25 border border-white/10"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      parts.push(
        <em key={key++} className="italic opacity-95">
          {token.slice(1, -1)}
        </em>
      );
    }
    lastIndex = match.index + token.length;
  }
  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function FormattedMessage({ content }: { content: string }) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let listItems: string[] = [];
  let key = 0;

  const flushList = () => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul key={key++} className="space-y-1.5 pl-4 list-disc marker:text-[var(--brand-primary)]">
        {listItems.map((item, idx) => (
          <li key={idx} className="leading-[1.6]">
            {renderInlineFormatting(item)}
          </li>
        ))}
      </ul>
    );
    listItems = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushList();
      continue;
    }
    const headingMatch = line.match(/^#{1,4}\s+(.+)$/);
    if (headingMatch) {
      flushList();
      blocks.push(
        <p key={key++} className="pt-1.5 text-[14px] font-semibold tracking-[-0.01em]">
          {renderInlineFormatting(headingMatch[1])}
        </p>
      );
      continue;
    }
    const bulletMatch = line.match(/^[-•*]\s+(.+)$/) || line.match(/^\d+\.\s+(.+)$/);
    if (bulletMatch) {
      listItems.push(bulletMatch[1]);
      continue;
    }
    flushList();
    blocks.push(
      <p key={key++} className="leading-[1.65]">
        {renderInlineFormatting(line)}
      </p>
    );
  }
  flushList();

  return <div className="space-y-2.5 text-[14px]">{blocks}</div>;
}

export interface PacoDraftPayload {
  message: string;
  imageDataUrl?: string | null;
  contextLabel?: string | null;
}

interface PacoViewProps {
  draft?: PacoDraftPayload | null;
  onDraftConsumed?: () => void;
  onNotify?: (type: "ok" | "err", text: string) => void;
}

const KNOWLEDGE_CATEGORIES = [
  "Règle personnelle",
  "Stratégie",
  "Trade Management",
  "Psychologie",
  "Exemple",
] as const;

const STARTER_PROMPTS = [
  "Analyse mes opportunités actives dans le Pipeline selon Double Structure.",
  "Rappelle-moi les critères exacts pour valider une fondation Two in One.",
  "Comment gérer mon SL si une annonce économique majeure arrive sur un trade ouvert ?",
];

function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Lecture de l'image impossible."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Format d'image invalide."));
      img.onload = () => {
        const maxDim = 1600;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.86));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function PacoView({ draft, onDraftConsumed, onNotify }: PacoViewProps) {
  const [subTab, setSubTab] = useState<"chat" | "memory">("chat");
  const [threads, setThreads] = useState<PacoThreadRow[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<number | null>(null);
  const [messages, setMessages] = useState<PacoMessageRow[]>([]);
  const [knowledge, setKnowledge] = useState<PacoKnowledgeRow[]>([]);
  const [openaiConfigured, setOpenaiConfigured] = useState<boolean>(true);
  const [modelName, setModelName] = useState<string>("gpt-4o");

  const [input, setInput] = useState("");
  const [attachedImage, setAttachedImage] = useState<string | null>(null);
  const [contextLabel, setContextLabel] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [streamingText, setStreamingText] = useState("");
  const [loadingThreads, setLoadingThreads] = useState(true);
  const [previewImg, setPreviewImg] = useState<string | null>(null);

  const [kTitle, setKTitle] = useState("");
  const [kCategory, setKCategory] = useState<string>("Règle personnelle");
  const [kContent, setKContent] = useState("");
  const [savingKnowledge, setSavingKnowledge] = useState(false);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamBufferRef = useRef<string>("");
  const displayedLenRef = useRef<number>(0);
  const streamDoneRef = useRef<boolean>(false);
  const finalPayloadRef = useRef<{ thread: PacoThreadRow; assistantMessage: PacoMessageRow } | null>(null);

  const loadThreads = async (selectId?: number | null) => {
    try {
      const targetId = selectId !== undefined ? selectId : activeThreadId;
      const url = targetId ? `/api/paco/threads?thread_id=${targetId}` : "/api/paco/threads";
      const res = await fetch(url, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Erreur de chargement Paco");
      setThreads(json.threads || []);
      setOpenaiConfigured(Boolean(json.openaiConfigured));
      if (json.model) setModelName(json.model);
      if (targetId) {
        setMessages(json.messages || []);
      } else if (json.threads?.length > 0 && activeThreadId === null) {
        const firstId = Number(json.threads[0].id);
        setActiveThreadId(firstId);
        const msgRes = await fetch(`/api/paco/threads?thread_id=${firstId}`, { cache: "no-store" });
        const msgJson = await msgRes.json();
        if (msgRes.ok) setMessages(msgJson.messages || []);
      }
    } catch (e) {
      onNotify?.("err", e instanceof Error ? e.message : "Erreur Paco");
    } finally {
      setLoadingThreads(false);
    }
  };

  const loadKnowledge = async () => {
    try {
      const res = await fetch("/api/paco/knowledge", { cache: "no-store" });
      const json = await res.json();
      if (res.ok) setKnowledge(json.items || []);
    } catch {
      // Ignore silent load errors
    }
  };

  useEffect(() => {
    void loadThreads();
    void loadKnowledge();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!draft) return;
    setSubTab("chat");
    setActiveThreadId(null);
    setMessages([]);
    setInput(draft.message || "");
    setAttachedImage(draft.imageDataUrl ?? null);
    setContextLabel(draft.contextLabel ?? null);
    onDraftConsumed?.();
  }, [draft, onDraftConsumed]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending, streamingText]);

  const selectThread = async (id: number) => {
    setActiveThreadId(id);
    try {
      const res = await fetch(`/api/paco/threads?thread_id=${id}`, { cache: "no-store" });
      const json = await res.json();
      if (res.ok) setMessages(json.messages || []);
    } catch {
      onNotify?.("err", "Impossible d'ouvrir cette discussion.");
    }
  };

  const startNewThread = () => {
    setActiveThreadId(null);
    setMessages([]);
    setContextLabel(null);
    setAttachedImage(null);
    setSubTab("chat");
  };

  const deleteThread = async (id: number) => {
    try {
      await fetch(`/api/paco/threads?id=${id}`, { method: "DELETE" });
      const remaining = threads.filter((t) => Number(t.id) !== id);
      setThreads(remaining);
      if (activeThreadId === id) {
        if (remaining.length > 0) {
          void selectThread(Number(remaining[0].id));
        } else {
          setActiveThreadId(null);
          setMessages([]);
        }
      }
    } catch {
      onNotify?.("err", "Suppression impossible.");
    }
  };

  const handleImageFile = async (file: File) => {
    try {
      const dataUrl = await compressImageFile(file);
      setAttachedImage(dataUrl);
    } catch (e) {
      onNotify?.("err", e instanceof Error ? e.message : "Image invalide");
    }
  };

  const sendMessage = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text && !attachedImage) return;
    if (sending) return;

    setSending(true);
    setStreamingText("");
    streamBufferRef.current = "";
    displayedLenRef.current = 0;
    streamDoneRef.current = false;
    finalPayloadRef.current = null;

    const pendingImg = attachedImage;
    const pendingCtx = contextLabel;
    if (!overrideText) setInput("");
    setAttachedImage(null);
    setContextLabel(null);

    const tempUserId = -Date.now();
    const optimisticUserMsg: PacoMessageRow = {
      id: tempUserId,
      thread_id: activeThreadId ?? 0,
      role: "user",
      content: text || "Analyse cette capture de graphique selon ma stratégie Double Structure.",
      image_data_url: pendingImg,
      context_label: pendingCtx,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUserMsg]);

    // Smooth ChatGPT-like human typing cadence (~2-3 chars every 24ms)
    let finishedPromiseResolve: (() => void) | null = null;
    const typingFinished = new Promise<void>((resolve) => {
      finishedPromiseResolve = resolve;
    });

    const typer = window.setInterval(() => {
      const full = streamBufferRef.current;
      const cur = displayedLenRef.current;
      if (cur < full.length) {
        const remaining = full.length - cur;
        const step = remaining > 240 ? 5 : remaining > 100 ? 3 : 2;
        const nextLen = Math.min(full.length, cur + step);
        displayedLenRef.current = nextLen;
        setStreamingText(full.slice(0, nextLen));
      } else if (streamDoneRef.current) {
        window.clearInterval(typer);
        const finalData = finalPayloadRef.current;
        if (finalData) {
          setActiveThreadId(Number(finalData.thread.id));
          setThreads((prev) => [
            finalData.thread,
            ...prev.filter((x) => Number(x.id) !== Number(finalData.thread.id)),
          ]);
          setMessages((prev) => [...prev, finalData.assistantMessage]);
        }
        setStreamingText("");
        finishedPromiseResolve?.();
      }
    }, 24);

    try {
      const res = await fetch("/api/paco/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          thread_id: activeThreadId,
          message: text,
          image_data_url: pendingImg,
          context_label: pendingCtx,
        }),
      });

      if (!res.ok || !res.body) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error || "Erreur de réponse Paco");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line) continue;
          const evt = JSON.parse(line);
          if (evt.type === "meta") {
            const t = evt.thread as PacoThreadRow;
            setActiveThreadId(Number(t.id));
            setThreads((prev) => [t, ...prev.filter((x) => Number(x.id) !== Number(t.id))]);
            setMessages((prev) =>
              prev.map((m) => (m.id === tempUserId ? (evt.userMessage as PacoMessageRow) : m))
            );
          } else if (evt.type === "delta" && typeof evt.text === "string") {
            streamBufferRef.current += evt.text;
          } else if (evt.type === "done") {
            finalPayloadRef.current = {
              thread: evt.thread as PacoThreadRow,
              assistantMessage: evt.assistantMessage as PacoMessageRow,
            };
            streamDoneRef.current = true;
          } else if (evt.type === "error") {
            throw new Error(evt.error || "Erreur pendant la réponse de Paco");
          }
        }
      }

      streamDoneRef.current = true;
      await typingFinished;
    } catch (e) {
      window.clearInterval(typer);
      setMessages((prev) => prev.filter((m) => m.id !== tempUserId));
      setStreamingText("");
      if (!overrideText) setInput(text);
      setAttachedImage(pendingImg);
      setContextLabel(pendingCtx);
      onNotify?.("err", e instanceof Error ? e.message : "Erreur Paco");
    } finally {
      window.clearInterval(typer);
      setSending(false);
    }
  };

  const addKnowledge = async () => {
    if (!kTitle.trim() || !kContent.trim()) {
      onNotify?.("err", "Renseigne un titre et le détail de la règle ou information.");
      return;
    }
    setSavingKnowledge(true);
    try {
      const res = await fetch("/api/paco/knowledge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: kTitle, category: kCategory, content: kContent }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Enregistrement impossible");
      setKnowledge((prev) => [json.item, ...prev]);
      setKTitle("");
      setKContent("");
      onNotify?.("ok", "Ajouté à la mémoire de Paco.");
    } catch (e) {
      onNotify?.("err", e instanceof Error ? e.message : "Erreur d'enregistrement");
    } finally {
      setSavingKnowledge(false);
    }
  };

  const toggleKnowledge = async (item: PacoKnowledgeRow) => {
    try {
      const res = await fetch("/api/paco/knowledge", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id, is_active: !item.is_active }),
      });
      const json = await res.json();
      if (res.ok) {
        setKnowledge((prev) => prev.map((k) => (k.id === item.id ? json.item : k)));
      }
    } catch {
      onNotify?.("err", "Mise à jour impossible.");
    }
  };

  const deleteKnowledge = async (id: number) => {
    try {
      await fetch(`/api/paco/knowledge?id=${id}`, { method: "DELETE" });
      setKnowledge((prev) => prev.filter((k) => k.id !== id));
      onNotify?.("ok", "Note supprimée de la mémoire.");
    } catch {
      onNotify?.("err", "Suppression impossible.");
    }
  };

  const activeKnowledgeCount = knowledge.filter((k) => k.is_active).length;

  return (
    <div className="space-y-4">
      {/* Sub-navigation bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-0.5 text-[12.5px]">
          <button
            type="button"
            onClick={() => setSubTab("chat")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[7px] font-medium transition cursor-pointer ${
              subTab === "chat" ? "pill-active" : "text-[var(--text-secondary)] hover:text-[var(--foreground)]"
            }`}
          >
            <MessageSquare className="size-3.5" />
            Discussion
          </button>
          <button
            type="button"
            onClick={() => setSubTab("memory")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[7px] font-medium transition cursor-pointer ${
              subTab === "memory" ? "pill-active" : "text-[var(--text-secondary)] hover:text-[var(--foreground)]"
            }`}
          >
            <BookMarked className="size-3.5" />
            Mémoire ({activeKnowledgeCount})
          </button>
        </div>

        <div className="flex items-center gap-2 text-[12px] font-mono">
          <span className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)]">
            <span
              className={`size-1.5 rounded-full ${
                openaiConfigured ? "bg-[var(--brand-primary)]" : "bg-[var(--warning)]"
              }`}
            />
            {openaiConfigured ? `OpenAI · ${modelName}` : "OPENAI_API_KEY à configurer"}
          </span>
          {subTab === "chat" && (
            <button
              type="button"
              onClick={startNewThread}
              className="btn-surface inline-flex items-center gap-1.5 h-8 px-3 text-[12px] font-sans font-medium cursor-pointer"
            >
              <Plus className="size-3.5" />
              Nouveau chat
            </button>
          )}
        </div>
      </div>

      {!openaiConfigured && (
        <div className="rounded-[10px] border border-[var(--warning-border)] bg-[var(--warning-bg)] px-4 py-3 text-[12.5px] text-[var(--warning)]">
          Ajoute <code className="font-mono font-semibold">OPENAI_API_KEY</code> dans les variables d&apos;environnement (Coolify + local) pour activer les réponses et l&apos;analyse de captures de Paco. Tu peux déjà alimenter sa mémoire ci-dessus.
        </div>
      )}

      {subTab === "chat" ? (
        <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-4 min-h-[580px]">
          {/* Threads rail */}
          <aside className="ac-card p-3 flex flex-col gap-2 max-h-[640px]">
            <div className="flex items-center justify-between px-1.5 pb-1 border-b border-[var(--border-subtle)]">
              <span className="text-[11px] font-medium uppercase tracking-[0.1em] text-[var(--text-muted)]">
                Historique
              </span>
              <span className="text-[11px] font-mono text-[var(--text-muted)]">{threads.length}</span>
            </div>
            <div className="flex-1 overflow-y-auto space-y-1">
              {loadingThreads ? (
                <p className="px-2 py-4 text-[12px] text-[var(--text-muted)]">Chargement…</p>
              ) : threads.length === 0 ? (
                <p className="px-2 py-4 text-[12px] text-[var(--text-muted)]">
                  Aucune discussion. Pose ta première question à Paco.
                </p>
              ) : (
                threads.map((t) => {
                  const selected = Number(t.id) === activeThreadId;
                  return (
                    <div
                      key={t.id}
                      className={`group flex items-center justify-between gap-1 rounded-[8px] px-2.5 py-2 text-[12.5px] border transition ${
                        selected
                          ? "bg-[var(--surface-selected)] border-[var(--border-control)] text-[var(--foreground)] font-medium"
                          : "border-transparent text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => selectThread(Number(t.id))}
                        className="flex-1 text-left truncate cursor-pointer"
                        title={t.title}
                      >
                        {t.title}
                      </button>
                      <button
                        type="button"
                        aria-label="Supprimer la discussion"
                        onClick={() => deleteThread(Number(t.id))}
                        className="opacity-0 group-hover:opacity-100 text-[var(--text-muted)] hover:text-[var(--danger)] transition cursor-pointer"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </aside>

          {/* Main Chat Panel */}
          <section className="ac-card flex flex-col max-h-[640px] min-h-[540px] overflow-hidden">
            {/* Messages list */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto py-8 space-y-4">
                  <div className="inline-flex size-11 items-center justify-center rounded-[12px] border border-[var(--border-control)] bg-[var(--surface-inset)] text-[var(--brand-primary)]">
                    <PacoNavIcon active className="size-5" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-[15px] font-semibold text-[var(--foreground)]">Paco · Copilote Double Structure</h2>
                    <p className="text-[12.5px] text-[var(--text-secondary)]">
                      Pose une question sur ta stratégie, colle une capture TradingView / MT5 (<kbd className="font-mono px-1 py-0.5 rounded bg-[var(--surface-inset)] border border-[var(--border)] text-[11px]">Ctrl+V</kbd>) ou enrichis sa mémoire au quotidien.
                    </p>
                  </div>
                  <div className="w-full space-y-2 pt-2">
                    {STARTER_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => sendMessage(prompt)}
                        disabled={sending}
                        className="w-full text-left rounded-[10px] border border-[var(--border)] bg-[var(--sidebar)] px-3.5 py-2.5 text-[12.5px] text-[var(--text-secondary)] hover:border-[var(--border-control)] hover:text-[var(--foreground)] transition cursor-pointer"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((msg) => {
                  const isUser = msg.role === "user";
                  const timeLabel = msg.created_at
                    ? new Date(msg.created_at).toLocaleTimeString("fr-FR", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : "";
                  return (
                    <div
                      key={msg.id}
                      className={`flex items-end gap-2.5 ${isUser ? "justify-end" : "justify-start"}`}
                    >
                      {!isUser && (
                        <div
                          aria-hidden="true"
                          className="mb-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-full border border-[#007F5F]/40 bg-[#007F5F]/15 text-[11.5px] font-semibold text-[#34D399]"
                        >
                          P
                        </div>
                      )}

                      <div
                        className={`max-w-[85%] sm:max-w-[76%] px-4 py-3 space-y-2 border shadow-2xs ${
                          isUser
                            ? "rounded-[18px] rounded-br-[4px] bg-[#0B3B2D] border-[#15614A] text-[#F1FAF6]"
                            : "rounded-[18px] rounded-bl-[4px] bg-[var(--surface-inset)] border-[var(--border-control)] text-[var(--foreground)]"
                        }`}
                      >
                        {(!isUser || msg.context_label) && (
                          <div className="flex items-center justify-between gap-3 text-[11.5px]">
                            {!isUser && (
                              <span className="font-semibold text-[var(--brand-text)]">Paco</span>
                            )}
                            {msg.context_label && (
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10.5px] font-mono ${
                                  isUser
                                    ? "bg-black/25 text-[#A7F3D0] border border-white/10"
                                    : "bg-[var(--surface)] text-[var(--text-secondary)] border border-[var(--border)]"
                                }`}
                              >
                                {msg.context_label}
                              </span>
                            )}
                          </div>
                        )}

                        {msg.image_data_url && (
                          <button
                            type="button"
                            onClick={() => setPreviewImg(msg.image_data_url)}
                            className="block overflow-hidden rounded-[10px] border border-white/15 cursor-zoom-in"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={msg.image_data_url}
                              alt="Capture graphique"
                              className="max-h-60 w-auto object-contain bg-black/30"
                            />
                          </button>
                        )}

                        <FormattedMessage content={msg.content} />

                        {timeLabel && (
                          <div
                            className={`text-right text-[10.5px] font-mono ${
                              isUser ? "text-[#A7F3D0]/75" : "text-[var(--text-muted)]"
                            }`}
                          >
                            {timeLabel}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}

              {sending && (
                <div className="flex items-end gap-2.5 justify-start">
                  <div
                    aria-hidden="true"
                    className="mb-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-full border border-[#007F5F]/40 bg-[#007F5F]/15 text-[11.5px] font-semibold text-[#34D399]"
                  >
                    P
                  </div>
                  <div className="max-w-[85%] sm:max-w-[76%] rounded-[18px] rounded-bl-[4px] border border-[var(--border-control)] bg-[var(--surface-inset)] px-4 py-3 text-[var(--foreground)] space-y-2 shadow-2xs">
                    <div className="flex items-center gap-2 text-[11.5px]">
                      <span className="font-semibold text-[var(--brand-text)]">Paco</span>
                      <span className="text-[var(--text-muted)] text-[11px]">écrit…</span>
                    </div>
                    {streamingText ? (
                      <div className="space-y-1">
                        <FormattedMessage content={streamingText} />
                        <span
                          aria-hidden="true"
                          className="inline-block h-3.5 w-1.5 align-middle rounded-xs bg-[var(--brand-primary)] animate-pulse"
                        />
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 py-1">
                        <span className="size-1.5 rounded-full bg-[var(--brand-primary)] animate-bounce [animation-delay:-0.25s]" />
                        <span className="size-1.5 rounded-full bg-[var(--brand-primary)] animate-bounce [animation-delay:-0.12s]" />
                        <span className="size-1.5 rounded-full bg-[var(--brand-primary)] animate-bounce" />
                      </div>
                    )}
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            {/* Composer */}
            <div className="border-t border-[var(--border)] bg-[var(--sidebar)] p-3 space-y-2.5">
              {(attachedImage || contextLabel) && (
                <div className="flex flex-wrap items-center gap-2">
                  {attachedImage && (
                    <div className="relative inline-flex items-center gap-2 rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)] p-1.5 pr-7">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={attachedImage} alt="Aperçu" className="h-10 w-16 rounded object-cover" />
                      <span className="text-[11.5px] text-[var(--text-secondary)]">Capture prête</span>
                      <button
                        type="button"
                        aria-label="Retirer l'image"
                        onClick={() => setAttachedImage(null)}
                        className="absolute right-1.5 top-1.5 text-[var(--text-muted)] hover:text-[var(--foreground)] cursor-pointer"
                      >
                        <X className="size-3.5" />
                      </button>
                    </div>
                  )}
                  {contextLabel && (
                    <span className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full border border-[var(--border-control)] bg-[var(--surface)] text-[11.5px] font-mono text-[var(--text-secondary)]">
                      {contextLabel}
                      <button
                        type="button"
                        aria-label="Retirer le contexte"
                        onClick={() => setContextLabel(null)}
                        className="hover:text-[var(--foreground)] cursor-pointer"
                      >
                        <X className="size-3" />
                      </button>
                    </span>
                  )}
                </div>
              )}

              <div className="flex items-end gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleImageFile(file);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="Joindre une capture de graphique"
                  aria-label="Joindre une capture de graphique"
                  className="btn-surface inline-flex size-10 shrink-0 items-center justify-center cursor-pointer"
                >
                  <ImagePlus className="size-4" />
                </button>
                <textarea
                  rows={2}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onPaste={(e) => {
                    const items = e.clipboardData?.items;
                    if (!items) return;
                    for (const item of items) {
                      if (item.type.startsWith("image/")) {
                        const file = item.getAsFile();
                        if (file) {
                          e.preventDefault();
                          void handleImageFile(file);
                          break;
                        }
                      }
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void sendMessage();
                    }
                  }}
                  placeholder="Pose ta question à Paco ou colle une capture graphique (Ctrl+V)..."
                  className="flex-1 resize-none rounded-[9px] border border-[var(--border-control)] bg-[var(--input-bg)] px-3 py-2 text-[13px] text-[var(--foreground)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--brand-primary)] transition"
                />
                <button
                  type="button"
                  disabled={sending || (!input.trim() && !attachedImage)}
                  onClick={() => void sendMessage()}
                  className="btn-jade inline-flex h-10 px-4 shrink-0 items-center justify-center gap-1.5 text-[13px] disabled:opacity-40 cursor-pointer"
                >
                  <Send className="size-3.5" />
                  <span className="hidden sm:inline">Envoyer</span>
                </button>
              </div>
            </div>
          </section>
        </div>
      ) : (
        /* Memory / Knowledge Management Tab */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="ac-card p-5 space-y-4">
            <div>
              <h2 className="text-[14.5px] font-semibold text-[var(--foreground)]">Alimenter la mémoire de Paco</h2>
              <p className="text-[12.5px] text-[var(--text-secondary)] mt-1">
                Ajoute tes nuances personnelles, règles d&apos;entrée ou observations quotidiennes. Paco les applique automatiquement dans chaque réponse.
              </p>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">Titre</label>
                  <input
                    value={kTitle}
                    onChange={(e) => setKTitle(e.target.value)}
                    placeholder="Ex. Gestion du mercredi (triple swap)"
                    className="w-full h-10 rounded-[9px] border border-[var(--border-control)] bg-[var(--input-bg)] px-3 text-[13px] text-[var(--foreground)] focus:outline-none focus:border-[var(--brand-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">Catégorie</label>
                  <select
                    value={kCategory}
                    onChange={(e) => setKCategory(e.target.value)}
                    className="w-full h-10 rounded-[9px] border border-[var(--border-control)] bg-[var(--input-bg)] px-3 text-[13px] text-[var(--foreground)] focus:outline-none focus:border-[var(--brand-primary)]"
                  >
                    {KNOWLEDGE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                  Contenu / Règle à retenir
                </label>
                <textarea
                  rows={5}
                  value={kContent}
                  onChange={(e) => setKContent(e.target.value)}
                  placeholder="Décris précisément ce que Paco doit savoir et appliquer lors de tes futures analyses..."
                  className="w-full rounded-[9px] border border-[var(--border-control)] bg-[var(--input-bg)] p-3 text-[13px] text-[var(--foreground)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--brand-primary)]"
                />
              </div>

              <button
                type="button"
                disabled={savingKnowledge}
                onClick={addKnowledge}
                className="btn-jade inline-flex items-center gap-1.5 h-9 px-4 text-[13px] disabled:opacity-50 cursor-pointer"
              >
                <Check className="size-4" />
                {savingKnowledge ? "Enregistrement…" : "Ajouter à la mémoire de Paco"}
              </button>
            </div>
          </div>

          <div className="space-y-4">
            <div className="ac-card p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold text-[var(--foreground)]">
                  Socle Double Structure pré-chargé
                </span>
                <span className="pill-active px-2 py-0.5 rounded-[5px] text-[10.5px] font-mono">ACTIF</span>
              </div>
              <p className="text-[12px] text-[var(--text-secondary)]">
                28 paires FX · M30/H1/H2/H4 (zéro MTF) · 8h–21h Paris hors mars · S1 Dow + S2 développée · Fondations Structure détachée &amp; Two in One · EMA 100 · Zone corps+mèches · R:R ≥ 2,5 · Drawdown &amp; Profit Management.
              </p>
            </div>

            <div className="ac-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[14px] font-semibold text-[var(--foreground)]">Tes ajouts quotidiens</h2>
                <span className="text-[12px] font-mono text-[var(--text-muted)]">{knowledge.length} note(s)</span>
              </div>

              {knowledge.length === 0 ? (
                <p className="text-[12.5px] text-[var(--text-muted)] py-4">
                  Aucune note personnalisée ajoutée pour le moment.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-[420px] overflow-y-auto">
                  {knowledge.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-[10px] border border-[var(--border)] bg-[var(--sidebar)] p-3 space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[10.5px] font-mono uppercase text-[var(--brand-text)]">
                            {item.category}
                          </span>
                          <p className="text-[13px] font-semibold text-[var(--foreground)]">{item.title}</p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => toggleKnowledge(item)}
                            className={`h-7 px-2 rounded-[6px] text-[11px] font-mono border cursor-pointer ${
                              item.is_active
                                ? "border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success)]"
                                : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]"
                            }`}
                          >
                            {item.is_active ? "Actif" : "En pause"}
                          </button>
                          <button
                            type="button"
                            aria-label="Supprimer la note"
                            onClick={() => deleteKnowledge(item.id)}
                            className="inline-flex size-7 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="text-[12.5px] text-[var(--text-secondary)] whitespace-pre-wrap">{item.content}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {previewImg && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setPreviewImg(null)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewImg}
            alt="Capture graphique agrandie"
            className="max-h-[90vh] max-w-[92vw] rounded-[12px] border border-[var(--border)] object-contain"
          />
        </div>
      )}
    </div>
  );
}
