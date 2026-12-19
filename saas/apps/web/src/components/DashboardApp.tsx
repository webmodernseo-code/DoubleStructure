"use client";

import { useState, useMemo, useEffect } from "react";
import {
  Activity,
  Bell,
  BookOpen,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  ImagePlus,
  Lock,
  LogOut,
  Mail,
  Maximize2,
  Moon,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Send,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import { TradingViewChart } from "./TradingViewChart";
import { AnalyticsView } from "./AnalyticsView";
import { CustomSelect } from "./CustomSelect";
import { BrandLogo } from "./BrandLogo";
import {
  AlertsNavIcon,
  ChartsNavIcon,
  DashboardNavIcon,
  JournalNavIcon,
  NewsNavIcon,
  PacoNavIcon,
  PipelineNavIcon,
  PlaybookNavIcon,
  RadarNavIcon,
  SettingsNavIcon,
  type NavIconProps,
} from "./PremiumIcons";
import { PacoView, type PacoDraftPayload } from "./PacoView";
import { PlaybookView } from "./PlaybookView";
import { NewsView } from "./NewsView";
import { AlertsView, type AlertDraftPayload } from "./AlertsView";
import { RadarView } from "./RadarView";
import { CHECKLIST_12_ITEMS, FOREX_28_PAIRS, S2_TYPES, TIMEFRAMES } from "@/lib/constants";
import { estimateLotSize, type AccountSettings, type RiskSummary, type TradeRow } from "@/lib/risk";

export interface OpportunityRow {
  id: number;
  pair: string;
  phase: "Construction" | "Surveillance" | "En consultation" | "En cours" | "Clôturé" | "Rejeté";
  direction: "Achat" | "Vente";
  timeframe: string;
  foundation: "Structure détachée" | "Two in One";
  structure_1: string;
  structure_2: string;
  s2_type: string;
  psych_zone: string;
  trigger_condition: string;
  entry_price: number;
  stop_loss: number;
  take_profit: number;
  estimated_rr: number;
  ema_100: number | null;
  ema_note: string;
  management_zones: string;
  swap_status: "Positif" | "Neutre" | "Négatif";
  news_warning: string;
  comment: string;
  alert_sent: boolean;
  tv_chart_url?: string;
  analysis_img?: string | null;
  candles_json: unknown;
  updated_at: string;
}

export interface AlertLogRow {
  id: number;
  alert_type: string;
  pair: string | null;
  recipient: string;
  subject: string;
  status: string;
  error_message: string | null;
  created_at: string;
}

interface Mt5AccountRow {
  id: number;
  label: string;
  login: string;
  server: string;
  account_mode: "demo" | "contest" | "real" | null;
  currency: string | null;
  balance: number | null;
  equity: number | null;
  margin_free: number | null;
  margin_used: number | null;
  floating_profit: number | null;
  connection_status: "not_tested" | "pending" | "connected" | "failed";
  connection_message: string | null;
  scan_enabled: boolean;
  last_checked_at?: string | null;
}

interface DashboardData {
  settings: AccountSettings;
  risk: RiskSummary;
  opportunities: OpportunityRow[];
  trades: TradeRow[];
  alertLogs: AlertLogRow[];
}

function DemoAccount() {
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (!["localhost", "127.0.0.1"].includes(location.hostname)) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function read() {
      try {
        const res = await fetch("/api/mt5/account", {
          cache: "no-store", headers: { "x-ds-local": "1" }, signal: controller.signal,
        });
        if (res.status === 403) return;
        const account = await res.json();
        if (account.state === "connected") {
          const money = new Intl.NumberFormat("fr-FR", { style: "currency", currency: account.currency });
          setMessage(`Solde ${money.format(account.balance)} · Valeur du compte ${money.format(account.equity)} · Positions ouvertes ${account.positions} · Relevé à ${new Date(account.at).toLocaleTimeString("fr-FR")}`);
        } else {
          setMessage(account.state === "wrong_account" ? "Compte ignoré. Sélectionne MetaQuotes-Demo." : "Connexion en attente. Vérifie que le compte démo est ouvert dans MT5.");
        }
      } catch {
        if (!controller.signal.aborted) setMessage("Lecture indisponible. Nouvelle tentative dans 30 secondes.");
      }
      if (!controller.signal.aborted) timer = setTimeout(read, 30000);
    }
    void read();
    return () => { controller.abort(); clearTimeout(timer); };
  }, []);
  if (!message) return null;
  return <div className="ac-card p-4 flex flex-wrap items-center gap-3 text-[13px]">
    <strong>MT5 démo · Lecture seule</strong><span>{message}</span>
  </div>;
}

type TabKey = "pilote" | "radar" | "pipeline" | "charts" | "journal" | "news" | "alerts" | "paco" | "playbook" | "settings";

function formatEur(val: number): string {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(val);
}

function SidebarToggleSvg({ className = "size-[18px]" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <path d="M9 4v16" />
    </svg>
  );
}

function BrandMark() {
  return (
    <span className="inline-flex size-8 shrink-0 items-center justify-center">
      <BrandLogo className="size-8" />
    </span>
  );
}

