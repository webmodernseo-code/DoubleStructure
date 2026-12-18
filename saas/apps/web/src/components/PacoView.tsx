"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  BookMarked,
  Check,
  Copy,
  Download,
  History,
  ImagePlus,
  Mic,
  Pencil,
  Plus,
  Reply,
  Search,
  Send,
  Square,
  Trash2,
  X,
} from "lucide-react";
import {
  extractPacoAnnotations,
  parseMessageImages,
  serializeMessageImages,
  type PacoKnowledgeRow,
  type PacoMessageRow,
  type PacoThreadRow,
} from "@/lib/paco";
import { AnnotatedChartCard } from "./AnnotatedChartCard";
import { PacoBadgeIcon } from "./PremiumIcons";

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
  onOpportunitySaved?: () => void;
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

export function PacoView({ draft, onDraftConsumed, onNotify, onOpportunitySaved }: PacoViewProps) {
  const [subTab, setSubTab] = useState<"chat" | "memory">("chat");
  const [threads, setThreads] = useState<PacoThreadRow[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<number | null>(null);
  const [messages, setMessages] = useState<PacoMessageRow[]>([]);
  const [knowledge, setKnowledge] = useState<PacoKnowledgeRow[]>([]);
  const [openaiConfigured, setOpenaiConfigured] = useState<boolean>(true);
  const [modelName, setModelName] = useState<string>("gpt-4o");

  const [input, setInput] = useState("");
  const [attachedImages, setAttachedImages] = useState<string[]>([]);
  const [contextLabel, setContextLabel] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<{ id: number; role: "user" | "assistant"; preview: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [streamingText, setStreamingText] = useState("");
  const [streamStatus, setStreamStatus] = useState<string | null>(null);
  const [editingMsgId, setEditingMsgId] = useState<number | null>(null);
  const [editingText, setEditingText] = useState("");
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [transcribing, setTranscribing] = useState(false);
  const [threadSearch, setThreadSearch] = useState("");
  const [showMobileThreads, setShowMobileThreads] = useState(false);
  const [copiedMsgId, setCopiedMsgId] = useState<number | null>(null);
  const [loadingThreads, setLoadingThreads] = useState(true);
  const [previewImg, setPreviewImg] = useState<string | null>(null);

  const [kTitle, setKTitle] = useState("");
  const [kCategory, setKCategory] = useState<string>("Règle personnelle");
  const [kContent, setKContent] = useState("");
  const [savingKnowledge, setSavingKnowledge] = useState(false);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const userScrolledUpRef = useRef<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const streamBufferRef = useRef<string>("");
  const displayedLenRef = useRef<number>(0);
  const streamDoneRef = useRef<boolean>(false);
  const finalPayloadRef = useRef<{ thread: PacoThreadRow; assistantMessage: PacoMessageRow } | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const typerIntervalRef = useRef<number | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const recordCancelledRef = useRef<boolean>(false);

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
    setAttachedImages(draft.imageDataUrl ? [draft.imageDataUrl] : []);
    setContextLabel(draft.contextLabel ?? null);
    onDraftConsumed?.();
  }, [draft, onDraftConsumed]);

  useEffect(() => {
    if (userScrolledUpRef.current) return;
    const el = messagesContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    } else {
      bottomRef.current?.scrollIntoView({ behavior: "auto" });
    }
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
    setAttachedImages([]);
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

  const handleImageFiles = async (files: FileList | File[]) => {
    const fileList = Array.from(files).filter((f) => f.type.startsWith("image/"));
    if (fileList.length === 0) return;

    const remainingSlots = 5 - attachedImages.length;
    if (remainingSlots <= 0) {
      onNotify?.("err", "Maximum 5 images par message.");
      return;
    }

    const toProcess = fileList.slice(0, remainingSlots);
    if (fileList.length > remainingSlots) {
      onNotify?.("err", `Limite de 5 images atteinte (${remainingSlots} ajoutée(s)).`);
    }

    const compressed: string[] = [];
    for (const file of toProcess) {
      try {
        const dataUrl = await compressImageFile(file);
        compressed.push(dataUrl);
      } catch (e) {
        onNotify?.("err", e instanceof Error ? e.message : "Image invalide");
      }
    }
    if (compressed.length > 0) {
      setAttachedImages((prev) => [...prev, ...compressed].slice(0, 5));
    }
  };

  const stopGeneration = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    if (typerIntervalRef.current !== null) {
      window.clearInterval(typerIntervalRef.current);
      typerIntervalRef.current = null;
    }
    const partial = streamingText.trim() || streamBufferRef.current.slice(0, displayedLenRef.current).trim();
    if (partial) {
      setMessages((prev) => [
        ...prev,
        {
          id: -Date.now(),
          thread_id: activeThreadId ?? 0,
          role: "assistant",
          content: `${partial}\n\n*(Réponse interrompue)*`,
          image_data_url: null,
          context_label: null,
          created_at: new Date().toISOString(),
        },
      ]);
    }
    setStreamingText("");
    setStreamStatus(null);
    setSending(false);
  };

  const startVoiceRecording = async () => {
    if (recording || transcribing) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "";
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      audioChunksRef.current = [];
      recordCancelledRef.current = false;
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (recordTimerRef.current !== null) {
          window.clearInterval(recordTimerRef.current);
          recordTimerRef.current = null;
        }
        setRecording(false);
        setRecordSeconds(0);

        if (recordCancelledRef.current || audioChunksRef.current.length === 0) return;

        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || "audio/webm" });
        setTranscribing(true);
        try {
          const fd = new FormData();
          fd.append("audio", blob, "voice.webm");
          const res = await fetch("/api/paco/transcribe", { method: "POST", body: fd });
          const json = await res.json();
          if (!res.ok) throw new Error(json.error || "Transcription impossible");
          if (json.text) {
            setInput((prev) => (prev.trim() ? `${prev.trim()} ${json.text}` : json.text));
          }
        } catch (e) {
          onNotify?.("err", e instanceof Error ? e.message : "Erreur de transcription vocale");
        } finally {
          setTranscribing(false);
        }
      };

      recorder.start();
      setRecording(true);
      setRecordSeconds(0);
      recordTimerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      onNotify?.("err", "Accès au micro refusé ou indisponible dans le navigateur.");
    }
  };

  const stopVoiceRecording = (cancel = false) => {
    recordCancelledRef.current = cancel;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
  };

  const sendMessage = async (
    overrideText?: string,
    editOptions?: { editMessageId: number; imageDataUrl?: string | null; contextLabel?: string | null }
  ) => {
    const text = (overrideText ?? input).trim();
    const pendingImages = editOptions ? parseMessageImages(editOptions.imageDataUrl) : attachedImages;
    const pendingSerialized = serializeMessageImages(pendingImages);
    const replyContext = replyTo
      ? `↩ ${replyTo.role === "assistant" ? "Paco" : "Vous"} : « ${replyTo.preview.slice(0, 88)} »`
      : null;
    const pendingCtx = editOptions ? (editOptions.contextLabel ?? null) : (replyContext || contextLabel);
    if (!text && pendingImages.length === 0) return;
    if (sending) return;

    setSending(true);
    setStreamingText("");
    setStreamStatus(null);
    setEditingMsgId(null);
    userScrolledUpRef.current = false;
    streamBufferRef.current = "";
    displayedLenRef.current = 0;
    streamDoneRef.current = false;
    finalPayloadRef.current = null;

    if (!overrideText && !editOptions) {
      setInput("");
      setAttachedImages([]);
      setContextLabel(null);
      setReplyTo(null);
    }

    const tempUserId = -Date.now();
    const optimisticUserMsg: PacoMessageRow = {
      id: tempUserId,
      thread_id: activeThreadId ?? 0,
      role: "user",
      content:
        text ||
        (pendingImages.length > 1
          ? `Analyse ces ${pendingImages.length} captures de graphique selon ma stratégie Double Structure.`
          : "Analyse cette capture de graphique selon ma stratégie Double Structure."),
      image_data_url: pendingSerialized,
      context_label: pendingCtx,
      created_at: new Date().toISOString(),
    };

    if (editOptions) {
      setMessages((prev) => {
        const idx = prev.findIndex((m) => m.id === editOptions.editMessageId);
        const kept = idx >= 0 ? prev.slice(0, idx) : prev;
        return [...kept, optimisticUserMsg];
      });
    } else {
      setMessages((prev) => [...prev, optimisticUserMsg]);
    }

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
        typerIntervalRef.current = null;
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
    typerIntervalRef.current = typer;

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const res = await fetch("/api/paco/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          thread_id: activeThreadId,
          edit_message_id: editOptions?.editMessageId,
          message: text,
          image_data_urls: pendingImages,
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
          } else if (evt.type === "status" && typeof evt.text === "string") {
            setStreamStatus(evt.text);
          } else if (evt.type === "done") {
            setStreamStatus(null);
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
      if (e instanceof DOMException && e.name === "AbortError") {
        return;
      }
      window.clearInterval(typer);
      typerIntervalRef.current = null;
      setMessages((prev) => prev.filter((m) => m.id !== tempUserId));
      setStreamingText("");
      if (!overrideText && !editOptions) {
        setInput(text);
        setAttachedImages(pendingImages);
        setContextLabel(pendingCtx);
      }
      onNotify?.("err", e instanceof Error ? e.message : "Erreur Paco");
    } finally {
      if (typerIntervalRef.current !== null) {
        window.clearInterval(typerIntervalRef.current);
        typerIntervalRef.current = null;
      }
      abortControllerRef.current = null;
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
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="inline-flex rounded-[11px] border border-[var(--border)] bg-[var(--surface)] p-1 text-[12.5px]">
          <button
            type="button"
            onClick={() => setSubTab("chat")}
            className={`inline-flex items-center gap-1.5 h-8 px-3.5 rounded-[8px] font-medium transition cursor-pointer ${
              subTab === "chat" ? "pill-active shadow-2xs" : "text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
            }`}
          >
            <PacoBadgeIcon active={subTab === "chat"} className="size-3.5" />
            Discussion
          </button>
          <button
            type="button"
            onClick={() => setSubTab("memory")}
            className={`inline-flex items-center gap-1.5 h-8 px-3.5 rounded-[8px] font-medium transition cursor-pointer ${
              subTab === "memory" ? "pill-active shadow-2xs" : "text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
            }`}
          >
            <BookMarked className="size-3.5" />
            Mémoire ({activeKnowledgeCount})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[12px] min-w-0">
          <span className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-[var(--border)] bg-[var(--surface)] font-mono text-[11.5px] text-[var(--text-secondary)]">
            <span
              className={`size-1.5 rounded-full ${
                openaiConfigured ? "bg-[var(--success)]" : "bg-[var(--warning)]"
              }`}
            />
            {openaiConfigured ? modelName : "GEMINI_API_KEY / OPENAI_API_KEY à configurer"}
          </span>
          {subTab === "chat" && (
            <>
              <button
                type="button"
                onClick={() => setShowMobileThreads((v) => !v)}
                className="lg:hidden btn-surface inline-flex items-center gap-1.5 h-8 px-3 text-[12px] font-medium shrink-0 cursor-pointer"
              >
                <History className="size-3.5" />
                Historique ({threads.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMobileThreads(false);
                  startNewThread();
                }}
                className="btn-jade inline-flex items-center gap-1.5 h-8 px-3.5 text-[12px] font-medium shrink-0 cursor-pointer"
              >
                <Plus className="size-3.5" />
                Nouveau chat
              </button>
            </>
          )}
        </div>
      </div>

      {!openaiConfigured && (
        <div className="rounded-[10px] border border-[var(--warning-border)] bg-[var(--warning-bg)] px-4 py-3 text-[12.5px] text-[var(--warning)]">
          Ajoute <code className="font-mono font-semibold">OPENAI_API_KEY</code> dans les variables d&apos;environnement (Coolify + local) pour activer les réponses et l&apos;analyse de captures de Paco. Tu peux déjà alimenter sa mémoire ci-dessus.
        </div>
      )}

      {subTab === "chat" ? (
        <div className="grid grid-cols-1 lg:grid-cols-[248px_1fr] gap-4 h-[calc(100dvh-215px)] min-h-[520px] max-h-[820px]">
          {/* Threads rail with search */}
          <aside
            className={`${
              showMobileThreads ? "flex max-h-[260px] lg:max-h-none" : "hidden lg:flex"
            } ac-card p-3 flex-col gap-2.5 h-full min-h-0 min-w-0 overflow-hidden`}
          >
            <div className="flex items-center justify-between px-1.5 pb-1.5 border-b border-[var(--border-subtle)] shrink-0">
              <span className="text-[12px] font-semibold text-[var(--foreground)]">
                Historique
              </span>
              <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-[var(--surface-inset)] text-[11px] font-mono text-[var(--text-secondary)]">
                {threads.length}
              </span>
            </div>
            <div className="relative shrink-0">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-[var(--text-muted)]" />
              <input
                type="text"
                value={threadSearch}
                onChange={(e) => setThreadSearch(e.target.value)}
                placeholder="Rechercher…"
                style={{ paddingLeft: "2rem" }}
                className="w-full h-8 rounded-[9px] border border-[var(--border)] bg-[var(--input-bg)] pr-3 text-[12px] text-[var(--foreground)] placeholder:text-[var(--text-muted)]"
              />
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto space-y-1">
              {loadingThreads ? (
                <p className="px-2 py-4 text-[12px] text-[var(--text-muted)]">Chargement…</p>
              ) : threads.filter((t) => !threadSearch.trim() || t.title.toLowerCase().includes(threadSearch.trim().toLowerCase())).length === 0 ? (
                <p className="px-2 py-4 text-[12px] text-[var(--text-muted)]">
                  Aucune discussion.
                </p>
              ) : (
                threads
                  .filter((t) => !threadSearch.trim() || t.title.toLowerCase().includes(threadSearch.trim().toLowerCase()))
                  .map((t) => {
                    const selected = Number(t.id) === activeThreadId;
                    return (
                      <div
                        key={t.id}
                        className={`group relative flex items-center justify-between gap-2 rounded-[9px] px-2.5 py-2 text-[12.5px] transition ${
                          selected
                            ? "bg-[var(--surface-selected)] text-[var(--foreground)] font-medium"
                            : "text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
                        }`}
                      >
                        {selected && (
                          <span
                            aria-hidden="true"
                            className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-[var(--brand-primary)]"
                          />
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setShowMobileThreads(false);
                            void selectThread(Number(t.id));
                          }}
                          className="flex flex-1 min-w-0 items-center gap-2 text-left cursor-pointer"
                          title={t.title}
                        >
                          <PacoBadgeIcon active={selected} className="size-3.5" />
                          <span className="truncate">{t.title}</span>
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

          {/* Main Chat Panel (composer integrated at bottom) */}
          <section className="ac-card flex flex-col h-full min-h-0 min-w-0 overflow-hidden">
            {/* Messages list */}
            <div
              ref={messagesContainerRef}
              onScroll={(e) => {
                const el = e.currentTarget;
                const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
                userScrolledUpRef.current = distFromBottom > 60;
              }}
              className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4"
            >
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto py-8 space-y-4">
                  <div className="relative inline-flex">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/paco-avatar.jpg"
                      alt="Paco"
                      className="size-16 rounded-full object-cover border-2 border-[var(--brand-primary)] shadow-xs"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0.5 right-0.5 size-3.5 rounded-full bg-[var(--success)] ring-2 ring-[var(--surface)]"
                    />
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
                messages.map((msg, msgIdx) => {
                  const isUser = msg.role === "user";
                  const msgImages = parseMessageImages(msg.image_data_url);
                  const { cleanText, annotations } = isUser
                    ? { cleanText: msg.content, annotations: null }
                    : extractPacoAnnotations(msg.content);

                  // Find the most recent preceding user message with images for annotation overlay
                  let annotatedSrc: string | null = null;
                  if (!isUser && annotations) {
                    for (let i = msgIdx - 1; i >= 0; i--) {
                      const prev = messages[i];
                      if (prev.role === "user") {
                        const prevImgs = parseMessageImages(prev.image_data_url);
                        if (prevImgs.length > 0) {
                          annotatedSrc = prevImgs[annotations.imageIndex] ?? prevImgs[0];
                          break;
                        }
                      }
                    }
                  }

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
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src="/paco-avatar.jpg"
                          alt="Paco"
                          className="mb-0.5 size-8 shrink-0 rounded-full object-cover ring-2 ring-[#2B6B61]/25"
                        />
                      )}

                      <div
                        className={`group relative max-w-[85%] sm:max-w-[76%] px-4 py-3 space-y-2 ${
                          isUser ? "paco-bubble-user" : "paco-bubble-ai"
                        }`}
                        style={
                          isUser
                            ? {
                                background: "linear-gradient(135deg, #16423C 0%, #1F5950 100%)",
                                border: "1px solid #2B6B61",
                                color: "#FFFFFF",
                                borderRadius: "18px 18px 4px 18px",
                                boxShadow: "0 4px 14px rgba(22, 66, 60, 0.22)",
                              }
                            : {
                                backgroundColor: "var(--surface-inset)",
                                border: "1px solid var(--border)",
                                color: "var(--foreground)",
                                borderRadius: "18px 18px 18px 4px",
                              }
                        }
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
                                    ? "bg-black/25 text-[#BCE5DC] border border-white/10"
                                    : "bg-[var(--surface)] text-[var(--text-secondary)] border border-[var(--border)]"
                                }`}
                              >
                                {msg.context_label}
                              </span>
                            )}
                          </div>
                        )}

                        {msgImages.length > 0 && (
                          <div className="space-y-2">
                            <div
                              className={`grid gap-2 ${
                                msgImages.length === 1 ? "grid-cols-1" : "grid-cols-2 sm:grid-cols-3"
                              }`}
                            >
                              {msgImages.map((imgUrl, idx) => (
                                <button
                                  key={`${msg.id}-img-${idx}`}
                                  type="button"
                                  onClick={() => setPreviewImg(imgUrl)}
                                  className="relative block overflow-hidden rounded-[10px] border border-[var(--border)] cursor-zoom-in bg-white"
                                >
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={imgUrl}
                                    alt={isUser ? `Capture graphique ${idx + 1}` : "Schéma généré par Paco"}
                                    className={`w-full object-contain ${
                                      msgImages.length === 1 ? "max-h-80" : "h-28 object-cover"
                                    }`}
                                  />
                                  {msgImages.length > 1 && (
                                    <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/65 text-[10px] font-mono text-white">
                                      #{idx + 1}
                                    </span>
                                  )}
                                </button>
                              ))}
                            </div>
                            {!isUser && msgImages.length === 1 && (
                              <div className="flex items-center justify-end gap-2">
                                <a
                                  href={msgImages[0]}
                                  download={`paco-schema-${msg.id}.png`}
                                  className="btn-surface inline-flex items-center gap-1 h-7 px-2.5 text-[11px] font-medium"
                                >
                                  <Download className="size-3" />
                                  Télécharger PNG
                                </a>
                              </div>
                            )}
                          </div>
                        )}

                        {isUser && editingMsgId === msg.id ? (
                          <div className="space-y-2 min-w-[240px]">
                            <textarea
                              rows={3}
                              value={editingText}
                              onChange={(e) => setEditingText(e.target.value)}
                              className="w-full rounded-[9px] border border-white/25 bg-black/25 px-3 py-2 text-[13.5px] text-white focus:outline-none"
                            />
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingMsgId(null)}
                                className="h-7 px-2.5 rounded-[7px] text-[12px] text-white/75 hover:text-white cursor-pointer"
                              >
                                Annuler
                              </button>
                              <button
                                type="button"
                                disabled={!editingText.trim() || sending}
                                onClick={() =>
                                  void sendMessage(editingText, {
                                    editMessageId: msg.id,
                                    imageDataUrl: msg.image_data_url,
                                    contextLabel: msg.context_label,
                                  })
                                }
                                className="h-7 px-3 rounded-[7px] bg-white text-[#16423C] text-[12px] font-medium hover:bg-white/90 disabled:opacity-50 cursor-pointer"
                              >
                                Enregistrer &amp; relancer
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            {annotations && annotatedSrc && (
                              <AnnotatedChartCard
                                imageSrc={annotatedSrc}
                                annotations={annotations}
                                onZoom={(url) => setPreviewImg(url)}
                                onNotify={onNotify}
                                onOpportunitySaved={onOpportunitySaved}
                              />
                            )}
                            {cleanText && <FormattedMessage content={cleanText} />}
                          </>
                        )}

                        <div className="flex items-center justify-end gap-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              const snippet = cleanText.replace(/\s+/g, " ").trim().slice(0, 110);
                              setReplyTo({
                                id: msg.id,
                                role: msg.role,
                                preview: snippet || (msgImages.length > 0 ? "Capture de graphique" : "Message"),
                              });
                              textareaRef.current?.focus();
                            }}
                            title="Répondre à ce message"
                            aria-label="Répondre à ce message"
                            style={isUser ? { color: "rgba(255, 255, 255, 0.8)" } : undefined}
                            className={`inline-flex items-center gap-1 text-[11px] transition cursor-pointer ${
                              isUser ? "opacity-85 hover:opacity-100" : "text-[var(--text-muted)] hover:text-[var(--foreground)]"
                            }`}
                          >
                            <Reply className="size-3" />
                            <span>Répondre</span>
                          </button>
                          {!isUser && (
                            <button
                              type="button"
                              onClick={async () => {
                                await navigator.clipboard.writeText(cleanText);
                                setCopiedMsgId(msg.id);
                                setTimeout(() => setCopiedMsgId(null), 1500);
                              }}
                              title="Copier la réponse"
                              aria-label="Copier la réponse"
                              className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--foreground)] transition cursor-pointer"
                            >
                              {copiedMsgId === msg.id ? <Check className="size-3 text-[var(--success)]" /> : <Copy className="size-3" />}
                              <span>{copiedMsgId === msg.id ? "Copié" : "Copier"}</span>
                            </button>
                          )}
                          {isUser && msg.id > 0 && !sending && editingMsgId !== msg.id && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMsgId(msg.id);
                                setEditingText(msg.content);
                              }}
                              title="Modifier cette question"
                              aria-label="Modifier cette question"
                              style={{ color: "rgba(255, 255, 255, 0.8)" }}
                              className="inline-flex items-center gap-1 text-[11px] hover:opacity-100 opacity-85 transition cursor-pointer"
                            >
                              <Pencil className="size-3" />
                              <span>Modifier</span>
                            </button>
                          )}
                          {timeLabel && (
                            <span
                              style={isUser ? { color: "rgba(210, 240, 234, 0.85)" } : undefined}
                              className={`text-[10.5px] font-mono ${
                                isUser ? "" : "text-[var(--text-muted)]"
                              }`}
                            >
                              {timeLabel}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}

              {sending && (
                <div className="flex items-end gap-2.5 justify-start">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/paco-avatar.jpg"
                    alt="Paco"
                    className="mb-0.5 size-8 shrink-0 rounded-full object-cover ring-2 ring-[#2B6B61]/25"
                  />
                  <div
                    className="paco-bubble-ai max-w-[85%] sm:max-w-[76%] px-4 py-3 space-y-2"
                    style={{
                      backgroundColor: "var(--surface-inset)",
                      border: "1px solid var(--border)",
                      color: "var(--foreground)",
                      borderRadius: "18px 18px 18px 4px",
                    }}
                  >
                    <div className="flex items-center gap-2 text-[11.5px]">
                      <span className="font-semibold text-[var(--brand-text)]">Paco</span>
                      <span className="text-[var(--text-muted)] text-[11px]">
                        {streamStatus || "écrit…"}
                      </span>
                    </div>
                    {streamingText ? (() => {
                      const live = extractPacoAnnotations(streamingText);
                      let liveAnnotatedSrc: string | null = null;
                      if (live.annotations) {
                        for (let i = messages.length - 1; i >= 0; i--) {
                          const prev = messages[i];
                          if (prev.role === "user") {
                            const prevImgs = parseMessageImages(prev.image_data_url);
                            if (prevImgs.length > 0) {
                              liveAnnotatedSrc = prevImgs[live.annotations.imageIndex] ?? prevImgs[0];
                              break;
                            }
                          }
                        }
                      }
                      return (
                        <div className="space-y-2">
                          {live.annotations && liveAnnotatedSrc && (
                            <AnnotatedChartCard
                              imageSrc={liveAnnotatedSrc}
                              annotations={live.annotations}
                              onZoom={(url) => setPreviewImg(url)}
                              onNotify={onNotify}
                              onOpportunitySaved={onOpportunitySaved}
                            />
                          )}
                          {live.cleanText ? (
                            <div className="space-y-1">
                              <FormattedMessage content={live.cleanText} />
                              <span
                                aria-hidden="true"
                                className="inline-block h-3.5 w-1.5 align-middle rounded-xs bg-[var(--brand-primary)] animate-pulse"
                              />
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5 py-1 text-[12px] text-[var(--text-muted)]">
                              <span className="size-1.5 rounded-full bg-[var(--brand-primary)] animate-bounce [animation-delay:-0.25s]" />
                              <span className="size-1.5 rounded-full bg-[var(--brand-primary)] animate-bounce [animation-delay:-0.12s]" />
                              <span className="size-1.5 rounded-full bg-[var(--brand-primary)] animate-bounce" />
                              <span className="ml-1">Préparation du tracé…</span>
                            </div>
                          )}
                        </div>
                      );
                    })() : (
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

            {/* Integrated Composer */}
            <div className="shrink-0 border-t border-[var(--border)] bg-[var(--surface)] p-3 sm:p-3.5 space-y-2.5">
              {replyTo && (
                <div className="flex items-center justify-between gap-2 rounded-[10px] border-l-[3px] border-l-[var(--brand-primary)] border border-[var(--border)] bg-[var(--surface-inset)] px-3 py-2 text-[12px]">
                  <div className="min-w-0">
                    <span className="font-semibold text-[var(--brand-text)]">
                      En réponse à {replyTo.role === "assistant" ? "Paco" : "vous"}
                    </span>
                    <p className="text-[var(--text-secondary)] truncate mt-0.5">« {replyTo.preview} »</p>
                  </div>
                  <button
                    type="button"
                    aria-label="Annuler la réponse"
                    onClick={() => setReplyTo(null)}
                    className="shrink-0 text-[var(--text-muted)] hover:text-[var(--foreground)] cursor-pointer"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              )}

              {(attachedImages.length > 0 || contextLabel) && (
                <div className="flex flex-wrap items-center gap-2">
                  {attachedImages.map((imgUrl, idx) => (
                    <div
                      key={`attached-${idx}`}
                      className="relative inline-flex items-center gap-2 rounded-[9px] border border-[var(--border-control)] bg-[var(--surface-inset)] p-1.5 pr-7"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={imgUrl} alt={`Capture ${idx + 1}`} className="h-10 w-16 rounded object-cover" />
                      <span className="text-[11.5px] font-mono text-[var(--text-secondary)]">#{idx + 1}</span>
                      <button
                        type="button"
                        aria-label={`Retirer l'image ${idx + 1}`}
                        onClick={() => setAttachedImages((prev) => prev.filter((_, i) => i !== idx))}
                        className="absolute right-1.5 top-1.5 text-[var(--text-muted)] hover:text-[var(--foreground)] cursor-pointer"
                      >
                        <X className="size-3.5" />
                      </button>
                    </div>
                  ))}
                  {attachedImages.length > 0 && (
                    <span className="text-[11px] font-mono text-[var(--text-muted)] px-1">
                      {attachedImages.length}/5 images
                    </span>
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

              {recording && (
                <div className="flex items-center justify-between gap-3 rounded-[10px] border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2 text-[12.5px]">
                  <div className="flex items-center gap-2 text-[var(--danger)] font-medium">
                    <span className="size-2 rounded-full bg-[var(--danger)] animate-pulse" />
                    <span>Enregistrement vocal…</span>
                    <span className="font-mono">
                      {String(Math.floor(recordSeconds / 60)).padStart(2, "0")}:
                      {String(recordSeconds % 60).padStart(2, "0")}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => stopVoiceRecording(true)}
                      className="text-[12px] text-[var(--text-secondary)] hover:text-[var(--foreground)] cursor-pointer"
                    >
                      Annuler
                    </button>
                    <button
                      type="button"
                      onClick={() => stopVoiceRecording(false)}
                      className="btn-jade h-7 px-3 text-[12px] cursor-pointer"
                    >
                      Transcrire
                    </button>
                  </div>
                </div>
              )}

              {transcribing && (
                <div className="text-[12px] text-[var(--text-muted)] px-1">
                  Transcription de ta note vocale en cours…
                </div>
              )}

              <div className="rounded-[14px] border border-[var(--border-control)] bg-[var(--input-bg)] focus-within:border-[var(--brand-primary)] transition">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files && e.target.files.length > 0) {
                      void handleImageFiles(e.target.files);
                    }
                    e.target.value = "";
                  }}
                />
                <textarea
                  ref={textareaRef}
                  rows={2}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onPaste={(e) => {
                    const items = e.clipboardData?.items;
                    if (!items) return;
                    const pastedFiles: File[] = [];
                    for (const item of items) {
                      if (item.type.startsWith("image/")) {
                        const file = item.getAsFile();
                        if (file) pastedFiles.push(file);
                      }
                    }
                    if (pastedFiles.length > 0) {
                      e.preventDefault();
                      void handleImageFiles(pastedFiles);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void sendMessage();
                    }
                  }}
                  placeholder="Écris à Paco, dicte une note vocale ou colle jusqu'à 5 captures (Ctrl+V)…"
                  className="block w-full min-h-[54px] max-h-[160px] resize-none bg-transparent px-3.5 pt-3 pb-1.5 text-[13.5px] leading-relaxed text-[var(--foreground)] placeholder:text-[var(--text-muted)] focus:outline-none"
                />
                <div className="flex items-center justify-between gap-2 px-2.5 pb-2.5 pt-1">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={attachedImages.length >= 5}
                      onClick={() => fileInputRef.current?.click()}
                      title={`Joindre jusqu'à 5 captures (${attachedImages.length}/5)`}
                      aria-label="Joindre des captures de graphique"
                      className="btn-surface relative inline-flex h-8 px-2.5 shrink-0 items-center justify-center gap-1.5 text-[12px] font-medium cursor-pointer disabled:opacity-45"
                    >
                      <ImagePlus className="size-3.5" />
                      <span className="hidden sm:inline">Capture</span>
                      {attachedImages.length > 0 && (
                        <span className="inline-flex min-w-[16px] h-4 px-1 items-center justify-center rounded-full bg-[var(--brand-primary)] text-[10px] font-bold text-white">
                          {attachedImages.length}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={transcribing}
                      onClick={() => (recording ? stopVoiceRecording(false) : void startVoiceRecording())}
                      title={recording ? "Arrêter et transcrire" : "Note vocale"}
                      aria-label={recording ? "Arrêter et transcrire" : "Note vocale"}
                      className={`inline-flex h-8 px-2.5 shrink-0 items-center justify-center gap-1.5 rounded-[9px] border text-[12px] font-medium transition cursor-pointer ${
                        recording
                          ? "border-[var(--danger)] bg-[var(--danger-bg)] text-[var(--danger)]"
                          : "btn-surface"
                      }`}
                    >
                      {recording ? <Square className="size-3 fill-current" /> : <Mic className="size-3.5" />}
                      <span className="hidden sm:inline">{recording ? "Arrêter" : "Vocal"}</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span className="hidden md:inline text-[11px] text-[var(--text-muted)]">
                      Entrée pour envoyer
                    </span>
                    {sending ? (
                      <button
                        type="button"
                        onClick={stopGeneration}
                        title="Interrompre la réponse de Paco"
                        aria-label="Interrompre la réponse de Paco"
                        className="inline-flex h-8 px-3.5 shrink-0 items-center justify-center gap-1.5 rounded-[9px] border border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger)] text-[12.5px] font-medium hover:brightness-110 transition cursor-pointer"
                      >
                        <Square className="size-3 fill-current" />
                        <span>Stop</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={transcribing || (!input.trim() && attachedImages.length === 0)}
                        onClick={() => void sendMessage()}
                        className="btn-jade inline-flex h-8 px-3.5 shrink-0 items-center justify-center gap-1.5 text-[12.5px] disabled:opacity-40 cursor-pointer"
                      >
                        <Send className="size-3.5" />
                        <span>Envoyer</span>
                      </button>
                    )}
                  </div>
                </div>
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