function ParisClock() {
  const [clock, setClock] = useState<string>("");

  useEffect(() => {
    const update = () => {
      setClock(
        new Intl.DateTimeFormat("fr-FR", {
          timeZone: "Europe/Paris",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }).format(new Date())
      );
    };
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, []);

  return <span className="tabular-nums">{clock ? `${clock} Paris` : "Europe/Paris"}</span>;
}

export function DashboardApp({ initialData }: { initialData: DashboardData }) {
  const [data, setData] = useState<DashboardData>(initialData);
  const [tab, setTab] = useState<TabKey>("pilote");
  const [journalSubTab, setJournalSubTab] = useState<"trades" | "stats">("trades");
  const [collapsed, setCollapsed] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("light");
  const [chartsMounted, setChartsMounted] = useState(false);
  const [pacoMounted, setPacoMounted] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [pacoDraft, setPacoDraft] = useState<PacoDraftPayload | null>(null);
  const [alertDraft, setAlertDraft] = useState<AlertDraftPayload | null>(null);
  const [showRiskTables, setShowRiskTables] = useState(false);
  const [openDetailsOppId, setOpenDetailsOppId] = useState<number | null>(null);
  const [openChartOppId, setOpenChartOppId] = useState<number | null>(
    initialData.opportunities[0]?.id ?? null
  );
  const [studioOpp, setStudioOpp] = useState<OpportunityRow | null>(null);
  const [studioChecklist, setStudioChecklist] = useState<boolean[]>(() => CHECKLIST_12_ITEMS.map(() => false));
  const [studioImg, setStudioImg] = useState<string | null>(null);
  const [studioTvUrl, setStudioTvUrl] = useState<string>("");
  const [studioNews, setStudioNews] = useState<string>("");
  const [studioNote, setStudioNote] = useState<string>("");
  const [lightboxImg, setLightboxImg] = useState<{ title: string; src: string } | null>(null);
  const [phaseFilter, setPhaseFilter] = useState<string>("Actives");
  const [expandedTradeId, setExpandedTradeId] = useState<number | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [mt5Accounts, setMt5Accounts] = useState<Mt5AccountRow[]>([]);
  const [selectedMt5Id, setSelectedMt5Id] = useState<string>("");
  const [mt5AccountForm, setMt5AccountForm] = useState({ label: "", login: "", server: "", password: "" });
  const [orderDraft, setOrderDraft] = useState<{
    tradeId: number;
    pair: string;
    direction: "Achat" | "Vente";
    lotSize: number;
    stopLoss: number;
    takeProfit: number;
  } | null>(null);
  const [orderAccountId, setOrderAccountId] = useState("");

  const [capitalInput, setCapitalInput] = useState<string>(String(initialData.settings.initial_capital));
  const [accountNameInput, setAccountNameInput] = useState<string>(initialData.settings.account_name);
  const [baseRiskInput, setBaseRiskInput] = useState<string>(String(initialData.settings.base_risk_pct));
  const [scanHoursInput, setScanHoursInput] = useState<string>(String(initialData.settings.scan_interval_hours));
  const [weeklyQuotaInput, setWeeklyQuotaInput] = useState<string>(String(initialData.settings.weekly_quota));
  const [emailInput, setEmailInput] = useState<string>(initialData.settings.alert_email);
  const [pwCurrent, setPwCurrent] = useState("");
  const [pwNew, setPwNew] = useState("");
  const [pwConfirm, setPwConfirm] = useState("");
  const [showPw, setShowPw] = useState(false);

  const changeDashboardPassword = async () => {
    if (!pwCurrent || !pwNew || !pwConfirm) {
      notify("err", "Remplis tous les champs de mot de passe.");
      return;
    }
    if (pwNew.length < 8) {
      notify("err", "Le nouveau mot de passe doit contenir au moins 8 caractères.");
      return;
    }
    if (pwNew !== pwConfirm) {
      notify("err", "La confirmation ne correspond pas au nouveau mot de passe.");
      return;
    }
    setBusy("password-change");
    try {
      const res = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: pwCurrent,
          newPassword: pwNew,
          confirmPassword: pwConfirm,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Modification impossible.");
      setPwCurrent("");
      setPwNew("");
      setPwConfirm("");
      notify("ok", "Mot de passe du Dashboard mis à jour avec succès.");
    } catch (e) {
      notify("err", e instanceof Error ? e.message : "Erreur lors de la modification.");
    } finally {
      setBusy(null);
    }
  };

  const [showNewTrade, setShowNewTrade] = useState(false);
  const [newTradePair, setNewTradePair] = useState<string>("USD/CAD");
  const [newTradeTf, setNewTradeTf] = useState<string>("M30");
  const [newTradeDir, setNewTradeDir] = useState<"Achat" | "Vente">("Vente");
  const [newTradeS2, setNewTradeS2] = useState<string>("Consolidation");
  const [newTradeFound, setNewTradeFound] = useState<string>("Structure détachée");
  const [newTradeEntryType, setNewTradeEntryType] = useState<"Cassure directe" | "Pullback">("Cassure directe");
  const [newTradeStatus, setNewTradeStatus] = useState<"Observation" | "En cours" | "Take profit">("En cours");
  const [newTradeEntryPrice, setNewTradeEntryPrice] = useState<string>("");
  const [newTradeStopLoss, setNewTradeStopLoss] = useState<string>("");
  const [newTradeTakeProfit, setNewTradeTakeProfit] = useState<string>("");
  const [newTradeImg, setNewTradeImg] = useState<string | null>(null);
  const [tradeStatusFilter, setTradeStatusFilter] = useState<"Tous" | "En cours" | "Observation" | "Clôturés">("Tous");
  const [tradeLevelsDraft, setTradeLevelsDraft] = useState<Record<number, { entry: string; sl: string; tp: string }>>({});
  const [chartPair, setChartPair] = useState<string>(initialData.opportunities[0]?.pair || "EUR/USD");
  const [chartTf, setChartTf] = useState<string>(initialData.opportunities[0]?.timeframe || "H1");
  const [ecoEvents, setEcoEvents] = useState<
    Array<{
      id: string;
      title: string;
      titleFr?: string;
      currency: string;
      date: string;
      impact: "High" | "Medium" | "Low" | "Holiday";
      isDsCritical: boolean;
    }>
  >([]);
  const [ecoLoaded, setEcoLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/news", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!active || !json) return;
        if (Array.isArray(json.events)) setEcoEvents(json.events);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setEcoLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const getAutoNewsForPair = (pair: string) => {
    const parts = pair
      .toUpperCase()
      .split("/")
      .map((s) => s.trim())
      .filter(Boolean);
    const now = Date.now();
    const minTs = now - 2 * 60 * 60 * 1000;
    const maxTs = now + 7 * 24 * 60 * 60 * 1000;
    return ecoEvents
      .filter((ev) => {
        if (!parts.includes(ev.currency.toUpperCase())) return false;
        if (!ev.isDsCritical && ev.impact !== "High") return false;
        const ts = Date.parse(ev.date);
        return Number.isFinite(ts) && ts >= minTs && ts <= maxTs;
      })
      .sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
  };

  const formatEcoShortTime = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleString("fr-FR", {
      timeZone: "Europe/Paris",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const autoNewsByPair = useMemo(() => {
    const map: Record<string, string> = {};
    for (const opp of data.opportunities) {
      if (map[opp.pair] !== undefined) continue;
      const matches = getAutoNewsForPair(opp.pair);
      if (matches.length > 0) {
        const first = matches[0];
        map[opp.pair] = `${first.currency} · ${first.titleFr || first.title} (${formatEcoShortTime(first.date)})`;
      }
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ecoEvents, data.opportunities]);

  useEffect(() => {
    const attr = document.documentElement.getAttribute("data-theme");
    if (attr === "light" || attr === "dark") setTheme(attr);
  }, []);

  useEffect(() => {
    if (tab === "charts" && !chartsMounted) setChartsMounted(true);
    if (tab === "paco" && !pacoMounted) setPacoMounted(true);
  }, [tab, chartsMounted, pacoMounted]);

  const applyTheme = (next: "dark" | "light") => {
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("ds-theme", next);
    } catch {
      // Ignore storage errors in private browsing
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        setCollapsed((prev) => !prev);
      }
      if (e.key === "Escape") {
        setNotifOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const notify = (type: "ok" | "err", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const askPaco = (payload: PacoDraftPayload) => {
    setPacoDraft(payload);
    setTab("paco");
  };

  const handleLogout = async () => {
    setBusy("logout");
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.assign("/login");
    }
  };

  const openChartTab = (pair: string, timeframe: string) => {
    setChartPair(pair);
    setChartTf(timeframe);
    setTab("charts");
  };

  const loadMt5Accounts = async () => {
    const res = await fetch("/api/mt5/accounts", { cache: "no-store" });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || "Comptes MT5 indisponibles.");
    const accounts = (Array.isArray(json.accounts) ? json.accounts : []) as Mt5AccountRow[];
    setMt5Accounts(accounts);
    return accounts;
  };

  useEffect(() => {
    void loadMt5Accounts().catch(() => undefined);
    const id = window.setInterval(() => {
      void loadMt5Accounts().catch(() => undefined);
    }, 30000);
    return () => window.clearInterval(id);
  }, []);

  const saveMt5Account = async () => {
    setBusy("mt5-account-save");
    try {
      const res = await fetch("/api/mt5/accounts", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mt5AccountForm),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Enregistrement du compte MT5 impossible.");
      setMt5AccountForm({ label: "", login: "", server: "", password: "" });
      await loadMt5Accounts();
      notify("ok", "Compte enregistré. Lance son test de connexion.");
    } catch (e) {
      notify("err", e instanceof Error ? e.message : "Erreur d'enregistrement MT5.");
    } finally {
      setBusy(null);
    }
  };

  const testMt5Account = async (id: number) => {
    setBusy(`mt5-test-${id}`);
    try {
      const res = await fetch("/api/mt5/accounts/test", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ account_id: id }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Test MT5 impossible.");
      for (let attempt = 0; attempt < 60; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        const accounts = await loadMt5Accounts();
        const result = accounts.find((row) => row.id === id);
        if (result && result.connection_status !== "pending") {
          if (result.connection_status === "connected") notify("ok", `Connexion vérifiée : ${result.login} · ${result.server}.`);
          else notify("err", result.connection_message || "Connexion MT5 refusée.");
          return;
        }
      }
      notify("err", "Le worker n'a pas répondu. Vérifie qu'il tourne dans Coolify.");
    } catch (e) {
      notify("err", e instanceof Error ? e.message : "Erreur de test MT5.");
    } finally {
      setBusy(null);
    }
  };

  const chooseMt5ScanAccount = async (id: number) => {
    try {
      const res = await fetch("/api/mt5/accounts", {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ account_id: id }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Sélection du compte de scan impossible.");
      await loadMt5Accounts();
      notify("ok", "Compte choisi pour les scans.");
    } catch (e) {
      notify("err", e instanceof Error ? e.message : "Erreur de sélection.");
    }
  };

  const removeMt5Account = async (account: Mt5AccountRow) => {
    if (!window.confirm(`Retirer ${account.label} (${account.login} · ${account.server}) du SaaS ?`)) return;
    try {
      const res = await fetch(`/api/mt5/accounts?id=${account.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Retrait du compte impossible.");
      await loadMt5Accounts();
      notify("ok", "Compte MT5 retiré.");
    } catch (e) {
      notify("err", e instanceof Error ? e.message : "Erreur de retrait.");
    }
  };

  const refresh = async () => {
    setBusy("refresh");
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Erreur de rafraîchissement");
      setData(json);
      setCapitalInput(String(json.settings.initial_capital));
    } catch (e) {
      notify("err", e instanceof Error ? e.message : "Erreur réseau");
    } finally {
      setBusy(null);
    }
  };

  const updateSettings = async (patch: Record<string, unknown>, successMsg: string) => {
    setBusy("settings");
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Erreur de sauvegarde");
      await refresh();
      notify("ok", successMsg);
    } catch (e) {
      notify("err", e instanceof Error ? e.message : "Erreur");
    } finally {
      setBusy(null);
    }
  };

  const takeOpportunity = async (opp: OpportunityRow, extra?: { checklist?: boolean[]; imgEntry?: string | null; noteEntry?: string }) => {
    setBusy(`take-${opp.id}`);
    try {
      const { lotSize } = estimateLotSize(opp.pair, opp.entry_price, opp.stop_loss, data.risk.currentRiskAmount);
      const res = await fetch("/api/trades", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          opportunity_id: opp.id,
          title: `${opp.pair} · ${opp.direction} ${opp.timeframe}`,
          pair: opp.pair,
          timeframe: opp.timeframe,
          direction: opp.direction,
          structure_1: opp.direction === "Vente" ? "Tendance haussière" : "Tendance baissière",
          structure_2: opp.s2_type || "Consolidation",
          foundation: opp.foundation,
          entry_type: "Cassure directe",
          swap_status: opp.swap_status,
          plan_respected: "Conforme",
          lot_size: lotSize,
          entry_price: opp.entry_price,
          stop_loss: opp.stop_loss,
          take_profit: opp.take_profit,
          status: "En cours",
          checklist_json: extra?.checklist,
          img_entry: extra?.imgEntry ?? null,
          notes_entry: extra?.noteEntry ?? opp.trigger_condition,
          notes_management: opp.management_zones,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Erreur lors de l'enregistrement");
      setStudioOpp(null);
      await refresh();
      setExpandedTradeId(json.trade.id);
      setJournalSubTab("trades");
      setTab("journal");
      notify("ok", `${opp.pair} validé et ajouté au Journal (lot ${lotSize}).`);
    } catch (e) {
      notify("err", e instanceof Error ? e.message : "Erreur");
    } finally {
      setBusy(null);
    }
  };

  const pasteImageFromClipboard = async (onImage: (dataUrl: string, file?: File) => void) => {
    try {
      if (!navigator.clipboard?.read) {
        notify("err", "Utilise Ctrl+V directement dans le formulaire pour coller ta capture.");
        return;
      }
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const imgType = item.types.find((t) => t.startsWith("image/"));
        if (imgType) {
          const blob = await item.getType(imgType);
          const file = new File([blob], "capture.png", { type: imgType });
          const reader = new FileReader();
          reader.onload = () => onImage(String(reader.result), file);
          reader.readAsDataURL(blob);
          return;
        }
      }
      notify("err", "Aucune image dans ton presse-papiers. Fais d'abord une capture (Win+Shift+S ou Copier sur TradingView).");
    } catch {
      notify("err", "Autorise l'accès au presse-papiers ou appuie directement sur Ctrl+V.");
    }
  };

  const createManualTrade = async () => {
    setBusy("create-trade");
    try {
      const entryNum = newTradeEntryPrice.trim() ? Number(newTradeEntryPrice.replace(",", ".")) : null;
      const slNum = newTradeStopLoss.trim() ? Number(newTradeStopLoss.replace(",", ".")) : null;
      const tpNum = newTradeTakeProfit.trim() ? Number(newTradeTakeProfit.replace(",", ".")) : null;
      const calc =
        entryNum && slNum && entryNum !== slNum
          ? estimateLotSize(newTradePair, entryNum, slNum, data.risk.currentRiskAmount)
          : null;

      const res = await fetch("/api/trades", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pair: newTradePair,
          timeframe: newTradeTf,
          direction: newTradeDir,
          structure_1: newTradeDir === "Vente" ? "Tendance haussière" : "Tendance baissière",
          structure_2: newTradeS2,
          foundation: newTradeFound,
          entry_type: newTradeEntryType,
          entry_price: entryNum,
          stop_loss: slNum,
          take_profit: tpNum,
          lot_size: calc?.lotSize ?? null,
          img_entry: newTradeImg,
          status: newTradeStatus,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Erreur");
      setShowNewTrade(false);
      setNewTradeImg(null);
      setNewTradeEntryPrice("");
      setNewTradeStopLoss("");
      setNewTradeTakeProfit("");
      setNewTradeStatus("En cours");
      await refresh();
      setExpandedTradeId(json.trade.id);
      notify("ok", "Fiche trade créée.");
    } catch (e) {
      notify("err", e instanceof Error ? e.message : "Erreur");
    } finally {
      setBusy(null);
    }
  };

  const patchTrade = async (id: number, patch: Record<string, unknown>, msg?: string) => {
    setBusy(`trade-${id}`);
    try {
      const res = await fetch("/api/trades", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...patch }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Erreur");
      await refresh();
      if (msg) notify("ok", msg);
    } catch (e) {
      notify("err", e instanceof Error ? e.message : "Erreur");
    } finally {
      setBusy(null);
    }
  };

  const deleteOpportunity = async (opp: OpportunityRow) => {
    if (!window.confirm(`Supprimer définitivement l'opportunité ${opp.pair} (${opp.timeframe}) du Pipeline ?`)) return;
    setBusy(`del-opp-${opp.id}`);
    try {
      const res = await fetch(`/api/opportunities?id=${opp.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Impossible de supprimer l'opportunité.");
      await refresh();
      notify("ok", `${opp.pair} (${opp.timeframe}) retirée du Pipeline.`);
    } catch (e) {
      notify("err", e instanceof Error ? e.message : "Erreur de suppression");
    } finally {
      setBusy(null);
    }
  };

  const deleteTrade = async (id: number) => {
    setBusy(`del-${id}`);
    try {
      await fetch(`/api/trades?id=${id}`, { method: "DELETE" });
      await refresh();
      notify("ok", "Trade supprimé.");
    } finally {
      setBusy(null);
    }
  };

  const sendAlertEmail = async (type: "sunday_briefing" | "opportunity", opportunityId?: number) => {
    setBusy(opportunityId ? `mail-${opportunityId}` : "mail-briefing");
    try {
      const res = await fetch("/api/alerts/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, opportunity_id: opportunityId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Erreur d'envoi Resend");
      await refresh();
      notify("ok", `Email envoyé à ${data.settings.alert_email}.`);
    } catch (e) {
      notify("err", e instanceof Error ? e.message : "Configure RESEND_API_KEY dans les variables d'environnement.");
    } finally {
      setBusy(null);
    }
  };

  const compressImageFile = (file: File, onDone: (dataUrl: string) => void) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 1280;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        onDone(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleImageUpload = async (
    tradeId: number,
    field: "img_entry" | "img_management" | "img_exit",
    file: File
  ) => {
    compressImageFile(file, (dataUrl) => {
      patchTrade(tradeId, { [field]: dataUrl }, "Capture graphique enregistrée.");
    });
  };

  const openAnalysisStudio = async (opp: OpportunityRow) => {
    setStudioOpp(opp);
    setStudioChecklist(CHECKLIST_12_ITEMS.map(() => false));
    setStudioImg(opp.analysis_img ?? null);
    setStudioTvUrl(opp.tv_chart_url ?? "");
    setStudioNews(opp.news_warning ?? "");
    setStudioNote(opp.comment || opp.trigger_condition || "");
    if (opp.phase !== "En consultation" && opp.phase !== "En cours") {
      await fetch("/api/opportunities", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: opp.id, phase: "En consultation" }),
      });
      await refresh();
    }
  };

  const patchOpportunity = async (id: number, patch: Record<string, unknown>, msg?: string) => {
    setBusy(`opp-${id}`);
    try {
      const res = await fetch("/api/opportunities", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...patch }),
      });
      if (!res.ok) throw new Error("Erreur de sauvegarde");
      await refresh();
      if (msg) notify("ok", msg);
    } catch (e) {
      notify("err", e instanceof Error ? e.message : "Erreur");
    } finally {
      setBusy(null);
    }
  };

  const sendOrderToMt5 = (params: {
    tradeId?: number;
    pair: string;
    direction: "Achat" | "Vente";
    lotSize: number;
    stopLoss?: number | null;
    takeProfit?: number | null;
  }) => {
    if (!params.tradeId || params.stopLoss == null || params.takeProfit == null) return;
    const connectedAccounts = mt5Accounts.filter((account) => account.connection_status === "connected");
    if (!connectedAccounts.length) {
      notify("err", "Ajoute puis teste un compte MT5 dans Paramètres avant d'envoyer un ordre.");
      setTab("settings");
      return;
    }
    setOrderAccountId(String(connectedAccounts[0].id));
    setOrderDraft({
      tradeId: params.tradeId, pair: params.pair, direction: params.direction,
      lotSize: params.lotSize, stopLoss: params.stopLoss, takeProfit: params.takeProfit,
    });
  };

  const confirmOrderToMt5 = async () => {
    if (!orderDraft) return;
    const account = mt5Accounts.find((row) => String(row.id) === String(orderAccountId) && row.connection_status === "connected");
    if (!account) { notify("err", "Choisis un compte MT5 connecté."); return; }
    const confirmed = window.confirm(
      `CONFIRMATION FINALE — ${account.label}\nLogin : ${account.login}\nServeur : ${account.server}\nCompte : ${account.account_mode === "real" ? "RÉEL" : account.account_mode === "contest" ? "CONTEST" : "DÉMO"}\n\n${orderDraft.direction} ${orderDraft.pair}\nLot : ${orderDraft.lotSize}\nSL : ${orderDraft.stopLoss}\nTP : ${orderDraft.takeProfit}\n\nCette action transmettra un ordre à MT5.`
    );
    if (!confirmed) return;
    const params = orderDraft;
    setOrderDraft(null);
    setBusy(`mt5-${params.tradeId ?? params.pair}`);
    try {
      const res = await fetch("/api/mt5/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          trade_id: Number(params.tradeId),
          mt5_account_id: Number(account.id),
          pair: params.pair,
          direction: params.direction,
          lot_size: Number(params.lotSize),
          stop_loss: Number(params.stopLoss),
          take_profit: Number(params.takeProfit),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Erreur d'envoi MT5");
      const orderId = Number(json.order?.id);
      if (!Number.isSafeInteger(orderId) || orderId <= 0) throw new Error("Réponse MT5 invalide");
      notify("ok", `Ordre #${orderId} transmis au Worker MT5 — attente de confirmation…`);
      for (let attempt = 0; attempt < 60; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        const statusResponse = await fetch(`/api/mt5/orders?id=${orderId}`);
        const statusJson = await statusResponse.json();
        if (!statusResponse.ok) throw new Error(statusJson.error || "Statut MT5 indisponible");
        const status = statusJson.order?.status;
        if (status === "executed") {
          notify("ok", `Ordre exécuté sur MT5 · Ticket ${statusJson.order.mt5_ticket}.`);
          return;
        }
        if (status === "failed" || status === "cancelled") throw new Error(statusJson.order.error_message || "Ordre MT5 refusé.");
      }
      const cancellation = await fetch(`/api/mt5/orders?id=${orderId}`, { method: "DELETE" });
      if (cancellation.ok) {
        notify("err", "Worker MT5 indisponible : la demande a été annulée, aucun ordre n’a été envoyé.");
        return;
      }
      const latestResponse = await fetch(`/api/mt5/orders?id=${orderId}`);
      const latestJson = await latestResponse.json();
      if (latestJson.order?.status === "executed") {
        notify("ok", `Ordre exécuté sur MT5 · Ticket ${latestJson.order.mt5_ticket}.`);
      } else {
        notify("err", "MT5 a commencé à traiter l’ordre. Vérifie MT5 avant de cliquer à nouveau.");
      }
    } catch (e) {
      notify("err", e instanceof Error ? e.message : "Erreur MT5");
    } finally {
      await refresh();
      setBusy(null);
    }
  };

  const runMt5PositionAction = async (
    trade: TradeRow,
    actionType: "modify_sltp" | "close",
    levels?: { sl: number; tp: number }
  ) => {
    if (!trade.mt5_ticket) return;
    const summary =
      actionType === "modify_sltp"
        ? `CONFIRMATION MODIFICATION SL/TP SUR MT5\n\nPosition : #${trade.mt5_ticket} (${trade.pair} ${trade.direction})\nNouveau SL : ${levels?.sl}\nNouveau TP : ${levels?.tp}\n\nConfirmer la modification sur MetaTrader 5 et dans le Journal ?`
        : `CONFIRMATION CLÔTURE SUR MT5\n\nPosition : #${trade.mt5_ticket} (${trade.pair} ${trade.direction} · Lot ${trade.lot_size ?? "?"})\n\nCette action va clôturer la position au marché sur MetaTrader 5 et enregistrer automatiquement le résultat réel dans ton Journal.`;
    if (!window.confirm(summary)) return;

    setBusy(`mt5-act-${trade.id}`);
    try {
      const res = await fetch("/api/mt5/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action_type: actionType,
          trade_id: trade.id,
          stop_loss: levels?.sl,
          take_profit: levels?.tp,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Erreur d'action MT5");
      const orderId = Number(json.order?.id);
      if (!Number.isSafeInteger(orderId) || orderId <= 0) throw new Error("Réponse MT5 invalide");

      for (let attempt = 0; attempt < 45; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        const statusRes = await fetch(`/api/mt5/orders?id=${orderId}`);
        const statusJson = await statusRes.json();
        if (!statusRes.ok) throw new Error(statusJson.error || "Statut MT5 indisponible");
        const st = statusJson.order?.status;
        if (st === "executed") {
          if (actionType === "modify_sltp") {
            notify("ok", `SL/TP appliqués sur MT5 (#${trade.mt5_ticket}) et synchronisés dans le Journal.`);
          } else {
            const p = statusJson.order?.closed_profit_eur;
            notify(
              "ok",
              `Position #${trade.mt5_ticket} clôturée sur MT5${p != null ? ` (${Number(p) >= 0 ? "+" : ""}${Number(p).toFixed(2)} €)` : ""} et enregistrée dans le Journal.`
            );
          }
          return;
        }
        if (st === "failed" || st === "cancelled") {
          throw new Error(statusJson.order?.error_message || "Action MT5 refusée.");
        }
      }
      await fetch(`/api/mt5/orders?id=${orderId}`, { method: "DELETE" });
      notify("err", "Le worker MT5 n'a pas répondu à temps. Vérifie son statut sur Coolify.");
    } catch (e) {
      notify("err", e instanceof Error ? e.message : "Erreur d'action MT5");
    } finally {
      await refresh();
      setBusy(null);
    }
  };

  const copyForMt5Mobile = async (pair: string, direction: string, lot: number | null, sl: number | null, tp: number | null) => {
    const text = `${pair} | ${direction} | Lot: ${lot ?? "—"} | SL: ${sl ?? "—"} | TP: ${tp ?? "—"}`;
    await navigator.clipboard.writeText(text);
    notify("ok", "Paramètres MT5 copiés — prêts à coller sur ton téléphone.");
  };

  const updateOppPhase = async (id: number, phase: OpportunityRow["phase"], msg: string) => {
    await patchOpportunity(id, { phase }, msg);
  };

  const filteredOpps = useMemo(() => {
    const pipelineOnly = data.opportunities.filter(
      (o) => o.phase === "Construction" || o.phase === "Surveillance" || o.phase === "En consultation"
    );
    if (phaseFilter === "Actives") return pipelineOnly;
    if (phaseFilter === "Construction") {
      return pipelineOnly.filter((o) => o.phase === "Construction" || o.phase === "En consultation");
    }
    if (phaseFilter === "Surveillance") {
      return pipelineOnly.filter((o) => o.phase === "Surveillance");
    }
    return pipelineOnly;
  }, [data.opportunities, phaseFilter]);

  const { settings, risk } = data;
  const activeOppCount = data.opportunities.filter(
    (o) => o.phase === "Surveillance" || o.phase === "Construction" || o.phase === "En consultation"
  ).length;

  const navItems: { key: TabKey; label: string; icon: (props: NavIconProps) => React.ReactNode; badge?: string; badgeTone?: "green" | "neutral" }[] = [
    { key: "pilote", label: "Dashboard", icon: DashboardNavIcon },
    { key: "radar", label: "Radar 28 FX", icon: RadarNavIcon, badge: String(activeOppCount), badgeTone: "green" },
    { key: "pipeline", label: "Pipeline", icon: PipelineNavIcon, badge: String(activeOppCount), badgeTone: "neutral" },
    { key: "charts", label: "Graphiques", icon: ChartsNavIcon },
    { key: "journal", label: "Journal", icon: JournalNavIcon, badge: String(data.trades.length), badgeTone: "neutral" },
    { key: "news", label: "Annonces", icon: NewsNavIcon },
    { key: "alerts", label: "Alertes", icon: AlertsNavIcon },
    { key: "paco", label: "Paco", icon: PacoNavIcon, badge: "LIVE", badgeTone: "green" },
    { key: "playbook", label: "Méthode", icon: PlaybookNavIcon },
    { key: "settings", label: "Paramètres", icon: SettingsNavIcon },
  ];

  const tabMeta: Record<TabKey, { title: string; subtitle: string }> = {
    pilote: {
      title: "Vue d’ensemble",
      subtitle: `${settings.account_name} · ${formatEur(risk.initialCapital)} · M30 / H1 / H2 prioritaires`,
    },
    radar: {
      title: "Radar 28 FX",
      subtitle: "Hiérarchisation par fiabilité Double Structure (Priorité A → C) · Synchronisé en 1 clic avec le Pipeline",
    },
    pipeline: {
      title: "Pipeline",
      subtitle: `Scan MT5 toutes les ${settings.scan_interval_hours} h · Palier actif ${risk.currentRiskPct} % (${formatEur(risk.currentRiskAmount)})`,
    },
    charts: {
      title: "Graphiques",
      subtitle: "Analyse temps réel des 28 paires Forex · M30 / H1 / H2 / H4 · EMA 100",
    },
    journal: {
      title: "Journal & Statistiques",
      subtitle: "Suivi des positions, checklist 12 points et récolte de données automatique",
    },
    news: {
      title: "Annonces & Actualités",
      subtitle: "Calendrier économique Forex H24 (NFP, CPI, FOMC, taux) et actualités géopolitiques",
    },
    alerts: {
      title: "Alertes de prix H24",
      subtitle: "Conditions de prix, Break-Even et suivi SL/TP surveillés en direct par le Worker MT5",
    },
    paco: {
      title: "Paco",
      subtitle: "Copilote IA Double Structure · Analyse de graphiques et mémoire stratégique évolutive",
    },
    playbook: {
      title: "Méthode Double Structure",
      subtitle: "Référentiel visuel complet : 3 pivots Dow, 2 Fondations, Entrées vs Pièges, Trade & Money Management",
    },
    settings: {
      title: "Paramètres",
      subtitle: `Capital dynamique, fréquence de scan et alertes Resend (${settings.alert_email})`,
    },
  };

  const renderSidebar = () => {
    const isCollapsed = collapsed;
    return (
      <div className="flex h-full flex-col bg-[var(--sidebar)] font-sans select-none">
        <div
          className={`flex h-14 shrink-0 items-center border-b border-[var(--border)] px-3 ${
            isCollapsed ? "justify-center" : "justify-between"
          }`}
        >
          {!isCollapsed && (
            <button
              type="button"
              onClick={() => setTab("pilote")}
              className="flex h-9 items-center gap-2.5 rounded-lg px-2 text-left transition-colors hover:bg-[var(--surface-hover)] cursor-pointer"
            >
              <BrandMark />
              <span className="text-[14.5px] font-semibold tracking-[-0.025em] text-[var(--foreground)]">
                Double Structure
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            title={isCollapsed ? "Ouvrir (Ctrl+B)" : "Réduire (Ctrl+B)"}
            className={
              isCollapsed
                ? "group relative inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-xl text-[var(--foreground)] transition-colors hover:bg-[var(--surface-hover)]"
                : "inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
            }
          >
            {isCollapsed ? (
              <>
                <span className="inline-flex items-center justify-center transition-opacity duration-150 group-hover:opacity-0">
                  <BrandMark />
                </span>
                <span className="pointer-events-none absolute inset-0 inline-flex items-center justify-center text-[var(--text-secondary)] opacity-0 transition-opacity duration-150 group-hover:opacity-100">
                  <SidebarToggleSvg className="size-[18px]" />
                </span>
              </>
            ) : (
              <SidebarToggleSvg className="size-[18px]" />
            )}
          </button>
        </div>

        {/* Clean Minimal Navigation (FXED Terminal Sections) */}
        <nav aria-label="Navigation principale" className="flex-1 overflow-y-auto px-3 pt-4 pb-4 space-y-4">
          <div className="space-y-1">
            {!isCollapsed && (
              <p className="px-3 pb-1 text-[12px] font-medium text-[var(--text-muted)]">
                Espace de trading
              </p>
            )}
            <ul className="space-y-1">
              {navItems.slice(0, 7).map((item) => {
                const Icon = item.icon;
                const isActive = tab === item.key;
                return (
                  <li key={item.key}>
                    <button
                      type="button"
                      onClick={() => setTab(item.key)}
                      title={item.label}
                      className={`flex w-full items-center rounded-[12px] text-[13.5px] leading-[20px] transition-colors cursor-pointer ${
                        isCollapsed ? "h-10 justify-center px-0" : "h-10 justify-between px-3"
                      } ${
                        isActive
                          ? "bg-[var(--surface-inset)] font-semibold text-[var(--foreground)]"
                          : "font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <Icon active={isActive} />
                        {!isCollapsed && <span className="truncate">{item.label}</span>}
                      </span>
                      {!isCollapsed && item.badge !== undefined && (
                        <span
                          className={`ml-2 inline-flex h-[20px] items-center rounded-[5px] px-1.5 text-[11px] font-medium font-mono tabular-nums ${
                            item.badgeTone === "green" && Number(item.badge) > 0
                              ? "pill-active"
                              : "bg-[var(--surface-inset)] text-[var(--text-secondary)]"
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="space-y-1">
            {!isCollapsed && (
              <p className="px-3 pb-1 text-[12px] font-medium text-[var(--text-muted)]">
                Copilote IA
              </p>
            )}
            <ul className="space-y-1">
              {navItems.filter((i) => i.key === "paco").map((item) => {
                const Icon = item.icon;
                const isActive = tab === item.key;
                return (
                  <li key={item.key}>
                    <button
                      type="button"
                      onClick={() => setTab(item.key)}
                      title={item.label}
                      className={`flex w-full items-center rounded-[12px] text-[13.5px] leading-[20px] transition-colors cursor-pointer ${
                        isCollapsed ? "h-10 justify-center px-0" : "h-10 justify-between px-3"
                      } ${
                        isActive
                          ? "bg-[var(--surface-inset)] font-semibold text-[var(--foreground)]"
                          : "font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <Icon active={isActive} />
                        {!isCollapsed && <span className="truncate">{item.label}</span>}
                      </span>
                      {!isCollapsed && item.badge && (
                        <span className="ml-2 inline-flex h-[18px] items-center rounded-[4px] px-1.5 text-[10px] font-mono pill-active">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="space-y-1">
            {!isCollapsed && (
              <p className="px-3 pb-1 text-[12px] font-medium text-[var(--text-muted)]">
                Gestion &amp; méthode
              </p>
            )}
            <ul className="space-y-1">
              {navItems.filter((i) => i.key === "playbook" || i.key === "settings").map((item) => {
                const Icon = item.icon;
                const isActive = tab === item.key;
                return (
                  <li key={item.key}>
                    <button
                      type="button"
                      onClick={() => setTab(item.key)}
                      title={item.label}
                      className={`flex w-full items-center rounded-[12px] text-[13.5px] leading-[20px] transition-colors cursor-pointer ${
                        isCollapsed ? "h-10 justify-center px-0" : "h-10 justify-between px-3"
                      } ${
                        isActive
                          ? "bg-[var(--surface-inset)] font-semibold text-[var(--foreground)]"
                          : "font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <Icon active={isActive} />
                        {!isCollapsed && <span className="truncate">{item.label}</span>}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </nav>

        {/* Minimal Footer */}
        {!isCollapsed && (
          <div className="p-3 border-t border-[var(--border)] space-y-2">
            <div className="flex items-center justify-between px-2 text-[12px] text-[var(--text-muted)]">
              <span>Palier {risk.currentRiskPct} %</span>
              <span className="font-mono font-medium text-[var(--foreground)]">{formatEur(risk.currentRiskAmount)}</span>
            </div>
            <button
              type="button"
              onClick={() => sendAlertEmail("sunday_briefing")}
              disabled={busy === "mail-briefing"}
              className="btn-jade w-full inline-flex items-center justify-center gap-1.5 h-9 px-3 text-[13px] font-medium disabled:opacity-50 cursor-pointer"
            >
              <Mail className="size-4" />
              {busy === "mail-briefing" ? "Envoi..." : "Briefing email"}
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              disabled={busy === "logout"}
              className="w-full inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-[9px] text-[12.5px] font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--danger)] transition disabled:opacity-50 cursor-pointer"
            >
              <LogOut className="size-3.5" />
              {busy === "logout" ? "Déconnexion…" : "Se déconnecter"}
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[var(--background)] flex">
      <aside
        className={`hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 border-r border-[var(--border)] bg-[var(--sidebar)] z-30 transition-[width] duration-200 ${
          collapsed ? "lg:w-[72px]" : "lg:w-64"
        }`}
      >
        {renderSidebar()}
      </aside>

      <div
        className={`flex-1 min-w-0 flex flex-col transition-[padding] duration-200 ${
          collapsed ? "lg:pl-[72px]" : "lg:pl-64"
        }`}
      >
        {/* Clean Topbar */}
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--topbar)] px-4 sm:px-7">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setTab("pilote")}
              aria-label="Retour au Pilote Double Structure"
              className="lg:hidden inline-flex h-8 items-center gap-2 rounded-lg pr-1 text-left transition-colors hover:bg-[var(--surface-hover)] cursor-pointer shrink-0"
            >
              <BrandMark />
              <span className="text-[14px] font-semibold tracking-[-0.02em] text-[var(--foreground)]">
                Double Structure
              </span>
            </button>

            <span className="hidden sm:inline-flex lg:hidden items-center gap-1 h-8 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] text-[11.5px] text-[var(--text-secondary)] shrink-0">
              <span className="text-[var(--text-muted)]">Palier</span>
              <span className="font-mono font-medium text-[var(--foreground)]">{risk.currentRiskPct}%</span>
              <span className="text-[var(--text-muted)]">·</span>
              <span className="font-mono font-medium text-[var(--foreground)]">{formatEur(risk.currentRiskAmount)}</span>
            </span>

            {/* Compact Quota Stepper + Pause in Topbar */}
            <div className="hidden sm:inline-flex items-center rounded-lg border border-[var(--border)] bg-[var(--sidebar)] p-0.5 text-[12px]">
              <span className="px-2 text-[var(--text-muted)]">Semaine</span>
              <button
                type="button"
                aria-label="Diminuer le quota semaine"
                disabled={settings.weekly_quota <= 1}
                onClick={() => {
                  const next = Math.max(1, settings.weekly_quota - 1);
                  setWeeklyQuotaInput(String(next));
                  updateSettings({ weekly_quota: next }, `Objectif semaine : max ${next}.`);
                }}
                className="inline-flex size-6 items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)] disabled:opacity-35 cursor-pointer"
              >
                −
              </button>
              <span className="min-w-[26px] text-center font-mono font-semibold text-[var(--foreground)] tabular-nums">
                {settings.weekly_quota}
              </span>
              <button
                type="button"
                aria-label="Augmenter le quota semaine"
                disabled={settings.weekly_quota >= 50}
                onClick={() => {
                  const next = Math.min(50, settings.weekly_quota + 1);
                  setWeeklyQuotaInput(String(next));
                  updateSettings({ weekly_quota: next }, `Objectif semaine : max ${next}.`);
                }}
                className="inline-flex size-6 items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)] disabled:opacity-35 cursor-pointer"
              >
                +
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                updateSettings(
                  { paused_until_sunday: !settings.paused_until_sunday },
                  !settings.paused_until_sunday ? "Alertes en pause jusqu'à dimanche." : "Suivi réactivé."
                )
              }
              className={`hidden sm:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border text-[12px] font-medium transition cursor-pointer ${
                settings.paused_until_sunday
                  ? "bg-[var(--warning-bg)] border-[var(--warning-border)] text-[var(--warning)]"
                  : "btn-surface"
              }`}
            >
              {settings.paused_until_sunday ? (
                <>
                  <PlayCircle className="size-3.5" />
                  <span>Reprendre</span>
                </>
              ) : (
                <>
                  <PauseCircle className="size-3.5" />
                  <span className="hidden sm:inline">Stop jusqu&apos;à dimanche</span>
                </>
              )}
            </button>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={refresh}
              disabled={busy === "refresh"}
              title="Actualiser"
              className="hidden sm:inline-flex size-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] hover:bg-[var(--surface-hover)] cursor-pointer"
            >
              <RefreshCw className={`size-4 ${busy === "refresh" ? "animate-spin" : ""}`} />
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Notifications"
                className="relative inline-flex size-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] hover:bg-[var(--surface-hover)] cursor-pointer"
              >
                <Bell className="size-4" />
                {data.alertLogs.length > 0 && (
                  <span className="absolute -top-1 -right-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full border-[1.5px] border-white bg-[#DC2626] px-1 text-[10px] font-semibold leading-none text-white font-mono">
                    {Math.min(9, data.alertLogs.length)}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <button
                    type="button"
                    aria-label="Fermer les notifications"
                    onClick={() => setNotifOpen(false)}
                    className="fixed inset-0 z-20 cursor-default"
                  />
                  <div className="absolute right-0 mt-2.5 w-[360px] max-w-[calc(100vw-2rem)] rounded-[16px] border border-[var(--border)] bg-[var(--surface)] shadow-xs z-30 overflow-hidden">
                    <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-subtle)]">
                      <div className="flex items-center gap-2">
                        <Bell className="size-4 text-[var(--brand-primary)]" />
                        <span className="text-[13.5px] font-semibold text-[var(--foreground)]">Notifications</span>
                        {data.alertLogs.length > 0 && (
                          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--surface-inset)] px-1.5 text-[11px] font-mono font-medium text-[var(--text-secondary)]">
                            {data.alertLogs.length}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        aria-label="Fermer"
                        onClick={() => setNotifOpen(false)}
                        className="inline-flex size-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)] transition cursor-pointer"
                      >
                        <X className="size-4" />
                      </button>
                    </div>

                    <div className="max-h-72 overflow-y-auto divide-y divide-[var(--border-subtle)]">
                      {data.alertLogs.length === 0 ? (
                        <div className="px-4 py-8 text-center space-y-1">
                          <p className="text-[13px] font-medium text-[var(--foreground)]">Aucune notification</p>
                          <p className="text-[12px] text-[var(--text-muted)]">
                            Les alertes d&apos;opportunités et briefings hebdo apparaîtront ici.
                          </p>
                        </div>
                      ) : (
                        data.alertLogs.slice(0, 8).map((log) => (
                          <div
                            key={log.id}
                            className="flex items-start gap-3 px-4 py-3 hover:bg-[var(--surface-hover)] transition"
                          >
                            <span
                              className={`mt-1.5 size-2 shrink-0 rounded-full ${
                                log.status === "sent" ? "bg-[var(--success)]" : "bg-[var(--danger)]"
                              }`}
                            />
                            <div className="min-w-0 flex-1 space-y-1">
                              <p className="text-[12.5px] font-medium text-[var(--foreground)] leading-snug line-clamp-2">
                                {log.subject}
                              </p>
                              <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                                <span className="truncate">{new Date(log.created_at).toLocaleString("fr-FR")}</span>
                                <span
                                  className={`shrink-0 font-medium ${
                                    log.status === "sent" ? "text-[var(--success)]" : "text-[var(--danger)]"
                                  }`}
                                >
                                  {log.status === "sent" ? "Envoyé" : "Erreur"}
                                </span>
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-t border-[var(--border-subtle)] bg-[var(--surface-inset)]">
                      <button
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          void sendAlertEmail("sunday_briefing");
                        }}
                        disabled={busy === "mail-briefing"}
                        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--brand-text)] hover:underline disabled:opacity-50 cursor-pointer"
                      >
                        <Mail className="size-3.5" />
                        Envoyer le briefing
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          setTab("settings");
                        }}
                        className="text-[12px] font-medium text-[var(--text-secondary)] hover:text-[var(--foreground)] cursor-pointer"
                      >
                        Tout voir
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setTab("settings")}
              title="Comptes MT5"
              className="hidden md:inline-flex items-center gap-2 h-8 px-3 rounded-full border border-[var(--border)] bg-[var(--surface-inset)] text-[12px] font-mono text-[var(--foreground)] hover:border-[var(--border-control)] transition cursor-pointer"
            >
              <span
                className={`size-1.5 rounded-full ${
                  mt5Accounts.some((a) => a.connection_status === "connected")
                    ? "bg-[var(--brand-primary)]"
                    : "bg-[var(--text-muted)]"
                }`}
              />
              <span className="max-w-[140px] truncate">
                {(() => {
                  const scanAcc = mt5Accounts.find((a) => a.scan_enabled) ?? mt5Accounts[0];
                  return scanAcc ? `${scanAcc.label} · ${scanAcc.login}` : "MT5 à connecter";
                })()}
              </span>
            </button>

            {/* Compact single-button theme toggle on mobile, full pill on sm+ */}
            <button
              type="button"
              onClick={() => applyTheme(theme === "dark" ? "light" : "dark")}
              aria-label={theme === "dark" ? "Passer en mode clair" : "Passer en mode sombre"}
              title={theme === "dark" ? "Mode clair" : "Mode sombre"}
              className="sm:hidden inline-flex size-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] hover:bg-[var(--surface-hover)] cursor-pointer"
            >
              {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </button>

            <div
              role="group"
              aria-label="Thème d'affichage"
              className="hidden sm:inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--surface-inset)] p-0.5"
            >
              <button
                type="button"
                onClick={() => applyTheme("light")}
                aria-label="Mode clair"
                title="Mode clair"
                className={`inline-flex size-7 items-center justify-center rounded-full transition cursor-pointer ${
                  theme === "light" ? "pill-active" : "text-[var(--text-muted)] hover:text-[var(--foreground)]"
                }`}
              >
                <Sun className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={() => applyTheme("dark")}
                aria-label="Mode sombre"
                title="Mode sombre"
                className={`inline-flex size-7 items-center justify-center rounded-full transition cursor-pointer ${
                  theme === "dark" ? "pill-active" : "text-[var(--text-muted)] hover:text-[var(--foreground)]"
                }`}
              >
                <Moon className="size-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setTab("settings")}
              title="Paramètres"
              aria-label="Paramètres"
              className={`lg:hidden inline-flex size-8 items-center justify-center rounded-lg border cursor-pointer transition ${
                tab === "settings"
                  ? "border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--brand-text)]"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
              }`}
            >
              <SettingsNavIcon active={tab === "settings"} className="size-4" />
            </button>

            <button
              type="button"
              onClick={() => void handleLogout()}
              disabled={busy === "logout"}
              title="Se déconnecter"
              aria-label="Se déconnecter"
              className="lg:hidden inline-flex size-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--danger)] disabled:opacity-50 cursor-pointer"
            >
              <LogOut className="size-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-8 py-6 pb-24 lg:pb-14 space-y-6">
          <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
            <div>
              <h1 className="text-[var(--foreground)]">{tabMeta[tab].title}</h1>
              <p className="text-[13px] text-[var(--text-secondary)] mt-1">{tabMeta[tab].subtitle}</p>
            </div>
            {tab === "journal" && (
              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-0.5 text-[12.5px]">
                  <button
                    type="button"
                    onClick={() => setJournalSubTab("trades")}
                    className={`px-3 py-1.5 rounded-[7px] font-medium transition cursor-pointer ${
                      journalSubTab === "trades" ? "pill-active" : "text-[var(--text-secondary)] hover:text-[var(--foreground)]"
                    }`}
                  >
                    Trades ({data.trades.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setJournalSubTab("stats")}
                    className={`px-3 py-1.5 rounded-[7px] font-medium transition cursor-pointer ${
                      journalSubTab === "stats" ? "pill-active" : "text-[var(--text-secondary)] hover:text-[var(--foreground)]"
                    }`}
                  >
                    Statistiques
                  </button>
                </div>
                {journalSubTab === "trades" && (
                  <button
                    type="button"
                    onClick={() => setShowNewTrade((v) => !v)}
                    className="btn-jade inline-flex items-center gap-1.5 h-9 px-3.5 text-[13px] font-medium cursor-pointer"
                  >
                    <Plus className="size-4" />
                    Nouveau trade
                  </button>
                )}
              </div>
            )}
          </header>

          {toast && (
            <div
              className={`rounded-[12px] border px-4 py-2.5 text-[13px] font-medium ${
                toast.type === "ok"
                  ? "bg-[var(--success-bg)] border-[var(--success-border)] text-[var(--success)]"
                  : "bg-[var(--danger-bg)] border-[var(--danger-border)] text-[var(--danger)]"
              }`}
            >
              {toast.text}
            </div>
          )}

          {risk.blockReason && (
            <div className="rounded-[12px] border border-[var(--warning-border)] bg-[var(--warning-bg)] px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-[13px] text-[var(--warning)]">
              <div className="flex items-center gap-2">
                <ShieldCheck className="size-4 shrink-0" />
                <span><strong>Protection active :</strong> {risk.blockReason}</span>
              </div>
              {settings.paused_until_sunday && (
                <button
                  type="button"
                  onClick={() => updateSettings({ paused_until_sunday: false }, "Suivi réactivé.")}
                  className="font-semibold underline self-start sm:self-auto cursor-pointer"
                >
                  Lever la pause
                </button>
              )}
            </div>
          )}

          {/* ==================== 1. DASHBOARD ==================== */}
          {tab === "pilote" && (
            <div className="space-y-5">
              {/* Carte MT5 Live synchronisée H24 (Balance, Moyens / Équité, Marge libre, Profit flottant) */}
              {(() => {
                const connected = mt5Accounts.filter((a) => a.connection_status === "connected");
                const activeAcc =
                  connected.find((a) => String(a.id) === selectedMt5Id) ??
                  connected.find((a) => a.scan_enabled) ??
                  connected[0] ??
                  null;
                if (!activeAcc) return <DemoAccount />;
                const cur = activeAcc.currency || "EUR";
                const fmtMoney = (v: number | null | undefined) => {
                  if (v == null || !Number.isFinite(Number(v))) return "—";
                  try {
                    return new Intl.NumberFormat("fr-FR", {
                      style: "currency",
                      currency: cur,
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    }).format(Number(v));
                  } catch {
                    return `${Number(v).toFixed(2)} ${cur}`;
                  }
                };
                const bal = activeAcc.balance != null ? Number(activeAcc.balance) : null;
                const eq = activeAcc.equity != null ? Number(activeAcc.equity) : bal;
                const mf = activeAcc.margin_free != null ? Number(activeAcc.margin_free) : eq;
                const mu = activeAcc.margin_used != null ? Number(activeAcc.margin_used) : 0;
                const fp =
                  activeAcc.floating_profit != null
                    ? Number(activeAcc.floating_profit)
                    : bal != null && eq != null
                      ? eq - bal
                      : 0;
                const lastSync = activeAcc.last_checked_at
                  ? new Date(activeAcc.last_checked_at).toLocaleTimeString("fr-FR", {
                      timeZone: "Europe/Paris",
                      hour: "2-digit",
                      minute: "2-digit",
                      second: "2-digit",
                    })
                  : null;

                return (
                  <div className="ac-card p-4 sm:p-5 space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full border border-[var(--success-border)] bg-[var(--success-bg)] text-[11px] font-medium text-[var(--success)]">
                          <span className="size-1.5 rounded-full bg-[var(--success)]" />
                          MT5 en direct
                        </span>
                        <span className="text-[13.5px] font-semibold text-[var(--foreground)] truncate">
                          {activeAcc.label}
                        </span>
                        <span className="font-mono text-[12px] text-[var(--text-muted)]">
                          #{activeAcc.login} · {activeAcc.server}
                        </span>
                        <span className="inline-flex h-5 px-2 items-center rounded-md bg-[var(--surface-inset)] border border-[var(--border)] font-mono text-[10.5px] font-medium text-[var(--text-secondary)]">
                          {activeAcc.account_mode === "real" ? "RÉEL" : activeAcc.account_mode === "contest" ? "CONTEST" : "DÉMO"}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {connected.length > 1 && (
                          <select
                            aria-label="Sélectionner le compte MT5 à afficher"
                            value={String(activeAcc.id)}
                            onChange={(e) => setSelectedMt5Id(e.target.value)}
                            className="h-8 rounded-[8px] border border-[var(--border-control)] bg-[var(--input-bg)] px-2.5 text-[12px] text-[var(--foreground)] focus:outline-none focus:border-[var(--brand-primary)]"
                          >
                            {connected.map((a) => (
                              <option key={a.id} value={String(a.id)}>
                                {a.label} ({a.login})
                              </option>
                            ))}
                          </select>
                        )}
                        {lastSync && (
                          <span className="text-[11.5px] font-mono text-[var(--text-muted)]">
                            Synchro {lastSync}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => void loadMt5Accounts().catch(() => undefined)}
                          className="btn-surface inline-flex items-center gap-1 h-8 px-2.5 text-[12px] font-medium cursor-pointer"
                          title="Actualiser les données MT5"
                        >
                          <RefreshCw className="size-3" />
                          Actualiser
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                      <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-3.5">
                        <p className="text-[11.5px] text-[var(--text-muted)]">Balance (Solde)</p>
                        <p className="text-[19px] font-bold font-mono tabular-nums text-[var(--foreground)] mt-1">
                          {fmtMoney(bal)}
                        </p>
                      </div>

                      <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-3.5">
                        <p className="text-[11.5px] text-[var(--text-muted)]">Moyens (Équité)</p>
                        <p className="text-[19px] font-bold font-mono tabular-nums text-[var(--foreground)] mt-1">
                          {fmtMoney(eq)}
                        </p>
                      </div>

                      <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-3.5">
                        <p className="text-[11.5px] text-[var(--text-muted)]">Marge libre</p>
                        <p className="text-[19px] font-bold font-mono tabular-nums text-[var(--foreground)] mt-1">
                          {fmtMoney(mf)}
                        </p>
                        {mu > 0 && (
                          <p className="text-[11px] font-mono text-[var(--text-muted)] mt-0.5">
                            Utilisée : {fmtMoney(mu)}
                          </p>
                        )}
                      </div>

                      <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-3.5">
                        <p className="text-[11.5px] text-[var(--text-muted)]">Profit flottant</p>
                        <p
                          className={`text-[19px] font-bold font-mono tabular-nums mt-1 ${
                            fp > 0
                              ? "text-[var(--success)]"
                              : fp < 0
                                ? "text-[var(--danger)]"
                                : "text-[var(--foreground)]"
                          }`}
                        >
                          {fp > 0 ? "+" : ""}
                          {fmtMoney(fp)}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })()}
              {/* 4 KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="ac-card p-5">
                  <p className="text-[12px] font-medium text-[var(--text-muted)]">Capital actuel</p>
                  <p className="text-[24px] leading-[1.2] font-semibold font-mono tabular-nums text-[var(--foreground)] mt-1.5">
                    {formatEur(risk.currentBalance)}
                  </p>
                  <p className="text-[12px] mt-1.5 text-[var(--text-secondary)]">
                    <span className={risk.totalPnlPct >= 0 ? "text-[var(--success)] font-medium font-mono" : "text-[var(--danger)] font-medium font-mono"}>
                      {risk.totalPnlPct >= 0 ? "+" : ""}{risk.totalPnlPct} % ({risk.totalR >= 0 ? "+" : ""}{risk.totalR} R)
                    </span>
                  </p>
                </div>

                <div className="ac-card p-5">
                  <p className="text-[12px] font-medium text-[var(--text-muted)]">Quota semaine</p>
                  <p className="text-[24px] leading-[1.2] font-semibold font-mono tabular-nums text-[var(--foreground)] mt-1.5">
                    {risk.weeklyTakenCount} / {risk.weeklyQuota}
                  </p>
                  <p className="text-[12px] mt-1.5 text-[var(--text-secondary)]">
                    {risk.canTakeNewTrade ? "Suivi actif jusqu'à validation" : "Focus Trade Management"}
                  </p>
                </div>

                <div className="ac-card p-5">
                  <p className="text-[12px] font-medium text-[var(--text-muted)]">Risque par trade</p>
                  <p className="text-[24px] leading-[1.2] font-semibold font-mono tabular-nums text-[var(--foreground)] mt-1.5">
                    {risk.currentRiskPct} %{" "}
                    <span className="text-[13px] font-normal text-[var(--text-muted)]">({formatEur(risk.currentRiskAmount)})</span>
                  </p>
                  <p className="text-[12px] mt-1.5 text-[var(--text-secondary)]">
                    Ouvert non-BE : <span className="font-mono">{risk.openRiskPct} %</span>
                  </p>
                </div>

                <div className="ac-card p-5">
                  <p className="text-[12px] font-medium text-[var(--text-muted)]">Profit du mois</p>
                  <p className="text-[24px] leading-[1.2] font-semibold font-mono tabular-nums text-[var(--foreground)] mt-1.5">
                    {risk.monthlyCurrentPct >= 0 ? "+" : ""}{risk.monthlyCurrentPct} %
                  </p>
                  <p className="text-[12px] mt-1.5 text-[var(--text-secondary)]">
                    {risk.monthlyFloorPct !== null ? `Plancher verrouillé : +${risk.monthlyFloorPct} %` : `Sommet : +${risk.monthlyPeakPct} %`}
                  </p>
                </div>
              </div>

              {/* Top 3 Opportunities */}
              <div className="ac-card p-5">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-[15px] font-semibold text-[var(--foreground)]">Opportunités de la semaine</h2>
                  <button
                    type="button"
                    onClick={() => setTab("pipeline")}
                    className="btn-surface h-8 px-3 text-[12.5px] font-medium cursor-pointer"
                  >
                    Voir les graphiques
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  {data.opportunities
                    .filter((o) => o.phase === "Surveillance" || o.phase === "Construction")
                    .slice(0, 3)
                    .map((opp) => {
                      const { slPips, lotSize } = estimateLotSize(opp.pair, opp.entry_price, opp.stop_loss, risk.currentRiskAmount);
                      return (
                        <div key={opp.id} className="rounded-[12px] border border-[var(--border)] bg-[var(--sidebar)] p-4 flex flex-col justify-between gap-3">
                          <div>
                            <div className="flex items-center justify-between">
                              <span className="text-[14.5px] font-semibold text-[var(--foreground)]">{opp.pair}</span>
                              <span
                                className={`text-[11.5px] font-medium px-2 py-0.5 rounded-md border ${
                                  opp.phase === "Surveillance"
                                    ? "bg-[var(--success-bg)] text-[var(--success)] border-[var(--success-border)]"
                                    : "bg-[var(--warning-bg)] text-[var(--warning)] border-[var(--warning-border)]"
                                }`}
                              >
                                {opp.phase}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 mt-1 text-[12.5px] text-[var(--text-secondary)]">
                              <span className={opp.direction === "Achat" ? "text-[var(--success)] font-medium" : "text-[var(--danger)] font-medium"}>
                                {opp.direction}
                              </span>
                              <span>·</span>
                              <span className="font-mono">{opp.timeframe}</span>
                              <span>·</span>
                              <span className="font-mono font-semibold text-[var(--foreground)]">{Number(opp.estimated_rr).toFixed(2)} R</span>
                            </div>
                            <p className="text-[12.5px] text-[var(--text-secondary)] mt-2 line-clamp-2 leading-relaxed">
                              {opp.trigger_condition}
                            </p>
                          </div>

                          <div className="pt-2.5 border-t border-[var(--border)] flex items-center justify-between text-[12px]">
                            <span className="text-[var(--text-muted)]">
                              Lot <strong className="font-mono text-[var(--foreground)]">{lotSize}</strong> ({slPips}p)
                            </span>
                            <button
                              type="button"
                              onClick={() => takeOpportunity(opp)}
                              disabled={busy === `take-${opp.id}`}
                              className="font-medium text-[var(--brand-text)] hover:underline cursor-pointer"
                            >
                              J&apos;ai pris ce trade
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>

              {/* Collapsible Risk Rules (keeps Dashboard super clean) */}
              <div className="ac-card overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowRiskTables((v) => !v)}
                  className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-[var(--surface-hover)] transition cursor-pointer"
                >
                  <div>
                    <h2 className="text-[14px] font-semibold text-[var(--foreground)]">Règles Drawdown & Profit Management</h2>
                    <p className="text-[12px] text-[var(--text-muted)] mt-0.5">
                      Plafonds : Jour {formatEur(risk.dailyLimitAmount)} · Semaine {formatEur(risk.weeklyLimitAmount)} · Mois {formatEur(risk.monthlyLimitAmount)} · Coupe-circuit −50 % ({formatEur(risk.killSwitchAmount)})
                    </p>
                  </div>
                  {showRiskTables ? <ChevronUp className="size-4 text-[var(--text-muted)]" /> : <ChevronDown className="size-4 text-[var(--text-muted)]" />}
                </button>

                {showRiskTables && (
                  <div className="px-5 pb-5 pt-2 border-t border-[var(--border-subtle)] grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div>
                      <p className="text-[12.5px] font-semibold text-[var(--foreground)] mb-2">Drawdown Management (+1 palier / 2 gains)</p>
                      <table className="w-full">
                        <thead>
                          <tr className="text-left text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
                            <th className="py-1.5">Palier</th>
                            <th className="py-1.5 text-right">Risque</th>
                            <th className="py-1.5 text-right">Montant</th>
                          </tr>
                        </thead>
                        <tbody>
                          {risk.ddTiers.map((t) => (
                            <tr
                              key={t.label}
                              className={`border-b border-[var(--border-subtle)] last:border-0 ${
                                t.active ? "bg-[var(--brand-soft)] font-semibold text-[var(--brand-text)]" : "text-[var(--text-secondary)]"
                              }`}
                            >
                              <td className="py-2 pl-2 rounded-l-md">{t.label}</td>
                              <td className="py-2 text-right font-mono">{t.pct} %</td>
                              <td className="py-2 pr-2 rounded-r-md text-right font-mono">{formatEur(t.amount)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div>
                      <p className="text-[12.5px] font-semibold text-[var(--foreground)] mb-2">Profit Management (mensuel · marge 3 R)</p>
                      <table className="w-full">
                        <thead>
                          <tr className="text-left text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
                            <th className="py-1.5">Sommet</th>
                            <th className="py-1.5 text-right">Plancher</th>
                            <th className="py-1.5 text-right">Sécurisé</th>
                          </tr>
                        </thead>
                        <tbody>
                          {risk.pmTiers.map((p) => (
                            <tr
                              key={p.peakPct}
                              className={`border-b border-[var(--border-subtle)] last:border-0 ${
                                p.reached ? "bg-[var(--brand-soft)] font-semibold text-[var(--brand-text)]" : "text-[var(--text-secondary)]"
                              }`}
                            >
                              <td className="py-2 pl-2 rounded-l-md font-mono">+{p.peakPct} %</td>
                              <td className="py-2 text-right font-mono">+{p.floorPct} %</td>
                              <td className="py-2 pr-2 rounded-r-md text-right font-mono">{formatEur(p.floorEur)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================== 1b. RADAR 28 FX (SYNCHRONISÉ PIPELINE) ==================== */}
          {tab === "radar" && (
            <RadarView
              opportunities={data.opportunities}
              openTradePairs={data.trades.filter((t) => t.status === "En cours").map((t) => t.pair)}
              autoNewsByPair={autoNewsByPair}
              busyKey={busy}
              onPromoteToPipeline={async (opp) => {
                await patchOpportunity(
                  opp.id,
                  { phase: "Surveillance" },
                  `${opp.pair} (${opp.timeframe}) basculée en Surveillance dans le Pipeline.`
                );
              }}
              onRejectOpportunity={async (opp) => {
                await patchOpportunity(
                  opp.id,
                  { phase: "Rejeté" },
                  `${opp.pair} (${opp.timeframe}) écartée du Radar et du Pipeline.`
                );
              }}
              onOpenInPipeline={() => {
                setPhaseFilter("Surveillance");
                setTab("pipeline");
              }}
              onOpenChart={(pair, tf) => {
                setChartPair(pair);
                setChartTf(tf);
                setTab("charts");
              }}
              onCreateAlert={(draft) => {
                setAlertDraft(draft);
                setTab("alerts");
              }}
              onAskPaco={(question, contextLabel) => askPaco({ message: question, contextLabel })}
              onRefresh={refresh}
            />
          )}

          {/* ==================== 2. PIPELINE ==================== */}
          {tab === "pipeline" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    {
                      id: "Actives",
                      label: "Toutes",
                      count: data.opportunities.filter(
                        (o) => o.phase === "Construction" || o.phase === "En consultation" || o.phase === "Surveillance"
                      ).length,
                    },
                    {
                      id: "Construction",
                      label: "En construction",
                      count: data.opportunities.filter(
                        (o) => o.phase === "Construction" || o.phase === "En consultation"
                      ).length,
                    },
                    {
                      id: "Surveillance",
                      label: "En surveillance",
                      count: data.opportunities.filter((o) => o.phase === "Surveillance").length,
                    },
                  ].map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPhaseFilter(p.id)}
                      className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-[8px] text-[12.5px] font-medium border transition cursor-pointer ${
                        phaseFilter === p.id
                          ? "bg-[var(--surface-selected)] text-[var(--foreground)] border-[var(--border-control)]"
                          : "bg-[var(--surface)] text-[var(--text-secondary)] border-[var(--border)] hover:bg-[var(--surface-hover)]"
                      }`}
                    >
                      <span>{p.label}</span>
                      <span className="font-mono text-[11px] opacity-75">({p.count})</span>
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setTab("journal")}
                  className="text-[12px] font-medium text-[var(--brand-text)] hover:underline cursor-pointer"
                >
                  Trades en cours &amp; clôturés → Journal ({data.trades.length})
                </button>
              </div>

              <div className="space-y-4">
                {filteredOpps.map((opp) => {
                  const { slPips, lotSize } = estimateLotSize(opp.pair, opp.entry_price, opp.stop_loss, risk.currentRiskAmount);
                  const detailsOpen = openDetailsOppId === opp.id;
                  return (
                    <div key={opp.id} className="ac-card p-5 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-[15.5px] font-semibold text-[var(--foreground)]">{opp.pair}</h3>
                          <span
                            className={`inline-flex items-center gap-1 text-[12px] font-medium px-2 py-0.5 rounded-md border ${
                              opp.direction === "Achat"
                                ? "bg-[var(--success-bg)] text-[var(--success)] border-[var(--success-border)]"
                                : "bg-[var(--danger-bg)] text-[var(--danger)] border-[var(--danger-border)]"
                            }`}
                          >
                            {opp.direction === "Achat" ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}
                            {opp.direction}
                          </span>
                          <span className="text-[12px] font-mono px-2 py-0.5 rounded-md bg-[var(--surface-inset)] text-[var(--text-secondary)]">
                            {opp.timeframe}
                          </span>
                          <span className="text-[12px] text-[var(--text-muted)]">{opp.foundation}</span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openAnalysisStudio(opp)}
                            className="btn-surface inline-flex items-center gap-1.5 h-8 px-3 text-[12.5px] font-medium cursor-pointer"
                          >
                            <Maximize2 className="size-3.5" />
                            Analyser en grand
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              askPaco({
                                contextLabel: `${opp.pair} ${opp.timeframe} · ${opp.direction}`,
                                imageDataUrl: opp.analysis_img,
                                message: `Peux-tu analyser ce setup ${opp.pair} (${opp.timeframe}) en ${opp.direction} selon Double Structure ? Entrée ${opp.entry_price ?? "?"}, SL ${opp.stop_loss ?? "?"}, TP ${opp.take_profit ?? "?"}, R:R ${Number(opp.estimated_rr).toFixed(2)}, Fondation: ${opp.foundation}.`,
                              })
                            }
                            className="btn-surface inline-flex items-center gap-1.5 h-8 px-3 text-[12.5px] font-medium cursor-pointer"
                          >
                            <Sparkles className="size-3.5 text-[var(--brand-primary)]" />
                            Demander à Paco
                          </button>
                          <button
                            type="button"
                            onClick={() => sendAlertEmail("opportunity", opp.id)}
                            disabled={busy === `mail-${opp.id}`}
                            className="btn-surface inline-flex items-center gap-1.5 h-8 px-3 text-[12.5px] font-medium cursor-pointer"
                          >
                            <Mail className="size-3.5" />
                            Alerte email
                          </button>
                          {(opp.phase === "Construction" || opp.phase === "En consultation") && (
                            <button
                              type="button"
                              onClick={() =>
                                void updateOppPhase(
                                  opp.id,
                                  "Surveillance",
                                  `${opp.pair} (${opp.timeframe}) passée en Surveillance.`
                                )
                              }
                              disabled={busy === `opp-${opp.id}`}
                              className="btn-jade inline-flex items-center gap-1.5 h-8 px-3.5 text-[12.5px] font-medium disabled:opacity-50 cursor-pointer"
                            >
                              <Target className="size-3.5" />
                              Passer en Surveillance
                            </button>
                          )}
                          {opp.phase === "Surveillance" && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  void updateOppPhase(
                                    opp.id,
                                    "Construction",
                                    `${opp.pair} (${opp.timeframe}) repassée en Construction.`
                                  )
                                }
                                disabled={busy === `opp-${opp.id}`}
                                className="btn-surface inline-flex items-center gap-1.5 h-8 px-3 text-[12px] font-medium disabled:opacity-50 cursor-pointer"
                              >
                                Repasser en Construction
                              </button>
                              <button
                                type="button"
                                onClick={() => takeOpportunity(opp)}
                                disabled={busy === `take-${opp.id}`}
                                className="btn-jade inline-flex items-center gap-1.5 h-8 px-3.5 text-[12.5px] font-medium disabled:opacity-50 cursor-pointer"
                              >
                                <CheckCircle2 className="size-3.5" />
                                Valider le trade → Journal
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => void deleteOpportunity(opp)}
                            disabled={busy === `del-opp-${opp.id}`}
                            title="Supprimer cette opportunité du Pipeline"
                            aria-label={`Supprimer ${opp.pair} du Pipeline`}
                            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[9px] border border-[var(--border)] bg-[var(--surface)] text-[12px] font-medium text-[var(--text-muted)] hover:border-[var(--danger-border)] hover:bg-[var(--danger-bg)] hover:text-[var(--danger)] transition disabled:opacity-50 cursor-pointer"
                          >
                            <Trash2 className="size-3.5" />
                            Retirer
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <button
                          type="button"
                          onClick={() => setOpenChartOppId(openChartOppId === opp.id ? null : opp.id)}
                          className="btn-surface inline-flex items-center gap-1.5 h-8 px-3 text-[12px] font-medium cursor-pointer"
                        >
                          {openChartOppId === opp.id ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
                          {openChartOppId === opp.id ? "Masquer le graphique TradingView" : "Afficher le graphique TradingView réel"}
                        </button>
                        {openChartOppId === opp.id && (
                          <TradingViewChart pair={opp.pair} timeframe={opp.timeframe} height={440} theme={theme} />
                        )}
                      </div>

                      <div className="rounded-[10px] border border-[var(--border)] bg-[var(--sidebar)] px-3.5 py-2.5 text-[13px] text-[var(--foreground)] leading-relaxed">
                        {opp.trigger_condition}
                      </div>

                      {/* Annonces économiques automatiques (synchronisées calendrier H24) & notes persistantes */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {(() => {
                          const pairEvents = getAutoNewsForPair(opp.pair);
                          const hasEvents = pairEvents.length > 0;
                          return (
                            <div
                              className={`rounded-[10px] border p-3 space-y-1.5 ${
                                hasEvents
                                  ? "border-[var(--warning-border)] bg-[var(--warning-bg)]/60"
                                  : "border-[var(--border)] bg-[var(--sidebar)]"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`text-[11.5px] font-semibold ${
                                    hasEvents ? "text-[var(--warning)]" : "text-[var(--foreground)]"
                                  }`}
                                >
                                  Annonces économiques ({opp.pair})
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setTab("news")}
                                  className="text-[11.5px] font-medium text-[var(--brand-text)] hover:underline cursor-pointer"
                                >
                                  Calendrier
                                </button>
                              </div>
                              {!ecoLoaded ? (
                                <p className="text-[12px] text-[var(--text-muted)]">
                                  Vérification du calendrier économique…
                                </p>
                              ) : hasEvents ? (
                                <div className="space-y-1">
                                  {pairEvents.slice(0, 2).map((ev) => (
                                    <div
                                      key={ev.id}
                                      className="flex items-center justify-between gap-2 rounded-[7px] border border-[var(--warning-border)]/70 bg-[var(--surface)] px-2.5 py-1.5 text-[12px]"
                                    >
                                      <div className="flex items-center gap-1.5 min-w-0">
                                        <span className="inline-flex h-5 px-1.5 items-center rounded bg-[var(--warning-bg)] font-mono text-[10.5px] font-semibold text-[var(--warning)] shrink-0">
                                          {ev.currency}
                                        </span>
                                        <span className="truncate font-medium text-[var(--foreground)]" title={ev.titleFr || ev.title}>
                                          {ev.titleFr || ev.title}
                                        </span>
                                      </div>
                                      <span className="font-mono text-[11px] text-[var(--text-secondary)] shrink-0">
                                        {formatEcoShortTime(ev.date)}
                                      </span>
                                    </div>
                                  ))}
                                  {pairEvents.length > 2 && (
                                    <p className="text-[11px] text-[var(--warning)]">
                                      +{pairEvents.length - 2} autre(s) annonce(s) cette semaine
                                    </p>
                                  )}
                                </div>
                              ) : (
                                <div className="flex items-center gap-1.5 h-8 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-2.5 text-[12px] text-[var(--text-secondary)]">
                                  <CheckCircle2 className="size-3.5 text-[var(--success)] shrink-0" />
                                  <span>Aucune annonce économique</span>
                                </div>
                              )}
                            </div>
                          );
                        })()}
                        <div className="rounded-[10px] border border-[var(--border)] bg-[var(--sidebar)] p-3 space-y-1">
                          <div className="flex items-center justify-between">
                            <label className="block text-[11.5px] font-semibold text-[var(--foreground)]">
                              Notes de suivi & lien graphique TradingView sauvegardé
                            </label>
                            {opp.tv_chart_url && (
                              <a
                                href={opp.tv_chart_url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--brand-text)] hover:underline"
                              >
                                Mon tracé TV
                                <ExternalLink className="size-3" />
                              </a>
                            )}
                          </div>
                          <input
                            defaultValue={opp.comment}
                            onBlur={(e) => {
                              if (e.target.value !== opp.comment) {
                                patchOpportunity(opp.id, { comment: e.target.value }, "Note du pipeline enregistrée.");
                              }
                            }}
                            placeholder="Note personnelle sur ce setup..."
                            className="w-full h-8 rounded-[8px] border border-[var(--border)] bg-[var(--input-bg)] px-2.5 text-[12px] text-[var(--foreground)] focus:outline-none"
                          />
                        </div>
                      </div>

                      {opp.analysis_img && (
                        <div className="flex items-center gap-3 rounded-[10px] border border-[var(--border)] bg-[var(--sidebar)] p-2.5">
                          <button
                            type="button"
                            onClick={() => setLightboxImg({ title: `${opp.pair} · Analyse sauvegardée`, src: opp.analysis_img! })}
                            className="shrink-0 overflow-hidden rounded-[8px] border border-[var(--border)] cursor-zoom-in"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={opp.analysis_img} alt="Analyse sauvegardée" className="w-28 h-16 object-cover" />
                          </button>
                          <div className="text-[12px] text-[var(--text-secondary)]">
                            <p className="font-semibold text-[var(--foreground)]">Analyse visuelle sauvegardée</p>
                            <p className="text-[11.5px] text-[var(--text-muted)]">Clique sur la miniature pour revoir tes tracés en plein écran.</p>
                          </div>
                        </div>
                      )}

                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                        <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--sidebar)] p-2.5">
                          <p className="text-[11.5px] text-[var(--text-muted)]">Entrée</p>
                          <p className="text-[13.5px] font-semibold font-mono text-[var(--foreground)] mt-0.5">{opp.entry_price}</p>
                        </div>
                        <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--sidebar)] p-2.5">
                          <p className="text-[11.5px] text-[var(--text-muted)]">SL ({slPips}p)</p>
                          <p className="text-[13.5px] font-semibold font-mono text-[var(--danger)] mt-0.5">{opp.stop_loss}</p>
                        </div>
                        <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--sidebar)] p-2.5">
                          <p className="text-[11.5px] text-[var(--text-muted)]">TP</p>
                          <p className="text-[13.5px] font-semibold font-mono text-[var(--success)] mt-0.5">{opp.take_profit}</p>
                        </div>
                        <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--sidebar)] p-2.5">
                          <p className="text-[11.5px] text-[var(--text-muted)]">Ratio</p>
                          <p className={`text-[13.5px] font-semibold font-mono mt-0.5 ${Number(opp.estimated_rr) >= 2.5 ? "text-[var(--success)]" : "text-[var(--warning)]"}`}>
                            {Number(opp.estimated_rr).toFixed(2)} R
                          </p>
                        </div>
                        <div className="rounded-[10px] border border-[var(--success-border)] bg-[var(--brand-soft)] p-2.5 col-span-2 sm:col-span-1">
                          <p className="text-[11.5px] text-[var(--brand-text)]">Lot MT5</p>
                          <p className="text-[13.5px] font-semibold font-mono text-[var(--brand-text)] mt-0.5">{lotSize}</p>
                        </div>
                      </div>

                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => setOpenDetailsOppId(detailsOpen ? null : opp.id)}
                          className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--text-muted)] hover:text-[var(--foreground)] cursor-pointer"
                        >
                          {detailsOpen ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
                          {detailsOpen ? "Masquer les détails techniques" : "Détails techniques & calendrier"}
                        </button>
                        {detailsOpen && (
                          <div className="mt-2.5 grid grid-cols-1 md:grid-cols-2 gap-2.5 text-[12.5px] text-[var(--text-secondary)] pt-2.5 border-t border-[var(--border-subtle)]">
                            <div className="space-y-1">
                              <p><strong className="text-[var(--foreground)]">Structure 1 :</strong> {opp.structure_1}</p>
                              <p><strong className="text-[var(--foreground)]">Structure 2 :</strong> {opp.structure_2}</p>
                              <p><strong className="text-[var(--foreground)]">Zone psychologique :</strong> {opp.psych_zone}</p>
                            </div>
                            <div className="space-y-1">
                              <p><strong className="text-[var(--foreground)]">EMA 100 :</strong> {opp.ema_note || opp.ema_100}</p>
                              <p><strong className="text-[var(--foreground)]">Zones de management :</strong> {opp.management_zones}</p>
                              {opp.news_warning && <p className="text-[var(--warning)]"><strong>Calendrier :</strong> {opp.news_warning}</p>}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ==================== 2b. GRAPHIQUES TEMPS RÉEL (monté à la 1re visite, conservé en mémoire) ==================== */}
          {chartsMounted && (
            <div className={tab === "charts" ? "space-y-4" : "hidden"}>
              {/* Barre de sélection Paire + UT + Actions */}
              <div className="ac-card p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="w-44">
                      <CustomSelect value={chartPair} options={FOREX_28_PAIRS} onChange={setChartPair} />
                    </div>
                    <div className="inline-flex rounded-[10px] border border-[var(--border-control)] bg-[var(--input-bg)] p-1 gap-1">
                      {(["M30", "H1", "H2", "H4"] as const).map((tf) => (
                        <button
                          key={tf}
                          type="button"
                          onClick={() => setChartTf(tf)}
                          className={`h-8 px-3 rounded-[7px] text-[12.5px] font-mono font-medium transition cursor-pointer ${
                            chartTf === tf
                              ? "pill-active"
                              : "text-[var(--text-secondary)] hover:text-[var(--foreground)]"
                          }`}
                        >
                          {tf}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        askPaco({
                          contextLabel: `${chartPair} ${chartTf} · Graphique`,
                          message: `Je suis en train d'analyser ${chartPair} en ${chartTf}. Quels éléments Double Structure dois-je vérifier en priorité sur cette paire ?`,
                        })
                      }
                      className="btn-surface inline-flex items-center gap-1.5 h-9 px-3 text-[12.5px] font-medium cursor-pointer"
                    >
                      <Sparkles className="size-3.5 text-[var(--brand-primary)]" />
                      Demander à Paco
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setNewTradePair(chartPair);
                        setNewTradeTf(chartTf);
                        setShowNewTrade(true);
                        setTab("journal");
                      }}
                      className="btn-jade inline-flex items-center gap-1.5 h-9 px-3.5 text-[12.5px] font-medium cursor-pointer"
                    >
                      <Plus className="size-3.5" />
                      Journaliser cette paire
                    </button>
                  </div>
                </div>

                {/* Accès rapide trades en cours + opportunités Pipeline */}
                {(data.trades.some((t) => t.status === "En cours" || t.status === "Observation") || data.opportunities.length > 0) && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--border-subtle)] text-[11.5px]">
                    <span className="text-[var(--text-muted)] mr-1">Accès rapide :</span>
                    {data.trades
                      .filter((t) => t.status === "En cours" || t.status === "Observation")
                      .slice(0, 6)
                      .map((t) => (
                        <button
                          key={`t-${t.id}`}
                          type="button"
                          onClick={() => {
                            setChartPair(t.pair);
                            setChartTf(t.timeframe);
                          }}
                          className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full border font-mono transition cursor-pointer ${
                            chartPair === t.pair && chartTf === t.timeframe
                              ? "border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--brand-text)] font-semibold"
                              : "border-[var(--border)] bg-[var(--surface-inset)] text-[var(--text-secondary)] hover:text-[var(--foreground)]"
                          }`}
                        >
                          <span className={`size-1.5 rounded-full ${t.status === "En cours" ? "bg-[var(--brand-primary)]" : "bg-[var(--warning)]"}`} />
                          {t.pair} {t.timeframe}
                        </button>
                      ))}
                    {data.opportunities.slice(0, 6).map((o) => (
                      <button
                        key={`o-${o.id}`}
                        type="button"
                        onClick={() => {
                          setChartPair(o.pair);
                          setChartTf(o.timeframe);
                        }}
                        className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full border font-mono transition cursor-pointer ${
                          chartPair === o.pair && chartTf === o.timeframe
                            ? "border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--brand-text)] font-semibold"
                            : "border-[var(--border)] bg-[var(--surface-inset)] text-[var(--text-secondary)] hover:text-[var(--foreground)]"
                        }`}
                      >
                        {o.pair} {o.timeframe}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <TradingViewChart pair={chartPair} timeframe={chartTf} height={700} theme={theme} />

              <p className="text-[12px] text-[var(--text-muted)] px-1">
                Astuce : le widget gratuit TradingView ne sauvegarde pas les dessins après rafraîchissement. Pour conserver un tracé définitivement, colle une capture (<kbd className="font-mono px-1 py-0.5 rounded bg-[var(--surface-inset)] border border-[var(--border)] text-[11px]">Ctrl+V</kbd>) dans ta fiche Journal ou clique sur « Ouvrir sur TradingView » pour sauvegarder sur ton compte TradingView.
              </p>
            </div>
          )}

          {/* ==================== 3. JOURNAL & STATISTIQUES ==================== */}
          {tab === "journal" && journalSubTab === "trades" && (
            <div className="space-y-4">
              {showNewTrade && (() => {
                const entryNum = newTradeEntryPrice.trim() ? Number(newTradeEntryPrice.replace(",", ".")) : null;
                const slNum = newTradeStopLoss.trim() ? Number(newTradeStopLoss.replace(",", ".")) : null;
                const tpNum = newTradeTakeProfit.trim() ? Number(newTradeTakeProfit.replace(",", ".")) : null;
                const liveSizing =
                  entryNum && slNum && Number.isFinite(entryNum) && Number.isFinite(slNum) && entryNum !== slNum
                    ? estimateLotSize(newTradePair, entryNum, slNum, risk.currentRiskAmount)
                    : null;
                const liveRR =
                  entryNum && slNum && tpNum && Math.abs(entryNum - slNum) > 0
                    ? Number((Math.abs(tpNum - entryNum) / Math.abs(entryNum - slNum)).toFixed(2))
                    : null;

                return (
                <div
                  className="ac-card p-6 space-y-6"
                  onPaste={(e) => {
                    const items = e.clipboardData?.items;
                    if (!items) return;
                    for (const item of items) {
                      if (item.type.startsWith("image/")) {
                        const file = item.getAsFile();
                        if (file) {
                          const reader = new FileReader();
                          reader.onload = () => setNewTradeImg(String(reader.result));
                          reader.readAsDataURL(file);
                          break;
                        }
                      }
                    }
                  }}
                >
                  <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
                    <div>
                      <p className="text-[15px] font-semibold text-[var(--foreground)]">Nouvelle fiche trade</p>
                      <p className="text-[12px] text-[var(--text-muted)] mt-0.5">
                        Le lot MT5 et le ratio se calculent automatiquement selon ton palier actif ({risk.currentRiskPct} % · {formatEur(risk.currentRiskAmount)}).
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowNewTrade(false)}
                      className="inline-flex size-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)] cursor-pointer"
                      aria-label="Fermer"
                    >
                      <X className="size-4" />
                    </button>
                  </div>

                  {/* Section 1 : Le setup */}
                  <div className="space-y-3.5">
                    <p className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                      1. Setup & Statut
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <CustomSelect label="Actif (Paire)" value={newTradePair} options={FOREX_28_PAIRS} onChange={setNewTradePair} />
                      <CustomSelect label="Unité de temps" value={newTradeTf} options={TIMEFRAMES} onChange={setNewTradeTf} />
                      <div>
                        <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">Sens</label>
                        <div className="grid grid-cols-2 gap-1 p-1 rounded-[10px] border border-[var(--border-control)] bg-[var(--input-bg)]">
                          {(["Achat", "Vente"] as const).map((dir) => (
                            <button
                              key={dir}
                              type="button"
                              onClick={() => setNewTradeDir(dir)}
                              className={`h-8 rounded-[8px] text-[12.5px] font-medium transition cursor-pointer ${
                                newTradeDir === dir
                                  ? dir === "Achat"
                                    ? "bg-[var(--success-bg)] text-[var(--success)] border border-[var(--success-border)]"
                                    : "bg-[var(--danger-bg)] text-[var(--danger)] border border-[var(--danger-border)]"
                                  : "text-[var(--text-secondary)] hover:text-[var(--foreground)]"
                              }`}
                            >
                              {dir}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">Statut du trade</label>
                      <div className="grid grid-cols-3 gap-1 p-1 rounded-[10px] border border-[var(--border-control)] bg-[var(--input-bg)] max-w-md">
                        {(
                          [
                            { value: "Observation", label: "Observation" },
                            { value: "En cours", label: "En cours" },
                            { value: "Take profit", label: "Validé" },
                          ] as const
                        ).map((st) => (
                          <button
                            key={st.value}
                            type="button"
                            onClick={() => setNewTradeStatus(st.value)}
                            className={`h-8 rounded-[8px] text-[12.5px] font-medium transition cursor-pointer ${
                              newTradeStatus === st.value
                                ? "bg-[var(--surface-selected)] text-[var(--foreground)] shadow-2xs border border-[#3E4352]"
                                : "text-[var(--text-secondary)] hover:text-[var(--foreground)]"
                            }`}
                          >
                            {st.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Section 2 : Prix & Calculateur de lot automatique (uniquement hors Observation) */}
                  {newTradeStatus !== "Observation" && (
                  <div className="space-y-3.5 pt-4 border-t border-[var(--border-subtle)]">
                    <p className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                      2. Niveaux & Calcul de position (prêt pour MT5)
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">Prix d&apos;entrée</label>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={newTradeEntryPrice}
                          onChange={(e) => setNewTradeEntryPrice(e.target.value)}
                          placeholder="Ex. 1.08500"
                          className="w-full h-10 rounded-[10px] border border-[var(--border-control)] bg-[var(--input-bg)] px-3 text-[13px] font-mono text-[var(--foreground)] placeholder:text-[var(--text-muted)]"
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">Stop Loss (SL)</label>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={newTradeStopLoss}
                          onChange={(e) => setNewTradeStopLoss(e.target.value)}
                          placeholder="Ex. 1.08150"
                          className="w-full h-10 rounded-[10px] border border-[var(--border-control)] bg-[var(--input-bg)] px-3 text-[13px] font-mono text-[var(--foreground)] placeholder:text-[var(--text-muted)]"
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">Take Profit (TP)</label>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={newTradeTakeProfit}
                          onChange={(e) => setNewTradeTakeProfit(e.target.value)}
                          placeholder="Ex. 1.09500"
                          className="w-full h-10 rounded-[10px] border border-[var(--border-control)] bg-[var(--input-bg)] px-3 text-[13px] font-mono text-[var(--foreground)] placeholder:text-[var(--text-muted)]"
                        />
                      </div>
                    </div>

                    {liveSizing && (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[var(--success-border)] bg-[var(--brand-soft)] px-4 py-2.5 text-[12.5px]">
                        <div className="flex flex-wrap items-center gap-4 font-mono">
                          <span>
                            SL : <strong className="text-[var(--foreground)]">{liveSizing.slPips} pips</strong>
                          </span>
                          <span>
                            Lot MT5 calculé :{" "}
                            <strong className="text-[var(--brand-text)] text-[13.5px]">{liveSizing.lotSize}</strong>
                          </span>
                          {liveRR !== null && (
                            <span>
                              Ratio :{" "}
                              <strong className={liveRR >= 2.5 ? "text-[var(--success)]" : "text-[var(--warning)]"}>
                                {liveRR} R {liveRR < 2.5 ? "(< 2,5 R)" : ""}
                              </strong>
                            </span>
                          )}
                        </div>
                        <span className="text-[11.5px] text-[var(--text-secondary)]">
                          Risque {risk.currentRiskPct} % ({formatEur(risk.currentRiskAmount)})
                        </span>
                      </div>
                    )}
                  </div>
                  )}

                  {/* Section 3 : Structure & Capture TradingView */}
                  <div className="space-y-3.5 pt-4 border-t border-[var(--border-subtle)]">
                    <p className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                      {newTradeStatus === "Observation" ? "2." : "3."} Structure & Capture TradingView
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <CustomSelect label="Structure 2" value={newTradeS2} options={S2_TYPES} onChange={setNewTradeS2} />
                      <div>
                        <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">Fondation</label>
                        <div className="grid grid-cols-2 gap-1 p-1 rounded-[10px] border border-[var(--border-control)] bg-[var(--input-bg)]">
                          {(["Structure détachée", "Two in One"] as const).map((f) => (
                            <button
                              key={f}
                              type="button"
                              onClick={() => setNewTradeFound(f)}
                              className={`h-8 rounded-[8px] text-[12px] font-medium transition cursor-pointer truncate px-2 ${
                                newTradeFound === f
                                  ? "bg-[var(--surface-selected)] text-[var(--foreground)] shadow-2xs border border-[#3E4352]"
                                  : "text-[var(--text-secondary)] hover:text-[var(--foreground)]"
                              }`}
                            >
                              {f === "Structure détachée" ? "Détachée" : "Two in One"}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">Type d&apos;entrée</label>
                        <div className="grid grid-cols-2 gap-1 p-1 rounded-[10px] border border-[var(--border-control)] bg-[var(--input-bg)]">
                          {(["Cassure directe", "Pullback"] as const).map((et) => (
                            <button
                              key={et}
                              type="button"
                              onClick={() => setNewTradeEntryType(et)}
                              className={`h-8 rounded-[8px] text-[12px] font-medium transition cursor-pointer truncate px-2 ${
                                newTradeEntryType === et
                                  ? "bg-[var(--surface-selected)] text-[var(--foreground)] shadow-2xs border border-[#3E4352]"
                                  : "text-[var(--text-secondary)] hover:text-[var(--foreground)]"
                              }`}
                            >
                              {et}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <label className="block text-[12px] font-medium text-[var(--text-secondary)]">
                          Capture d&apos;entrée (facultatif)
                        </label>
                        {newTradeImg && (
                          <button
                            type="button"
                            onClick={() => setNewTradeImg(null)}
                            className="text-[11.5px] font-medium text-[var(--danger)] hover:underline cursor-pointer"
                          >
                            Retirer
                          </button>
                        )}
                      </div>
                      {newTradeImg ? (
                        <button
                          type="button"
                          onClick={() => setLightboxImg({ title: `${newTradePair} · Capture d'entrée`, src: newTradeImg })}
                          className="block w-full sm:w-80 overflow-hidden rounded-[12px] border border-[var(--border-control)] bg-[var(--input-bg)] cursor-zoom-in"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={newTradeImg} alt="Aperçu capture TradingView" className="w-full h-40 object-cover" />
                        </button>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2.5 rounded-[12px] border border-dashed border-[var(--border-control)] bg-[var(--input-bg)] px-4 py-3">
                          <button
                            type="button"
                            onClick={() => void pasteImageFromClipboard((dataUrl) => setNewTradeImg(dataUrl))}
                            className="btn-surface inline-flex items-center gap-1.5 h-8 px-3 text-[12.5px] font-medium cursor-pointer"
                          >
                            <Copy className="size-3.5 text-[var(--brand-primary)]" />
                            Coller une capture (Ctrl+V)
                          </button>
                          <label className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[9px] text-[12.5px] text-[var(--text-secondary)] hover:text-[var(--foreground)] transition cursor-pointer">
                            <ImagePlus className="size-3.5" />
                            <span>ou importer un fichier</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (!f) return;
                                const reader = new FileReader();
                                reader.onload = () => setNewTradeImg(String(reader.result));
                                reader.readAsDataURL(f);
                                e.target.value = "";
                              }}
                            />
                          </label>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex justify-end gap-2.5 pt-3 border-t border-[var(--border-subtle)]">
                    <button type="button" onClick={() => setShowNewTrade(false)} className="btn-surface h-9 px-4 text-[13px] cursor-pointer">
                      Annuler
                    </button>
                    <button type="button" onClick={createManualTrade} disabled={busy === "create-trade"} className="btn-jade h-9 px-5 text-[13px] font-medium cursor-pointer">
                      Créer la fiche trade
                    </button>
                  </div>
                </div>
                );
              })()}

              {/* Onglets de filtre statut Journal */}
              {(() => {
                const isClosedStatus = (s: string) =>
                  s !== "En cours" && s !== "Observation";
                const counts = {
                  Tous: data.trades.length,
                  "En cours": data.trades.filter((t) => t.status === "En cours").length,
                  Observation: data.trades.filter((t) => t.status === "Observation").length,
                  Clôturés: data.trades.filter((t) => isClosedStatus(t.status)).length,
                };
                const filteredTrades = data.trades.filter((t) => {
                  if (tradeStatusFilter === "Tous") return true;
                  if (tradeStatusFilter === "En cours") return t.status === "En cours";
                  if (tradeStatusFilter === "Observation") return t.status === "Observation";
                  return isClosedStatus(t.status);
                });

                return (
                  <>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(["Tous", "En cours", "Observation", "Clôturés"] as const).map((f) => {
                        const active = tradeStatusFilter === f;
                        return (
                          <button
                            key={f}
                            type="button"
                            onClick={() => setTradeStatusFilter(f)}
                            className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-[9px] text-[12.5px] font-medium border transition cursor-pointer ${
                              active
                                ? "pill-active border-transparent"
                                : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
                            }`}
                          >
                            <span>{f}</span>
                            <span className={`text-[11px] font-mono ${active ? "opacity-80" : "text-[var(--text-muted)]"}`}>
                              {counts[f]}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="space-y-3">
                      {filteredTrades.map((trade) => {
                  const isOpen = expandedTradeId === trade.id;
                  const checklist = Array.isArray(trade.checklist_json) && trade.checklist_json.length === CHECKLIST_12_ITEMS.length
                    ? trade.checklist_json
                    : CHECKLIST_12_ITEMS.map(() => false);
                  const checkedCount = checklist.filter(Boolean).length;

                  return (
                    <div key={trade.id} className="ac-card overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setExpandedTradeId(isOpen ? null : trade.id)}
                        className="w-full px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-left hover:bg-[var(--surface-hover)] transition cursor-pointer"
                      >
                        <div className="flex flex-wrap items-center gap-3">
                          {(trade.img_entry || trade.img_management || trade.img_exit) && (
                            <span
                              role="button"
                              tabIndex={0}
                              onClick={(e) => {
                                e.stopPropagation();
                                setLightboxImg({
                                  title: `${trade.pair} · ${trade.direction} ${trade.timeframe}`,
                                  src: (trade.img_entry || trade.img_management || trade.img_exit)!,
                                });
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  setLightboxImg({
                                    title: `${trade.pair} · ${trade.direction} ${trade.timeframe}`,
                                    src: (trade.img_entry || trade.img_management || trade.img_exit)!,
                                  });
                                }
                              }}
                              title="Voir la capture TradingView en grand"
                              className="shrink-0 overflow-hidden rounded-[8px] border border-[var(--border-control)] bg-[var(--input-bg)] cursor-zoom-in"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={(trade.img_entry || trade.img_management || trade.img_exit)!}
                                alt={`Graphique ${trade.pair}`}
                                className="h-10 w-16 object-cover"
                              />
                            </span>
                          )}
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[14px] font-semibold text-[var(--foreground)]">{trade.pair}</span>
                            <span className={`text-[12.5px] font-medium ${trade.direction === "Achat" ? "text-[var(--success)]" : "text-[var(--danger)]"}`}>
                              {trade.direction} · {trade.timeframe}
                            </span>
                            <span className="text-[12px] text-[var(--text-muted)]">{trade.structure_2} · {trade.foundation}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5">
                          {trade.is_breakeven && trade.status === "En cours" && (
                            <span className="text-[11.5px] px-2 py-0.5 rounded-md bg-[var(--info-bg)] text-[var(--info)] border border-[var(--info-border)] font-medium">
                              BE
                            </span>
                          )}
                          <span className="text-[12px] font-medium px-2 py-0.5 rounded-md bg-[var(--surface-inset)] text-[var(--text-secondary)]">
                            {trade.status}
                          </span>
                          {trade.result_r !== null && (
                            <span className={`text-[13px] font-mono font-semibold ${Number(trade.result_r) >= 0 ? "text-[var(--success)]" : "text-[var(--danger)]"}`}>
                              {Number(trade.result_r) >= 0 ? "+" : ""}{trade.result_r} R
                            </span>
                          )}
                          {isOpen ? <ChevronUp className="size-4 text-[var(--text-muted)]" /> : <ChevronDown className="size-4 text-[var(--text-muted)]" />}
                        </div>
                      </button>

                      {isOpen && (
                        <div className="px-5 pb-5 pt-4 border-t border-[var(--border-subtle)] space-y-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openChartTab(trade.pair, trade.timeframe)}
                              className="btn-surface inline-flex items-center gap-1.5 h-8 px-3 text-[12px] font-medium cursor-pointer"
                            >
                              <ChartsNavIcon className="size-3.5" />
                              Voir graphique
                            </button>
                            {trade.status === "Observation" && (
                              <button
                                type="button"
                                onClick={() => patchTrade(trade.id, { status: "En cours" }, "Passé en trade en cours — tu peux maintenant renseigner Entrée, SL et TP.")}
                                className="btn-jade inline-flex items-center gap-1.5 h-8 px-3 text-[12px] font-medium cursor-pointer"
                              >
                                <PlayCircle className="size-3.5" />
                                Passer en trade en cours
                              </button>
                            )}
                            {trade.status === "En cours" && (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    sendOrderToMt5({
                                      tradeId: trade.id,
                                      pair: trade.pair,
                                      direction: trade.direction,
                                      lotSize: trade.lot_size ?? 0,
                                      stopLoss: trade.stop_loss,
                                      takeProfit: trade.take_profit,
                                    })
                                  }
                                  disabled={!!trade.mt5_ticket || !trade.lot_size || !trade.stop_loss || !trade.take_profit || busy === `mt5-${trade.id}`}
                                  className="btn-jade inline-flex items-center gap-1.5 h-8 px-3 text-[12px] font-medium cursor-pointer"
                                >
                                  <Send className="size-3.5" />
                                  {trade.mt5_ticket ? `MT5 #${trade.mt5_ticket}` : "Envoyer sur MT5 (mobile)"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => copyForMt5Mobile(trade.pair, trade.direction, trade.lot_size, trade.stop_loss, trade.take_profit)}
                                  className="btn-surface inline-flex items-center gap-1.5 h-8 px-3 text-[12px] font-medium cursor-pointer"
                                >
                                  <Copy className="size-3.5" />
                                  Copier pour MT5
                                </button>
                                <button
                                  type="button"
                                  onClick={() => patchTrade(trade.id, { is_breakeven: !trade.is_breakeven }, "Statut BE mis à jour.")}
                                  className="h-8 px-3 rounded-[8px] border border-[var(--info-border)] bg-[var(--info-bg)] text-[var(--info)] text-[12px] font-medium cursor-pointer"
                                >
                                  {trade.is_breakeven ? "Retirer BE" : "Passer à BE"}
                                </button>
                                {trade.mt5_ticket && (
                                  <button
                                    type="button"
                                    disabled={busy === `mt5-act-${trade.id}`}
                                    onClick={() => void runMt5PositionAction(trade, "close")}
                                    className="h-8 px-3 rounded-[8px] border border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger)] text-[12px] font-semibold disabled:opacity-50 cursor-pointer"
                                  >
                                    {busy === `mt5-act-${trade.id}` ? "Clôture MT5…" : "Clôturer sur MT5"}
                                  </button>
                                )}
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                const input = window.prompt("Ratio atteint sur le Take Profit (ex: 2.65) :", "2.5");
                                if (input !== null && !Number.isNaN(Number(input))) {
                                  patchTrade(trade.id, { status: "Take profit", result_r: Number(input) }, "Clôturé en Take profit.");
                                }
                              }}
                              className="h-8 px-3 rounded-[8px] border border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success)] text-[12px] font-medium cursor-pointer"
                            >
                              TP (+R)
                            </button>
                            <button type="button" onClick={() => patchTrade(trade.id, { status: "Gains", result_r: 0 }, "Clôturé BE.")} className="btn-surface h-8 px-3 text-[12px] cursor-pointer">
                              BE (0)
                            </button>
                            <button type="button" onClick={() => patchTrade(trade.id, { status: "Stop loss", result_r: -0.5 }, "SL réduit (-0.5R).")} className="h-8 px-3 rounded-[8px] border border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning)] text-[12px] font-medium cursor-pointer">
                              SL (-0.5)
                            </button>
                            <button type="button" onClick={() => patchTrade(trade.id, { status: "Stop loss", result_r: -1 }, "Stop loss (-1R).")} className="h-8 px-3 rounded-[8px] border border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger)] text-[12px] font-medium cursor-pointer">
                              SL (-1)
                            </button>
                            <button type="button" onClick={() => deleteTrade(trade.id)} className="ml-auto inline-flex items-center gap-1 h-8 px-2 text-[12px] text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer">
                              <Trash2 className="size-3.5" />
                            </button>
                          </div>

                          {/* Niveaux & Calculateur de position (actif dès que le trade est En cours, juste au-dessus de la checklist 12 points) */}
                          {trade.status === "En cours" && (() => {
                            const draft = tradeLevelsDraft[trade.id] ?? {
                              entry: trade.entry_price != null ? String(trade.entry_price) : "",
                              sl: trade.stop_loss != null ? String(trade.stop_loss) : "",
                              tp: trade.take_profit != null ? String(trade.take_profit) : "",
                            };
                            const eNum = draft.entry.trim() ? Number(draft.entry.replace(",", ".")) : null;
                            const sNum = draft.sl.trim() ? Number(draft.sl.replace(",", ".")) : null;
                            const tNum = draft.tp.trim() ? Number(draft.tp.replace(",", ".")) : null;
                            const riskAmt = Number(trade.risk_amount || risk.currentRiskAmount);
                            const sizing =
                              eNum && sNum && Number.isFinite(eNum) && Number.isFinite(sNum) && eNum !== sNum
                                ? estimateLotSize(trade.pair, eNum, sNum, riskAmt)
                                : null;
                            const rr =
                              eNum && sNum && tNum && Math.abs(eNum - sNum) > 0
                                ? Number((Math.abs(tNum - eNum) / Math.abs(eNum - sNum)).toFixed(2))
                                : null;
                            const setField = (field: "entry" | "sl" | "tp", val: string) =>
                              setTradeLevelsDraft((prev) => ({
                                ...prev,
                                [trade.id]: { ...draft, [field]: val },
                              }));

                            return (
                              <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface-inset)] p-4 space-y-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="text-[12.5px] font-semibold text-[var(--foreground)]">
                                    Niveaux &amp; Taille de position MT5
                                  </span>
                                  <span className="text-[11.5px] font-mono text-[var(--text-muted)]">
                                    Risque alloué : {trade.risk_pct} % ({formatEur(riskAmt)})
                                  </span>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
                                  <div>
                                    <label className="block text-[11.5px] text-[var(--text-secondary)] mb-1">Entrée</label>
                                    <input
                                      type="text"
                                      inputMode="decimal"
                                      value={draft.entry}
                                      onChange={(e) => setField("entry", e.target.value)}
                                      placeholder="1.08500"
                                      className="w-full h-9 rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)] px-2.5 text-[12.5px] font-mono text-[var(--foreground)]"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[11.5px] text-[var(--text-secondary)] mb-1">Stop Loss (SL)</label>
                                    <input
                                      type="text"
                                      inputMode="decimal"
                                      value={draft.sl}
                                      onChange={(e) => setField("sl", e.target.value)}
                                      placeholder="1.08150"
                                      className="w-full h-9 rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)] px-2.5 text-[12.5px] font-mono text-[var(--foreground)]"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[11.5px] text-[var(--text-secondary)] mb-1">Take Profit (TP)</label>
                                    <input
                                      type="text"
                                      inputMode="decimal"
                                      value={draft.tp}
                                      onChange={(e) => setField("tp", e.target.value)}
                                      placeholder="1.09500"
                                      className="w-full h-9 rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)] px-2.5 text-[12.5px] font-mono text-[var(--foreground)]"
                                    />
                                  </div>
                                  <button
                                    type="button"
                                    disabled={busy === `mt5-act-${trade.id}`}
                                    onClick={() => {
                                      if (trade.mt5_ticket && sNum && tNum) {
                                        void runMt5PositionAction(trade, "modify_sltp", { sl: sNum, tp: tNum });
                                      } else {
                                        patchTrade(
                                          trade.id,
                                          {
                                            entry_price: eNum,
                                            stop_loss: sNum,
                                            take_profit: tNum,
                                            lot_size: sizing?.lotSize ?? trade.lot_size,
                                          },
                                          "Niveaux et lot MT5 enregistrés."
                                        );
                                      }
                                    }}
                                    className="btn-jade h-9 px-3 text-[12px] font-medium disabled:opacity-50 cursor-pointer"
                                  >
                                    {trade.mt5_ticket
                                      ? busy === `mt5-act-${trade.id}`
                                        ? "Synchro MT5…"
                                        : "Appliquer SL/TP sur MT5"
                                      : "Enregistrer niveaux"}
                                  </button>
                                </div>
                                {sizing && (
                                  <div className="flex flex-wrap items-center gap-4 text-[12px] font-mono pt-1">
                                    <span className="text-[var(--text-secondary)]">
                                      SL : <strong className="text-[var(--foreground)]">{sizing.slPips} pips</strong>
                                    </span>
                                    <span className="text-[var(--brand-text)]">
                                      Lot MT5 : <strong>{sizing.lotSize}</strong>
                                    </span>
                                    {rr !== null && (
                                      <span className={rr >= 2.5 ? "text-[var(--success)]" : "text-[var(--warning)]"}>
                                        Ratio : <strong>{rr} R</strong>
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })()}

                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-[12px]">
                              <span className="font-medium text-[var(--foreground)]">Checklist 12 points</span>
                              <span className="font-mono text-[var(--text-muted)]">{checkedCount}/12</span>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                              {CHECKLIST_12_ITEMS.map((label, idx) => (
                                <label key={label} className="flex items-start gap-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--sidebar)] px-2.5 py-1.5 text-[12px] text-[var(--text-secondary)] cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(checklist[idx])}
                                    onChange={() => {
                                      const next = [...checklist];
                                      next[idx] = !next[idx];
                                      patchTrade(trade.id, { checklist_json: next });
                                    }}
                                    className="mt-0.5 accent-[#007F5F]"
                                  />
                                  <span className={checklist[idx] ? "line-through text-[var(--text-disabled)]" : ""}>{label}</span>
                                </label>
                              ))}
                            </div>
                          </div>

                          {/* 3 Graphiques de suivi (exactement comme Notion : Prise de position, Management, Clôture) */}
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            {(
                              [
                                { imgKey: "img_entry", noteKey: "notes_entry", label: "Graphique de la prise de position", imgVal: trade.img_entry, noteVal: trade.notes_entry },
                                { imgKey: "img_management", noteKey: "notes_management", label: "Graphique du management du trade", imgVal: trade.img_management, noteVal: trade.notes_management },
                                { imgKey: "img_exit", noteKey: "notes_exit", label: "Graphique de clôture de position", imgVal: trade.img_exit, noteVal: trade.notes_exit },
                              ] as const
                            ).map((sec) => (
                              <div
                                key={sec.imgKey}
                                onPaste={(e) => {
                                  const items = e.clipboardData?.items;
                                  if (!items) return;
                                  for (const item of items) {
                                    if (item.type.startsWith("image/")) {
                                      const f = item.getAsFile();
                                      if (f) {
                                        e.preventDefault();
                                        handleImageUpload(trade.id, sec.imgKey, f);
                                        break;
                                      }
                                    }
                                  }
                                }}
                                className="rounded-[12px] border border-[var(--border)] bg-[var(--surface-inset)] p-3 space-y-2"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <label className="text-[12px] font-semibold text-[var(--foreground)]">{sec.label}</label>
                                  {sec.imgVal && (
                                    <button
                                      type="button"
                                      onClick={() => patchTrade(trade.id, { [sec.imgKey]: null }, "Capture supprimée.")}
                                      className="text-[11px] text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                                    >
                                      Retirer
                                    </button>
                                  )}
                                </div>

                                {sec.imgVal ? (
                                  <button
                                    type="button"
                                    onClick={() => setLightboxImg({ title: `${trade.pair} · ${sec.label}`, src: sec.imgVal! })}
                                    className="block w-full overflow-hidden rounded-[8px] border border-[var(--border)] bg-[var(--surface)] cursor-zoom-in"
                                  >
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img src={sec.imgVal} alt={sec.label} className="w-full h-32 object-cover" />
                                  </button>
                                ) : (
                                  <div className="flex flex-col items-center justify-center gap-2 h-28 rounded-[10px] border border-dashed border-[var(--border-control)] bg-[var(--surface)] px-2 text-[12px] text-[var(--text-muted)]">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void pasteImageFromClipboard((_dataUrl, file) => {
                                          if (file) handleImageUpload(trade.id, sec.imgKey, file);
                                        })
                                      }
                                      className="btn-surface inline-flex items-center gap-1.5 h-7 px-2.5 text-[11.5px] font-medium cursor-pointer"
                                    >
                                      <Copy className="size-3 text-[var(--brand-primary)]" />
                                      Coller (Ctrl+V)
                                    </button>
                                    <label className="inline-flex items-center gap-1 text-[11.5px] hover:text-[var(--brand-text)] transition cursor-pointer">
                                      <ImagePlus className="size-3" />
                                      <span>ou importer</span>
                                      <input
                                        type="file"
                                        accept="image/*"
                                        className="hidden"
                                        onChange={(e) => {
                                          const f = e.target.files?.[0];
                                          if (f) handleImageUpload(trade.id, sec.imgKey, f);
                                        }}
                                      />
                                    </label>
                                  </div>
                                )}

                                <textarea
                                  defaultValue={sec.noteVal}
                                  onBlur={(e) => {
                                    if (e.target.value !== sec.noteVal) patchTrade(trade.id, { [sec.noteKey]: e.target.value }, "Notes enregistrées.");
                                  }}
                                  rows={2}
                                  placeholder="Commentaire sur cette étape..."
                                  className="w-full rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)] px-2.5 py-1.5 text-[12px]"
                                />
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}

                {data.trades.length === 0 && (
                  <div className="ac-card p-8 text-center text-[13px] text-[var(--text-muted)]">
                    Aucun trade enregistré. Clique sur « J&apos;ai pris ce trade » depuis le Pipeline ou crée un trade manuel.
                  </div>
                )}
                    </div>
                  </>
                );
              })()}
            </div>
          )}

          {tab === "journal" && journalSubTab === "stats" && (
            <AnalyticsView trades={data.trades} risk={risk} />
          )}

          {/* ==================== 3b. ANNONCES & ACTUALITÉS ==================== */}
          {tab === "news" && (
            <NewsView
              activePairs={Array.from(
                new Set([
                  ...data.opportunities
                    .filter((o) => o.phase === "Surveillance" || o.phase === "Construction" || o.phase === "En cours")
                    .map((o) => o.pair),
                  ...data.trades.filter((t) => t.status === "En cours").map((t) => t.pair),
                ])
              )}
              onAskPaco={(question, contextLabel) => askPaco({ message: question, contextLabel })}
            />
          )}

          {/* ==================== 3c. ALERTES PRIX H24 ==================== */}
          {tab === "alerts" && (
            <AlertsView
              opportunities={data.opportunities}
              openTrades={data.trades.filter((t) => t.status === "En cours")}
              mt5Accounts={mt5Accounts.map((a) => ({
                id: a.id,
                label: a.label,
                login: a.login,
                server: a.server,
                is_demo: a.account_mode === "demo",
              }))}
              currentRiskAmount={risk.currentRiskAmount}
              draft={alertDraft}
              onDraftConsumed={() => setAlertDraft(null)}
              onOpenChart={(pair, tf) => {
                setChartPair(pair);
                setChartTf(tf);
                setTab("charts");
              }}
              onNotify={notify}
            />
          )}

          {/* ==================== 4. PACO (IA INTERNE — conservé en mémoire) ==================== */}
          {pacoMounted && (
            <div className={tab === "paco" ? "" : "hidden"}>
              <PacoView
                draft={pacoDraft}
                onDraftConsumed={() => setPacoDraft(null)}
                onNotify={notify}
                onOpportunitySaved={() => void refresh()}
              />
            </div>
          )}

          {/* ==================== 4b. MÉTHODE (PLAYBOOK VISUEL) ==================== */}
          {tab === "playbook" && (
            <PlaybookView
              onZoom={(img) => setLightboxImg(img)}
              onAskPaco={(question, contextLabel) =>
                askPaco({ message: question, contextLabel })
              }
            />
          )}

          {/* ==================== 5. PARAMÈTRES ==================== */}
          {tab === "settings" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="ac-card p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="size-4 text-[var(--brand-primary)]" />
                  <h2 className="text-[14.5px] font-semibold text-[var(--foreground)]">Capital, Risque & Scan MT5</h2>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-[12px] font-medium text-[var(--foreground)] mb-1">Nom du compte</label>
                    <input value={accountNameInput} onChange={(e) => setAccountNameInput(e.target.value)} className="w-full h-9 rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)] px-3 text-[13px]" />
                  </div>

                  <div>
                    <label className="block text-[12px] font-medium text-[var(--foreground)] mb-1">Capital de départ (€)</label>
                    <input type="number" min={100} step={100} value={capitalInput} onChange={(e) => setCapitalInput(e.target.value)} className="w-full h-9 rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)] px-3 text-[13px] font-mono" />
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {[1000, 5000, 10000, 25000, 50000, 100000].map((preset) => (
                        <button key={preset} type="button" onClick={() => setCapitalInput(String(preset))} className="btn-surface px-2.5 py-1 text-[11.5px] font-mono cursor-pointer">
                          {formatEur(preset)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[12px] font-medium text-[var(--foreground)] mb-1">Risque de base (%)</label>
                      <input type="number" min={0.25} max={3} step={0.25} value={baseRiskInput} onChange={(e) => setBaseRiskInput(e.target.value)} className="w-full h-9 rounded-[8px] border border-[var(--border-control)] bg-[var(--input-bg)] px-3 text-[13px] font-mono" />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[var(--foreground)] mb-1">Quota / semaine</label>
                      <input type="number" min={1} max={50} step={1} value={weeklyQuotaInput} onChange={(e) => setWeeklyQuotaInput(e.target.value)} className="w-full h-9 rounded-[8px] border border-[var(--border-control)] bg-[var(--input-bg)] px-3 text-[13px] font-mono" />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[var(--foreground)] mb-1">Scan MT5 (heures, ≥ 0.5)</label>
                      <input type="number" min={0.5} max={24} step={0.5} value={scanHoursInput} onChange={(e) => setScanHoursInput(e.target.value)} className="w-full h-9 rounded-[8px] border border-[var(--border-control)] bg-[var(--input-bg)] px-3 text-[13px] font-mono" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[12px] font-medium text-[var(--foreground)] mb-1">Email alertes (Resend)</label>
                    <input type="email" value={emailInput} onChange={(e) => setEmailInput(e.target.value)} className="w-full h-9 rounded-[8px] border border-[var(--border-control)] bg-[var(--input-bg)] px-3 text-[13px]" />
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      updateSettings(
                        {
                          account_name: accountNameInput,
                          initial_capital: Number(capitalInput),
                          base_risk_pct: Number(baseRiskInput),
                          weekly_quota: Number(weeklyQuotaInput),
                          scan_interval_hours: Number(scanHoursInput),
                          alert_email: emailInput,
                        },
                        "Paramètres enregistrés."
                      )
                    }
                    disabled={busy === "settings"}
                    className="btn-jade inline-flex items-center gap-1.5 h-9 px-4 text-[13px] font-medium cursor-pointer"
                  >
                    <Check className="size-4" />
                    Enregistrer
                  </button>
                </div>
              </div>

              <div className="ac-card p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Activity className="size-4 text-[var(--brand-primary)]" />
                    <h2 className="text-[14.5px] font-semibold text-[var(--foreground)]">Comptes MetaTrader 5</h2>
                  </div>
                  <span className="text-[11px] text-[var(--text-muted)]">Identifiants chiffrés</span>
                </div>
                <p className="text-[12px] text-[var(--text-muted)]">Ajoute les comptes que tu veux utiliser. Le mot de passe n'est jamais réaffiché. Seuls les comptes en EUR peuvent envoyer des ordres pour appliquer correctement le risque.</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input aria-label="Nom du compte MT5" placeholder="Nom (ex. Démo principal)" value={mt5AccountForm.label} onChange={(e) => setMt5AccountForm({ ...mt5AccountForm, label: e.target.value })} className="h-9 rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)] px-3 text-[12px]" />
                  <input aria-label="Login MT5" inputMode="numeric" placeholder="Login MT5" value={mt5AccountForm.login} onChange={(e) => setMt5AccountForm({ ...mt5AccountForm, login: e.target.value })} className="h-9 rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)] px-3 text-[12px]" />
                  <input aria-label="Serveur MT5" placeholder="Serveur (ex. MetaQuotes-Demo)" value={mt5AccountForm.server} onChange={(e) => setMt5AccountForm({ ...mt5AccountForm, server: e.target.value })} className="h-9 rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)] px-3 text-[12px]" />
                  <input aria-label="Mot de passe MT5" type="password" autoComplete="new-password" placeholder="Mot de passe de trading" value={mt5AccountForm.password} onChange={(e) => setMt5AccountForm({ ...mt5AccountForm, password: e.target.value })} className="h-9 rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)] px-3 text-[12px]" />
                </div>
                <button type="button" onClick={saveMt5Account} disabled={busy === "mt5-account-save" || !mt5AccountForm.password} className="btn-jade h-9 px-3.5 text-[12px] font-medium disabled:opacity-50">Enregistrer le compte</button>
                {mt5Accounts.length === 0 ? <p className="rounded-lg bg-[var(--sidebar)] p-3 text-[12px] text-[var(--text-muted)]">Aucun compte MT5 ajouté.</p> : (
                  <div className="space-y-2">
                    {mt5Accounts.map((account) => (
                      <div key={account.id} className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--sidebar)] p-3 space-y-2">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div><p className="text-[12.5px] font-semibold text-[var(--foreground)]">{account.label} · {account.login}</p><p className="text-[11.5px] text-[var(--text-muted)]">{account.server}{account.balance != null ? ` · ${new Intl.NumberFormat("fr-FR", { style: "currency", currency: account.currency || "EUR" }).format(Number(account.balance))}` : ""}</p></div>
                          <span className={`text-[11px] font-medium ${account.connection_status === "connected" ? "text-[var(--success)]" : account.connection_status === "failed" ? "text-[var(--danger)]" : "text-[var(--text-muted)]"}`}>{account.connection_status === "connected" ? `Connecté · ${account.account_mode === "real" ? "RÉEL" : account.account_mode === "contest" ? "CONTEST" : "DÉMO"}` : account.connection_status === "pending" ? "Test en cours…" : account.connection_status === "failed" ? "Échec de connexion" : "À tester"}</span>
                        </div>
                        {account.connection_message && <p className="text-[11px] text-[var(--text-muted)]">{account.connection_message}</p>}
                        <div className="flex flex-wrap gap-2">
                          <button type="button" disabled={busy === `mt5-test-${account.id}`} onClick={() => testMt5Account(account.id)} className="btn-surface h-8 px-2.5 text-[11.5px]">{busy === `mt5-test-${account.id}` ? "Test…" : "Tester la connexion"}</button>
                          {account.connection_status === "connected" && <button type="button" disabled={account.currency !== "EUR"} onClick={() => chooseMt5ScanAccount(account.id)} className={`h-8 px-2.5 rounded-lg text-[11.5px] ${account.scan_enabled ? "bg-[var(--brand-soft)] text-[var(--brand-text)]" : "btn-surface"}`}>{account.scan_enabled ? "Compte de scan" : "Utiliser pour les scans"}</button>}
                          <button type="button" onClick={() => removeMt5Account(account)} className="h-8 px-2.5 rounded-lg text-[11.5px] text-[var(--danger)]">Retirer</button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="ac-card p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Clock className="size-4 text-[var(--brand-primary)]" />
                    <h2 className="text-[14.5px] font-semibold text-[var(--foreground)]">Alertes Resend</h2>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[12px] text-[var(--text-muted)]">
                      Scan : {settings.last_scan_at ? new Date(settings.last_scan_at).toLocaleString("fr-FR") : "En attente"}
                    </span>
                    <button
                      type="button"
                      onClick={() => sendAlertEmail("sunday_briefing")}
                      disabled={busy === "mail-briefing"}
                      className="btn-jade inline-flex items-center gap-1.5 h-8 px-3 text-[12px] font-medium disabled:opacity-50 cursor-pointer"
                    >
                      <Mail className="size-3.5" />
                      {busy === "mail-briefing" ? "Envoi..." : "Briefing email"}
                    </button>
                  </div>
                </div>

                {data.alertLogs.length === 0 ? (
                  <p className="text-[12.5px] text-[var(--text-muted)]">Aucun email envoyé pour le moment.</p>
                ) : (
                  <div className="space-y-2">
                    {data.alertLogs.map((log) => (
                      <div key={log.id} className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--sidebar)] p-3 text-[12px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-[var(--foreground)]">{log.subject}</span>
                          <span className={log.status === "sent" ? "text-[var(--success)] font-medium" : "text-[var(--danger)] font-medium"}>
                            {log.status === "sent" ? "Envoyé" : "Erreur"}
                          </span>
                        </div>
                        <p className="text-[var(--text-muted)] mt-0.5">{log.recipient} · {new Date(log.created_at).toLocaleString("fr-FR")}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Sécurité : Changement du mot de passe du Dashboard */}
              <div className="ac-card p-5 space-y-4 lg:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Lock className="size-4 text-[var(--brand-primary)]" />
                    <h2 className="text-[14.5px] font-semibold text-[var(--foreground)]">
                      Sécurité · Mot de passe du Dashboard
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    className="btn-surface inline-flex items-center gap-1.5 h-8 px-2.5 text-[12px] font-medium cursor-pointer"
                  >
                    {showPw ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                    {showPw ? "Masquer" : "Afficher"}
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[12px] font-medium text-[var(--foreground)] mb-1">
                      Mot de passe actuel
                    </label>
                    <input
                      type={showPw ? "text" : "password"}
                      autoComplete="current-password"
                      value={pwCurrent}
                      onChange={(e) => setPwCurrent(e.target.value)}
                      placeholder="Mot de passe actuel"
                      className="w-full h-10 rounded-[9px] border border-[var(--border-control)] bg-[var(--input-bg)] px-3 text-[13px] text-[var(--foreground)] focus:outline-none focus:border-[var(--brand-primary)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-[var(--foreground)] mb-1">
                      Nouveau mot de passe
                    </label>
                    <input
                      type={showPw ? "text" : "password"}
                      autoComplete="new-password"
                      value={pwNew}
                      onChange={(e) => setPwNew(e.target.value)}
                      placeholder="8 caractères minimum"
                      className="w-full h-10 rounded-[9px] border border-[var(--border-control)] bg-[var(--input-bg)] px-3 text-[13px] text-[var(--foreground)] focus:outline-none focus:border-[var(--brand-primary)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-[var(--foreground)] mb-1">
                      Confirmer le nouveau mot de passe
                    </label>
                    <input
                      type={showPw ? "text" : "password"}
                      autoComplete="new-password"
                      value={pwConfirm}
                      onChange={(e) => setPwConfirm(e.target.value)}
                      placeholder="Répète le nouveau mot de passe"
                      className="w-full h-10 rounded-[9px] border border-[var(--border-control)] bg-[var(--input-bg)] px-3 text-[13px] text-[var(--foreground)] focus:outline-none focus:border-[var(--brand-primary)]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <span className="inline-flex items-center gap-1.5 text-[12px] text-[var(--text-secondary)]">
                    <ShieldCheck className="size-3.5 text-[var(--success)] shrink-0" />
                    Stockage haché scrypt salé dans Neon · Effet immédiat à la prochaine connexion
                  </span>
                  <button
                    type="button"
                    disabled={busy === "password-change" || !pwCurrent || !pwNew || !pwConfirm}
                    onClick={() => void changeDashboardPassword()}
                    className="btn-jade inline-flex items-center gap-1.5 h-9 px-4 text-[13px] font-medium disabled:opacity-45 cursor-pointer"
                  >
                    <Lock className="size-3.5" />
                    {busy === "password-change" ? "Mise à jour…" : "Changer le mot de passe"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>

        {/* FXED-style Desktop Terminal Status Bar */}
        <footer
          aria-label="Barre de statut terminal"
          className={`hidden lg:flex fixed bottom-0 right-0 z-20 h-8 items-center justify-between gap-4 border-t border-[var(--border)] bg-[var(--topbar)] px-5 text-[11px] font-mono text-[var(--text-muted)] transition-[left] duration-200 ${
            collapsed ? "left-[72px]" : "left-64"
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex items-center gap-1.5 text-[var(--foreground)]">
              <span
                className={`size-1.5 rounded-full ${
                  mt5Accounts.some((a) => a.connection_status === "connected")
                    ? "bg-[var(--brand-primary)]"
                    : "bg-[var(--warning)]"
                }`}
              />
              <span>
                {mt5Accounts.some((a) => a.connection_status === "connected") ? "MT5 Connecté" : "MT5 En attente"}
              </span>
            </span>
            <span className="text-[var(--border-control)]">|</span>
            <ParisClock />
            <span className="text-[var(--border-control)]">|</span>
            <span className="truncate">
              Palier <strong className="text-[var(--foreground)]">{risk.currentRiskPct}%</strong> ({formatEur(risk.currentRiskAmount)})
            </span>
          </div>
          <div className="flex items-center gap-4 overflow-hidden">
            {data.opportunities.slice(0, 4).map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => setTab("pipeline")}
                className="inline-flex items-center gap-1.5 hover:text-[var(--foreground)] transition cursor-pointer shrink-0"
              >
                <span className="text-[var(--foreground)] font-medium">{o.pair}</span>
                <span className={o.direction === "Achat" ? "text-[var(--success)]" : "text-[var(--danger)]"}>
                  {Number(o.estimated_rr).toFixed(1)}R
                </span>
              </button>
            ))}
          </div>
        </footer>
      </div>

      <nav
        aria-label="Navigation principale mobile"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border)] bg-[var(--topbar)] px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:hidden"
      >
        <ul className="mx-auto flex items-center gap-1 overflow-x-auto">
          {navItems
            .filter((i) => i.key !== "settings")
            .map((item) => {
            const Icon = item.icon;
            const isActive = tab === item.key;
            const showDot = (item.key === "radar" || item.key === "pipeline") && activeOppCount > 0;
            const shortLabel = item.key === "radar" ? "Radar" : item.label;
            return (
              <li key={item.key} className="min-w-[64px] flex-1 shrink-0">
                <button
                  type="button"
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => setTab(item.key)}
                  className={`relative flex min-h-12 w-full flex-col items-center justify-center gap-1 rounded-xl px-1.5 text-[10.5px] font-medium transition-colors cursor-pointer ${
                    isActive
                      ? "bg-[var(--surface-selected)] text-[var(--foreground)] font-semibold"
                      : "text-[var(--text-muted)] hover:text-[var(--foreground)]"
                  }`}
                >
                  <span className="relative">
                    <Icon active={isActive} className="size-[19px]" />
                    {showDot && (
                      <span className="absolute -right-1 -top-0.5 size-2 rounded-full bg-[var(--brand-primary)]" />
                    )}
                  </span>
                  <span className="truncate">{shortLabel}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      {orderDraft && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-labelledby="mt5-order-title">
          <div className="ac-card w-full max-w-lg space-y-4 p-5">
            <div className="flex items-start justify-between gap-3">
              <div><h2 id="mt5-order-title" className="text-[16px] font-semibold">Envoyer un ordre MT5</h2><p className="mt-1 text-[12px] text-[var(--text-muted)]">Vérifie le compte et les niveaux avant la confirmation finale.</p></div>
              <button type="button" aria-label="Fermer" onClick={() => setOrderDraft(null)} className="rounded-lg p-1 hover:bg-[var(--surface-hover)]"><X className="size-4" /></button>
            </div>
            <label className="block text-[12px] font-medium">Compte destinataire
              <select value={orderAccountId} onChange={(e) => setOrderAccountId(e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-[var(--border-control)] bg-[var(--surface)] px-3 text-[13px]">
                {mt5Accounts.filter((account) => account.connection_status === "connected").map((account) => <option key={account.id} value={String(account.id)}>{account.label} · {account.login} · {account.server} · {account.account_mode === "real" ? "RÉEL" : account.account_mode === "contest" ? "CONTEST" : "DÉMO"}</option>)}
              </select>
            </label>
            <div className="rounded-lg bg-[var(--sidebar)] p-3 text-[13px]">
              <p className="font-semibold">{orderDraft.direction} {orderDraft.pair} · {orderDraft.lotSize} lot</p>
              <p className="mt-1 text-[var(--text-muted)]">Stop loss : {orderDraft.stopLoss} · Take profit : {orderDraft.takeProfit}</p>
            </div>
            {mt5Accounts.find((account) => String(account.id) === String(orderAccountId))?.account_mode === "real" && <p className="rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3 text-[12px] font-semibold text-[var(--danger)]">Compte réel sélectionné : l'ordre affectera de l'argent réel.</p>}
            <p className="text-[11.5px] text-[var(--text-muted)]">Aucun ordre ne part avant le bouton ci-dessous et la confirmation finale avec le nom du compte.</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setOrderDraft(null)} className="btn-surface h-9 px-3 text-[12px]">Annuler</button>
              <button type="button" disabled={!!busy?.startsWith("mt5-")} onClick={confirmOrderToMt5} className="btn-jade h-9 px-3.5 text-[12px] font-medium">Confirmer et envoyer</button>
            </div>
          </div>
        </div>
      )}

      {/* Studio d'analyse plein écran (En consultation — ne disparaît pas tant que tu ne valides pas) */}
      {studioOpp && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-2 sm:p-4"
          onPaste={(e) => {
            const item = Array.from(e.clipboardData.items).find((it) => it.type.startsWith("image/"));
            const file = item?.getAsFile();
            if (file) {
              compressImageFile(file, (dataUrl) => {
                setStudioImg(dataUrl);
                notify("ok", "Capture collée dans le Studio d'analyse.");
              });
            }
          }}
        >
          <div className="w-full max-w-[1360px] max-h-[95vh] flex flex-col rounded-[16px] bg-[var(--surface)] border border-[var(--border)] shadow-lg overflow-hidden">
            {/* Studio Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-b border-[var(--border)] bg-[var(--sidebar)]">
              <div className="flex items-center gap-2.5">
                <span className="text-[15px] font-bold text-[var(--foreground)]">{studioOpp.pair}</span>
                <span className="text-[12px] font-mono px-2 py-0.5 rounded-md bg-[var(--info-bg)] text-[var(--info)] border border-[var(--info-border)] font-medium">
                  En consultation · {studioOpp.timeframe}
                </span>
                <span className="text-[12.5px] text-[var(--text-secondary)]">
                  {studioOpp.direction} · {studioOpp.foundation} · Ratio <strong className="font-mono">{Number(studioOpp.estimated_rr).toFixed(2)} R</strong>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    updateOppPhase(studioOpp.id, "Surveillance", "Remis en Surveillance.");
                    setStudioOpp(null);
                  }}
                  className="btn-surface h-8 px-3 text-[12px] font-medium cursor-pointer"
                >
                  Laisser en surveillance
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateOppPhase(studioOpp.id, "Rejeté", "Opportunité rejetée.");
                    setStudioOpp(null);
                  }}
                  className="h-8 px-3 rounded-[8px] border border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger)] text-[12px] font-medium cursor-pointer"
                >
                  Rejeter
                </button>
                <button
                  type="button"
                  onClick={() =>
                    takeOpportunity(studioOpp, {
                      checklist: studioChecklist,
                      imgEntry: studioImg,
                      noteEntry: studioNote,
                    })
                  }
                  disabled={busy === `take-${studioOpp.id}`}
                  className="btn-jade inline-flex items-center gap-1.5 h-8 px-3.5 text-[12.5px] font-medium cursor-pointer"
                >
                  <CheckCircle2 className="size-3.5" />
                  Valider et prendre position
                </button>
                <button
                  type="button"
                  onClick={() => setStudioOpp(null)}
                  className="inline-flex size-8 items-center justify-center rounded-lg hover:bg-[var(--surface-hover)] cursor-pointer"
                  aria-label="Fermer"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>

            {/* Studio Body: Large Real TradingView Chart + Right Validation Column */}
            <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-4 p-4 bg-[var(--background)]">
              <div className="lg:col-span-8 space-y-3">
                <TradingViewChart pair={studioOpp.pair} timeframe={studioOpp.timeframe} height={580} theme={theme} />
                <div className="ac-card p-3.5 text-[12.5px] text-[var(--foreground)]">
                  <strong>Condition :</strong> {studioOpp.trigger_condition}
                </div>
              </div>

              <div className="lg:col-span-4 space-y-3">
                {/* Capture d'entrée (Ctrl+V ou fichier) */}
                <div className="ac-card p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[12.5px] font-semibold text-[var(--foreground)]">Capture de prise de position</span>
                    <span className="text-[11px] text-[var(--text-muted)]">Ctrl+V ou fichier</span>
                  </div>
                  {studioImg ? (
                    <div className="space-y-1.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={studioImg} alt="Capture entrée" className="w-full h-36 object-cover rounded-[8px] border border-[var(--border)]" />
                      <button type="button" onClick={() => setStudioImg(null)} className="text-[11.5px] text-[var(--danger)] cursor-pointer">
                        Retirer la capture
                      </button>
                    </div>
                  ) : (
                    <label className="flex flex-col items-center justify-center h-28 rounded-[8px] border border-dashed border-[var(--border-control)] bg-[var(--sidebar)] text-[12px] text-[var(--text-muted)] hover:border-[#007F5F] cursor-pointer text-center px-3">
                      <ImagePlus className="size-4 mb-1" />
                      <span>Fais Win+Shift+S puis Ctrl+V ici, ou clique pour importer</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) compressImageFile(f, setStudioImg);
                        }}
                      />
                    </label>
                  )}
                  <textarea
                    value={studioNote}
                    onChange={(e) => setStudioNote(e.target.value)}
                    rows={2}
                    placeholder="Note d'analyse avant validation..."
                    className="w-full rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)] px-2.5 py-1.5 text-[12px]"
                  />

                  <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                    <input
                      value={studioNews}
                      onChange={(e) => setStudioNews(e.target.value)}
                      placeholder="Annonce économique (ex. Mercredi 14h30 USD)..."
                      className="w-full h-8 rounded-[8px] border border-[var(--warning-border)] bg-[var(--warning-bg)]/50 px-2.5 text-[12px]"
                    />
                    <input
                      value={studioTvUrl}
                      onChange={(e) => setStudioTvUrl(e.target.value)}
                      placeholder="Lien de ton graphique TradingView (pour garder tes tracés)..."
                      className="w-full h-8 rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)] px-2.5 text-[12px]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        patchOpportunity(
                          studioOpp.id,
                          {
                            analysis_img: studioImg,
                            tv_chart_url: studioTvUrl,
                            news_warning: studioNews,
                            comment: studioNote,
                          },
                          "Analyse, capture et annonces sauvegardées sur la fiche."
                        )
                      }
                      className="btn-surface w-full h-8 text-[12px] font-medium cursor-pointer"
                    >
                      Sauvegarder mon analyse (sans prendre position)
                    </button>
                  </div>
                </div>

                {/* Checklist 12 points avant validation */}
                <div className="ac-card p-4 space-y-2">
                  <div className="flex items-center justify-between text-[12.5px]">
                    <span className="font-semibold text-[var(--foreground)]">Checklist avant validation</span>
                    <span className="font-mono text-[var(--brand-text)] font-medium">
                      {studioChecklist.filter(Boolean).length}/12
                    </span>
                  </div>
                  <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
                    {CHECKLIST_12_ITEMS.map((label, idx) => (
                      <label key={label} className="flex items-start gap-2 rounded-[8px] bg-[var(--sidebar)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-[11.5px] text-[var(--text-secondary)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={studioChecklist[idx]}
                          onChange={() => {
                            const next = [...studioChecklist];
                            next[idx] = !next[idx];
                            setStudioChecklist(next);
                          }}
                          className="mt-0.5 accent-[#007F5F]"
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox plein écran pour les captures du journal */}
      {lightboxImg && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setLightboxImg(null)}
        >
          <div
            className="max-w-6xl w-full bg-[var(--surface)] rounded-[16px] overflow-hidden border border-[var(--border)] shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border)]">
              <span className="text-[13.5px] font-semibold text-[var(--foreground)]">{lightboxImg.title}</span>
              <button
                type="button"
                onClick={() => setLightboxImg(null)}
                className="inline-flex size-8 items-center justify-center rounded-lg hover:bg-[var(--surface-hover)] cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="p-4 bg-[#F8FAFC] dark:bg-[#111216] flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={lightboxImg.src} alt={lightboxImg.title} className="w-full max-h-[84vh] object-contain rounded-lg" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
