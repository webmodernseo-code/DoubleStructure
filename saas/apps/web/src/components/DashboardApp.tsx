"use client";

import { useState, useMemo } from "react";
import {
  Activity,
  BarChart3,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Layers,
  Mail,
  Menu,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import { OpportunityChart, type CandlePoint } from "./OpportunityChart";
import { CHECKLIST_12_ITEMS, FOREX_28_PAIRS, S2_TYPES, TIMEFRAMES } from "@/lib/constants";
import { estimateLotSize, type AccountSettings, type RiskSummary, type TradeRow } from "@/lib/risk";

export interface OpportunityRow {
  id: number;
  pair: string;
  phase: "Construction" | "Surveillance" | "En cours" | "Clôturé" | "Rejeté";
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
  candles_json: CandlePoint[] | null;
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

interface DashboardData {
  settings: AccountSettings;
  risk: RiskSummary;
  opportunities: OpportunityRow[];
  trades: TradeRow[];
  alertLogs: AlertLogRow[];
}

type TabKey = "pilote" | "pipeline" | "journal" | "stats" | "settings";

function formatEur(val: number): string {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(val);
}

export function DashboardApp({ initialData }: { initialData: DashboardData }) {
  const [data, setData] = useState<DashboardData>(initialData);
  const [tab, setTab] = useState<TabKey>("pilote");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [phaseFilter, setPhaseFilter] = useState<string>("Actives");
  const [expandedTradeId, setExpandedTradeId] = useState<number | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Settings form state
  const [capitalInput, setCapitalInput] = useState<string>(String(initialData.settings.initial_capital));
  const [accountNameInput, setAccountNameInput] = useState<string>(initialData.settings.account_name);
  const [baseRiskInput, setBaseRiskInput] = useState<string>(String(initialData.settings.base_risk_pct));
  const [scanHoursInput, setScanHoursInput] = useState<string>(String(initialData.settings.scan_interval_hours));
  const [emailInput, setEmailInput] = useState<string>(initialData.settings.alert_email);

  // Quick manual trade form state
  const [showNewTrade, setShowNewTrade] = useState(false);
  const [newTradePair, setNewTradePair] = useState<string>("USD/CAD");
  const [newTradeTf, setNewTradeTf] = useState<string>("M30");
  const [newTradeDir, setNewTradeDir] = useState<"Achat" | "Vente">("Vente");
  const [newTradeS2, setNewTradeS2] = useState<string>("Consolidation");
  const [newTradeFound, setNewTradeFound] = useState<string>("Structure détachée");
  const [newTradeEntryType, setNewTradeEntryType] = useState<"Cassure directe" | "Pullback">("Cassure directe");

  const notify = (type: "ok" | "err", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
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

  const takeOpportunity = async (opp: OpportunityRow) => {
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
          notes_entry: opp.trigger_condition,
          notes_management: opp.management_zones,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Erreur lors de l'enregistrement");
      await refresh();
      setExpandedTradeId(json.trade.id);
      setTab("journal");
      notify("ok", `${opp.pair} ajouté au Journal (lot conseillé ${lotSize}).`);
    } catch (e) {
      notify("err", e instanceof Error ? e.message : "Erreur");
    } finally {
      setBusy(null);
    }
  };

  const createManualTrade = async () => {
    setBusy("create-trade");
    try {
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
          status: "En cours",
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Erreur");
      setShowNewTrade(false);
      await refresh();
      setExpandedTradeId(json.trade.id);
      notify("ok", "Fiche trade créée dans le journal.");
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
      if (!res.ok) throw new Error(json.error || "Erreur de mise à jour");
      await refresh();
      if (msg) notify("ok", msg);
    } catch (e) {
      notify("err", e instanceof Error ? e.message : "Erreur");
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

  const filteredOpps = useMemo(() => {
    if (phaseFilter === "Actives") {
      return data.opportunities.filter((o) => o.phase === "Surveillance" || o.phase === "Construction" || o.phase === "En cours");
    }
    if (phaseFilter === "Toutes") return data.opportunities;
    return data.opportunities.filter((o) => o.phase === phaseFilter);
  }, [data.opportunities, phaseFilter]);

  // Statistics rollups mirroring Notion's 9 tables
  const statGroups = useMemo(() => {
    const closed = data.trades.filter(
      (t) => t.status === "Take profit" || t.status === "Gains" || t.status === "Stop loss"
    );
    const build = (keyFn: (t: TradeRow) => string) => {
      const map = new Map<string, { label: string; count: number; wins: number; losses: number; sumR: number; sumPct: number }>();
      for (const t of closed) {
        const label = keyFn(t) || "Non renseigné";
        const cur = map.get(label) || { label, count: 0, wins: 0, losses: 0, sumR: 0, sumPct: 0 };
        const r = Number(t.result_r ?? 0);
        const pct = Number(t.result_pct ?? 0);
        cur.count += 1;
        if (r > 0) cur.wins += 1;
        if (r < 0) cur.losses += 1;
        cur.sumR = Number((cur.sumR + r).toFixed(2));
        cur.sumPct = Number((cur.sumPct + pct).toFixed(2));
        map.set(label, cur);
      }
      return Array.from(map.values()).sort((a, b) => b.sumR - a.sumR);
    };

    return [
      { title: "Actifs", rows: build((t) => t.pair) },
      { title: "Unités de temps", rows: build((t) => t.timeframe) },
      { title: "Structure 1", rows: build((t) => t.structure_1) },
      { title: "Structure 2", rows: build((t) => t.structure_2) },
      { title: "Fondation (Détachée vs 2 en 1)", rows: build((t) => t.foundation) },
      { title: "Type d'entrée", rows: build((t) => t.entry_type) },
      { title: "Jours de la semaine", rows: build((t) => t.day_of_week) },
      { title: "Mois", rows: build((t) => t.month_name) },
      { title: "Heures d'entrée", rows: build((t) => t.entry_hour) },
    ];
  }, [data.trades]);

  const { settings, risk } = data;

  const activeOppCount = data.opportunities.filter(
    (o) => o.phase === "Surveillance" || o.phase === "Construction"
  ).length;

  const navItems: { key: TabKey; label: string; icon: typeof Activity; badge?: number }[] = [
    { key: "pilote", label: "Tableau de bord", icon: Activity },
    { key: "pipeline", label: "Pipeline", icon: Target, badge: activeOppCount },
    { key: "journal", label: "Journal", icon: BookOpen, badge: data.trades.length },
    { key: "stats", label: "Statistiques", icon: BarChart3 },
    { key: "settings", label: "Paramètres", icon: Settings },
  ];

  const tabMeta: Record<TabKey, { title: string; subtitle: string }> = {
    pilote: {
      title: "Tableau de bord",
      subtitle: `${settings.account_name} · Capital de départ ${formatEur(risk.initialCapital)} · Priorité M30 / H1 / H2`,
    },
    pipeline: {
      title: "Pipeline des opportunités",
      subtitle: `Scan MT5 toutes les ${settings.scan_interval_hours} h (8h–21h Paris) · Lot calculé sur palier ${risk.currentRiskPct} %`,
    },
    journal: {
      title: "Journal Double Structure",
      subtitle: "Checklist 12 points, gestion Break-Even et saisie rapide du ratio R",
    },
    stats: {
      title: "Statistiques",
      subtitle: "Récolte de données automatique par actif, unité de temps, structure et horaire",
    },
    settings: {
      title: "Paramètres & Alertes",
      subtitle: `Capital dynamique, fréquence de scan et notifications Resend (${settings.alert_email})`,
    },
  };

  const SidebarContent = (
    <div className="flex flex-col h-full">
      {/* Brand */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-gray-200">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-gray-900 text-white flex items-center justify-center shrink-0">
            <Layers className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-gray-900 truncate leading-tight">Double Structure</p>
            <p className="text-xs text-gray-500 truncate">{settings.account_name} · {formatEur(risk.initialCapital)}</p>
          </div>
        </div>
        <button
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-gray-500 hover:bg-gray-100"
          aria-label="Fermer le menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {navItems.map(({ key, label, icon: Icon, badge }) => {
          const active = tab === key;
          return (
            <button
              key={key}
              onClick={() => {
                setTab(key);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-medium transition ${
                active
                  ? "bg-gray-900 text-white shadow-2xs"
                  : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon className="w-4 h-4 shrink-0" />
                {label}
              </span>
              {badge !== undefined && (
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[11px] font-semibold ${
                    active ? "bg-white/15 text-white" : "bg-gray-100 text-gray-600"
                  }`}
                >
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Controls: Quota + Pause + Briefing */}
      <div className="p-3 border-t border-gray-200 space-y-3 bg-gray-50/50">
        <div className="rounded-lg border border-gray-200 bg-white p-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-gray-500">Quota semaine</span>
            <span className="font-bold text-gray-900">{risk.weeklyTakenCount} / {risk.weeklyQuota}</span>
          </div>
          <div className="grid grid-cols-3 gap-1">
            {[1, 2, 3].map((q) => (
              <button
                key={q}
                onClick={() => updateSettings({ weekly_quota: q }, `Objectif hebdomadaire réglé sur ${q} opportunité${q > 1 ? "s" : ""}.`)}
                className={`h-7 rounded-md text-xs font-medium border transition ${
                  settings.weekly_quota === q
                    ? "bg-gray-900 text-white border-gray-900"
                    : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                }`}
              >
                Max {q}
              </button>
            ))}
          </div>
          <div className="pt-1.5 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
            <span>Palier actif</span>
            <span className="font-semibold text-gray-900">{risk.currentRiskPct} % ({formatEur(risk.currentRiskAmount)})</span>
          </div>
        </div>

        <button
          onClick={() =>
            updateSettings(
              { paused_until_sunday: !settings.paused_until_sunday },
              !settings.paused_until_sunday
                ? "Alertes mises en pause jusqu'au prochain dimanche."
                : "Suivi des opportunités réactivé."
            )
          }
          className={`w-full inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-lg border text-xs font-medium transition ${
            settings.paused_until_sunday
              ? "bg-amber-50 border-amber-200 text-amber-800"
              : "bg-white border-gray-200 text-gray-700 hover:bg-gray-50"
          }`}
        >
          {settings.paused_until_sunday ? (
            <>
              <PlayCircle className="w-3.5 h-3.5" />
              Reprendre les alertes
            </>
          ) : (
            <>
              <PauseCircle className="w-3.5 h-3.5" />
              Stop jusqu&apos;à dimanche
            </>
          )}
        </button>

        <button
          onClick={() => sendAlertEmail("sunday_briefing")}
          disabled={busy === "mail-briefing"}
          className="w-full inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-lg bg-gray-900 text-white text-xs font-medium hover:bg-gray-800 disabled:opacity-50"
        >
          <Mail className="w-3.5 h-3.5" />
          {busy === "mail-briefing" ? "Envoi..." : "Envoyer briefing email"}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50/50 flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 bg-white border-r border-gray-200 z-30">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="fixed inset-0 bg-gray-900/30" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full border-r border-gray-200 z-50">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 lg:pl-64 flex flex-col">
        {/* Clean Top Header Bar */}
        <header className="sticky top-0 z-20 h-14 bg-white/90 backdrop-blur border-b border-gray-200 px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 shrink-0"
              aria-label="Ouvrir le menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="text-sm font-bold text-gray-900 truncate">{tabMeta[tab].title}</h1>
              <p className="text-xs text-gray-500 truncate hidden sm:block">{tabMeta[tab].subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium ${
                risk.canTakeNewTrade
                  ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                  : "bg-amber-50 border-amber-200 text-amber-800"
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${risk.canTakeNewTrade ? "bg-emerald-600" : "bg-amber-600"}`} />
              {risk.canTakeNewTrade ? `Suivi actif (${risk.weeklyTakenCount}/${risk.weeklyQuota})` : "En pause / Quota atteint"}
            </span>
            <button
              onClick={refresh}
              disabled={busy === "refresh"}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-gray-200 bg-white text-xs font-medium text-gray-700 hover:bg-gray-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${busy === "refresh" ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">Actualiser</span>
            </button>
          </div>
        </header>

        <main className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Toast feedback */}
        {toast && (
          <div
            className={`rounded-xl border px-4 py-2.5 text-xs font-medium flex items-center justify-between ${
              toast.type === "ok"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-red-50 border-red-200 text-red-800"
            }`}
          >
            <span>{toast.text}</span>
          </div>
        )}

        {/* Active Status Banner when quota reached or paused */}
        {risk.blockReason && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="flex items-center gap-2.5 text-xs text-amber-900">
              <ShieldCheck className="w-4 h-4 shrink-0 text-amber-700" />
              <span>
                <strong>Mode protection actif :</strong> {risk.blockReason}
              </span>
            </div>
            {settings.paused_until_sunday && (
              <button
                onClick={() => updateSettings({ paused_until_sunday: false }, "Suivi réactivé.")}
                className="text-xs font-medium text-amber-900 underline self-start sm:self-auto"
              >
                Lever la pause
              </button>
            )}
          </div>
        )}

        {/* ==================== ONGLET 1 : PILOTE ==================== */}
        {tab === "pilote" && (
          <div className="space-y-6">
            {/* 4 KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-2xs">
                <p className="text-xs text-gray-500">Capital actuel</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">{formatEur(risk.currentBalance)}</p>
                <p className="text-xs mt-1 text-gray-500">
                  Départ : {formatEur(risk.initialCapital)} ·{" "}
                  <span className={risk.totalPnlPct >= 0 ? "text-emerald-600 font-medium" : "text-red-600 font-medium"}>
                    {risk.totalPnlPct >= 0 ? "+" : ""}
                    {risk.totalPnlPct} % ({risk.totalR >= 0 ? "+" : ""}
                    {risk.totalR} R)
                  </span>
                </p>
              </div>

              <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-2xs">
                <p className="text-xs text-gray-500">Quota de la semaine</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">
                  {risk.weeklyTakenCount} / {risk.weeklyQuota}
                </p>
                <p className="text-xs mt-1 text-gray-500">
                  {risk.canTakeNewTrade
                    ? "Alertes actives jusqu'à validation"
                    : "Focus Trade Management uniquement"}
                </p>
              </div>

              <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-2xs">
                <p className="text-xs text-gray-500">Palier Drawdown actif</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">
                  {risk.currentRiskPct} %{" "}
                  <span className="text-sm font-medium text-gray-500">({formatEur(risk.currentRiskAmount)})</span>
                </p>
                <p className="text-xs mt-1 text-gray-500">
                  Série : {risk.lossStreak > 0 ? `${risk.lossStreak} perte(s)` : `${risk.winStreak} gain(s)`} · Ouvert : {risk.openRiskPct} %
                </p>
              </div>

              <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-2xs">
                <p className="text-xs text-gray-500">Profit Management (mois)</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">
                  {risk.monthlyCurrentPct >= 0 ? "+" : ""}
                  {risk.monthlyCurrentPct} %
                </p>
                <p className="text-xs mt-1 text-gray-500">
                  Sommet : +{risk.monthlyPeakPct} % ·{" "}
                  {risk.monthlyFloorPct !== null ? `Plancher : +${risk.monthlyFloorPct} %` : "Aucun palier verrouillé"}
                </p>
              </div>
            </div>

            {/* Drawdown + Profit Management Tables */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-2xs">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-bold text-gray-900">Drawdown Management</h2>
                  <span className="text-xs text-gray-500">Remontée : +1 palier / 2 gains</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-left text-gray-500 border-b border-gray-100">
                        <th className="py-2 font-medium">Palier</th>
                        <th className="py-2 text-right font-medium">Risque</th>
                        <th className="py-2 text-right font-medium">Montant</th>
                      </tr>
                    </thead>
                    <tbody>
                      {risk.ddTiers.map((t) => (
                        <tr
                          key={t.label}
                          className={`border-b border-gray-50 last:border-0 ${
                            t.active ? "bg-gray-900/5 font-semibold text-gray-900" : "text-gray-600"
                          }`}
                        >
                          <td className="py-2.5 flex items-center gap-2">
                            <span className={`w-1.5 h-1.5 rounded-full ${t.active ? "bg-emerald-600" : "bg-gray-300"}`} />
                            {t.label}
                          </td>
                          <td className="py-2.5 text-right">{t.pct} %</td>
                          <td className="py-2.5 text-right">{formatEur(t.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="text-xs text-gray-500 mt-3 pt-3 border-t border-gray-100">
                  Plafonds : Jour {formatEur(risk.dailyLimitAmount)} · Semaine {formatEur(risk.weeklyLimitAmount)} · Mois {formatEur(risk.monthlyLimitAmount)} · Coupe-circuit −50 % ({formatEur(risk.killSwitchAmount)})
                </p>
              </div>

              <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-2xs">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-bold text-gray-900">Profit Management (mensuel)</h2>
                  <span className="text-xs text-gray-500">Marge de sécurité : 3 R</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-left text-gray-500 border-b border-gray-100">
                        <th className="py-2 font-medium">Sommet latent</th>
                        <th className="py-2 text-right font-medium">Plancher d&apos;arrêt</th>
                        <th className="py-2 text-right font-medium">Gain sécurisé</th>
                      </tr>
                    </thead>
                    <tbody>
                      {risk.pmTiers.map((p) => (
                        <tr
                          key={p.peakPct}
                          className={`border-b border-gray-50 last:border-0 ${
                            p.reached ? "bg-emerald-50/70 font-semibold text-emerald-900" : "text-gray-600"
                          }`}
                        >
                          <td className="py-2.5">+{p.peakPct} %</td>
                          <td className="py-2.5 text-right">+{p.floorPct} %</td>
                          <td className="py-2.5 text-right">{formatEur(p.floorEur)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="text-xs text-gray-500 mt-3 pt-3 border-t border-gray-100">
                  Priorité entre setups concurrents : Consolidation &gt; Figure · Cassure directe &gt; Pullback · Swap favorable.
                </p>
              </div>
            </div>

            {/* Top Ready Opportunities Preview */}
            <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-2xs">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-sm font-bold text-gray-900">Opportunités concrètes à suivre cette semaine</h2>
                  <p className="text-xs text-gray-500">
                    Scan automatique toutes les {settings.scan_interval_hours} h (8h–21h Paris) · Priorité M30 / H1 / H2
                  </p>
                </div>
                <button
                  onClick={() => setTab("pipeline")}
                  className="text-xs font-medium text-gray-700 hover:text-gray-900 underline"
                >
                  Voir le Pipeline complet
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {data.opportunities
                  .filter((o) => o.phase === "Surveillance" || o.phase === "Construction")
                  .slice(0, 3)
                  .map((opp) => {
                    const { slPips, lotSize } = estimateLotSize(opp.pair, opp.entry_price, opp.stop_loss, risk.currentRiskAmount);
                    return (
                      <div key={opp.id} className="rounded-xl border border-gray-200 bg-gray-50/40 p-4 flex flex-col justify-between gap-3">
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-gray-900">{opp.pair}</span>
                            <span
                              className={`text-xs font-medium px-2 py-0.5 rounded-md border ${
                                opp.phase === "Surveillance"
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : "bg-amber-50 text-amber-700 border-amber-200"
                              }`}
                            >
                              {opp.phase}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 mt-1 text-xs text-gray-600">
                            <span className={opp.direction === "Achat" ? "text-emerald-700 font-medium" : "text-red-700 font-medium"}>
                              {opp.direction}
                            </span>
                            <span>·</span>
                            <span>{opp.timeframe}</span>
                            <span>·</span>
                            <span className="font-semibold text-gray-900">{Number(opp.estimated_rr).toFixed(2)} R</span>
                          </div>
                          <p className="text-xs text-gray-600 mt-2 line-clamp-3 leading-relaxed">
                            {opp.trigger_condition}
                          </p>
                        </div>

                        <div className="pt-2 border-t border-gray-200/70 flex items-center justify-between text-xs">
                          <span className="text-gray-500">
                            Lot MT5 : <strong className="text-gray-900">{lotSize}</strong> ({slPips}p)
                          </span>
                          <button
                            onClick={() => takeOpportunity(opp)}
                            disabled={busy === `take-${opp.id}`}
                            className="font-medium text-gray-900 hover:underline"
                          >
                            J&apos;ai pris ce trade
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        )}

        {/* ==================== ONGLET 2 : PIPELINE ==================== */}
        {tab === "pipeline" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {["Actives", "Surveillance", "Construction", "En cours", "Rejeté", "Toutes"].map((p) => (
                  <button
                    key={p}
                    onClick={() => setPhaseFilter(p)}
                    className={`h-8 px-3 rounded-lg text-xs font-medium border transition ${
                      phaseFilter === p
                        ? "bg-gray-900 text-white border-gray-900"
                        : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
              <span className="text-xs text-gray-500">
                Lot calculé automatiquement pour ton palier actif ({risk.currentRiskPct} % = {formatEur(risk.currentRiskAmount)})
              </span>
            </div>

            <div className="space-y-4">
              {filteredOpps.map((opp) => {
                const { slPips, lotSize } = estimateLotSize(opp.pair, opp.entry_price, opp.stop_loss, risk.currentRiskAmount);
                return (
                  <div key={opp.id} className="rounded-xl border border-gray-200 bg-white p-5 shadow-2xs space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-gray-900">{opp.pair}</h3>
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-md border ${
                            opp.direction === "Achat"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-red-50 text-red-700 border-red-200"
                          }`}
                        >
                          {opp.direction === "Achat" ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                          {opp.direction}
                        </span>
                        <span className="text-xs font-medium px-2 py-0.5 rounded-md bg-gray-100 text-gray-700">
                          {opp.timeframe}
                        </span>
                        <span className="text-xs text-gray-500">{opp.foundation}</span>
                        <span
                          className={`text-xs font-medium px-2 py-0.5 rounded-md border ${
                            opp.phase === "Surveillance"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : opp.phase === "Construction"
                              ? "bg-amber-50 text-amber-700 border-amber-200"
                              : opp.phase === "En cours"
                              ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                              : "bg-gray-50 text-gray-600 border-gray-200"
                          }`}
                        >
                          {opp.phase}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          onClick={() => sendAlertEmail("opportunity", opp.id)}
                          disabled={busy === `mail-${opp.id}`}
                          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-gray-200 bg-white text-xs font-medium text-gray-700 hover:bg-gray-50"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          Recevoir par email
                        </button>
                        {opp.phase !== "Rejeté" && opp.phase !== "Clôturé" && (
                          <button
                            onClick={() => takeOpportunity(opp)}
                            disabled={busy === `take-${opp.id}`}
                            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-gray-900 text-white text-xs font-medium hover:bg-gray-800 disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            J&apos;ai pris ce trade
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Interactive Lightweight Chart */}
                    <OpportunityChart
                      pair={opp.pair}
                      direction={opp.direction}
                      entryPrice={opp.entry_price}
                      stopLoss={opp.stop_loss}
                      takeProfit={opp.take_profit}
                      ema100={opp.ema_100}
                      candles={opp.candles_json}
                    />

                    {/* Trigger condition */}
                    <div className="rounded-lg border border-gray-200 bg-gray-50/70 p-3.5 text-xs text-gray-800 leading-relaxed">
                      <span className="font-semibold text-gray-900">Condition de déclenchement : </span>
                      {opp.trigger_condition}
                    </div>

                    {/* Numeric Levels Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                      <div className="rounded-lg border border-gray-100 bg-gray-50/40 p-3">
                        <p className="text-xs text-gray-500">Entrée</p>
                        <p className="text-sm font-bold text-gray-900 mt-0.5">{opp.entry_price}</p>
                      </div>
                      <div className="rounded-lg border border-gray-100 bg-gray-50/40 p-3">
                        <p className="text-xs text-gray-500">Stop Loss ({slPips} pips)</p>
                        <p className="text-sm font-bold text-red-600 mt-0.5">{opp.stop_loss}</p>
                      </div>
                      <div className="rounded-lg border border-gray-100 bg-gray-50/40 p-3">
                        <p className="text-xs text-gray-500">Take Profit</p>
                        <p className="text-sm font-bold text-emerald-600 mt-0.5">{opp.take_profit}</p>
                      </div>
                      <div className="rounded-lg border border-gray-100 bg-gray-50/40 p-3">
                        <p className="text-xs text-gray-500">Ratio estimé</p>
                        <p className={`text-sm font-bold mt-0.5 ${Number(opp.estimated_rr) >= 2.5 ? "text-emerald-700" : "text-amber-700"}`}>
                          {Number(opp.estimated_rr).toFixed(2)} R
                        </p>
                      </div>
                      <div className="rounded-lg border border-gray-200 bg-white p-3 col-span-2 sm:col-span-1">
                        <p className="text-xs text-gray-500">Lot MT5 conseillé</p>
                        <p className="text-sm font-bold text-gray-900 mt-0.5">{lotSize} lot</p>
                      </div>
                    </div>

                    {/* Analytical details */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-gray-600 pt-2 border-t border-gray-100">
                      <div className="space-y-1">
                        <p><strong className="text-gray-800">Structure 1 :</strong> {opp.structure_1}</p>
                        <p><strong className="text-gray-800">Structure 2 :</strong> {opp.structure_2}</p>
                        <p><strong className="text-gray-800">Zone psychologique :</strong> {opp.psych_zone}</p>
                      </div>
                      <div className="space-y-1">
                        <p><strong className="text-gray-800">EMA 100 :</strong> {opp.ema_note || opp.ema_100}</p>
                        <p><strong className="text-gray-800">Zones de management :</strong> {opp.management_zones}</p>
                        {opp.news_warning && (
                          <p className="text-amber-800"><strong>Vigilance calendrier :</strong> {opp.news_warning}</p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {filteredOpps.length === 0 && (
                <div className="rounded-xl border border-gray-200 bg-white p-8 text-center text-xs text-gray-500">
                  Aucune opportunité dans cette catégorie pour le moment.
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== ONGLET 3 : JOURNAL DOUBLE STRUCTURE ==================== */}
        {tab === "journal" && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-gray-900">Journal — Double Structure</h2>
                <p className="text-xs text-gray-500">
                  Saisie du ratio : TP = chiffre TradingView (ex. 3.48) · BE = 0 · SL réduit = -0.5 · SL plein = -1
                </p>
              </div>
              <button
                onClick={() => setShowNewTrade((v) => !v)}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-gray-900 text-white text-xs font-medium hover:bg-gray-800 self-start sm:self-auto"
              >
                <Plus className="w-3.5 h-3.5" />
                Nouveau trade manuel
              </button>
            </div>

            {showNewTrade && (
              <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-2xs space-y-3">
                <p className="text-xs font-semibold text-gray-900">Ajouter un trade manuellement</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
                  <select value={newTradePair} onChange={(e) => setNewTradePair(e.target.value)} className="h-10 rounded-lg border border-gray-300 bg-white px-2.5 text-xs">
                    {FOREX_28_PAIRS.map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                  <select value={newTradeTf} onChange={(e) => setNewTradeTf(e.target.value)} className="h-10 rounded-lg border border-gray-300 bg-white px-2.5 text-xs">
                    {TIMEFRAMES.map((tf) => <option key={tf} value={tf}>{tf}</option>)}
                  </select>
                  <select value={newTradeDir} onChange={(e) => setNewTradeDir(e.target.value as "Achat" | "Vente")} className="h-10 rounded-lg border border-gray-300 bg-white px-2.5 text-xs">
                    <option value="Achat">Achat</option>
                    <option value="Vente">Vente</option>
                  </select>
                  <select value={newTradeS2} onChange={(e) => setNewTradeS2(e.target.value)} className="h-10 rounded-lg border border-gray-300 bg-white px-2.5 text-xs">
                    {S2_TYPES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                  <select value={newTradeFound} onChange={(e) => setNewTradeFound(e.target.value)} className="h-10 rounded-lg border border-gray-300 bg-white px-2.5 text-xs">
                    <option value="Structure détachée">Structure détachée</option>
                    <option value="Two in One">Two in One</option>
                  </select>
                  <select value={newTradeEntryType} onChange={(e) => setNewTradeEntryType(e.target.value as "Cassure directe" | "Pullback")} className="h-10 rounded-lg border border-gray-300 bg-white px-2.5 text-xs">
                    <option value="Cassure directe">Cassure directe</option>
                    <option value="Pullback">Pullback</option>
                  </select>
                </div>
                <div className="flex justify-end gap-2">
                  <button onClick={() => setShowNewTrade(false)} className="h-9 px-3 rounded-lg border border-gray-200 text-xs text-gray-600">
                    Annuler
                  </button>
                  <button onClick={createManualTrade} disabled={busy === "create-trade"} className="h-9 px-4 rounded-lg bg-gray-900 text-white text-xs font-medium">
                    Enregistrer
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-3">
              {data.trades.map((trade) => {
                const isOpen = expandedTradeId === trade.id;
                const checklist = Array.isArray(trade.checklist_json) && trade.checklist_json.length === CHECKLIST_12_ITEMS.length
                  ? trade.checklist_json
                  : CHECKLIST_12_ITEMS.map(() => false);
                const checkedCount = checklist.filter(Boolean).length;

                return (
                  <div key={trade.id} className="rounded-xl border border-gray-200 bg-white shadow-2xs overflow-hidden">
                    <button
                      onClick={() => setExpandedTradeId(isOpen ? null : trade.id)}
                      className="w-full px-4 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-left hover:bg-gray-50/50 transition"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-gray-900">{trade.pair}</span>
                        <span className={`text-xs font-medium ${trade.direction === "Achat" ? "text-emerald-700" : "text-red-700"}`}>
                          {trade.direction} · {trade.timeframe}
                        </span>
                        <span className="text-xs text-gray-500">
                          {trade.structure_2} · {trade.foundation} · {trade.entry_type}
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        {trade.is_breakeven && trade.status === "En cours" && (
                          <span className="text-xs px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 font-medium">
                            BE sécurisé
                          </span>
                        )}
                        <span
                          className={`text-xs font-medium px-2 py-0.5 rounded-md border ${
                            trade.status === "Take profit" || trade.status === "Gains"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : trade.status === "Stop loss"
                              ? "bg-red-50 text-red-700 border-red-200"
                              : "bg-gray-100 text-gray-700 border-gray-200"
                          }`}
                        >
                          {trade.status}
                        </span>
                        {trade.result_r !== null && (
                          <span className={`text-xs font-bold ${Number(trade.result_r) >= 0 ? "text-emerald-700" : "text-red-700"}`}>
                            {Number(trade.result_r) >= 0 ? "+" : ""}
                            {trade.result_r} R ({Number(trade.result_pct) >= 0 ? "+" : ""}
                            {trade.result_pct} %)
                          </span>
                        )}
                        {isOpen ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                      </div>
                    </button>

                    {isOpen && (
                      <div className="px-4 pb-4 pt-3 border-t border-gray-100 space-y-4">
                        {/* Quick Trade Management & Closing Actions */}
                        <div className="flex flex-wrap items-center gap-2">
                          {trade.status === "En cours" && (
                            <button
                              onClick={() =>
                                patchTrade(
                                  trade.id,
                                  { is_breakeven: !trade.is_breakeven },
                                  !trade.is_breakeven ? "Position passée à Break-Even (budget 1 % libéré)." : "Break-Even retiré."
                                )
                              }
                              className="h-8 px-3 rounded-lg border border-blue-200 bg-blue-50 text-blue-800 text-xs font-medium"
                            >
                              {trade.is_breakeven ? "Retirer BE" : "Sécuriser à Break-Even"}
                            </button>
                          )}

                          <button
                            onClick={() => {
                              const input = window.prompt("Ratio atteint sur le Take Profit (ex: 2.65) :", "2.5");
                              if (input !== null && !Number.isNaN(Number(input))) {
                                patchTrade(trade.id, { status: "Take profit", result_r: Number(input) }, "Trade clôturé en Take profit.");
                              }
                            }}
                            className="h-8 px-3 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-medium"
                          >
                            Clôturer TP (+R)
                          </button>
                          <button
                            onClick={() => patchTrade(trade.id, { status: "Gains", result_r: 0 }, "Trade clôturé à Break-Even (0 R).")}
                            className="h-8 px-3 rounded-lg border border-gray-200 bg-white text-gray-700 text-xs font-medium"
                          >
                            Clôturer BE (0 R)
                          </button>
                          <button
                            onClick={() => patchTrade(trade.id, { status: "Stop loss", result_r: -0.5 }, "Trade clôturé en SL réduit (-0.5 R).")}
                            className="h-8 px-3 rounded-lg border border-amber-200 bg-amber-50 text-amber-800 text-xs font-medium"
                          >
                            SL réduit (-0.5 R)
                          </button>
                          <button
                            onClick={() => patchTrade(trade.id, { status: "Stop loss", result_r: -1 }, "Trade clôturé en Stop loss (-1 R).")}
                            className="h-8 px-3 rounded-lg border border-red-200 bg-red-50 text-red-800 text-xs font-medium"
                          >
                            Stop loss (-1 R)
                          </button>

                          <button
                            onClick={() =>
                              patchTrade(
                                trade.id,
                                { plan_respected: trade.plan_respected === "Conforme" ? "Hors plan" : "Conforme" },
                                "Respect du plan mis à jour."
                              )
                            }
                            className={`h-8 px-3 rounded-lg border text-xs font-medium ${
                              trade.plan_respected === "Conforme"
                                ? "border-gray-200 bg-white text-gray-700"
                                : "border-red-200 bg-red-50 text-red-700"
                            }`}
                          >
                            Plan : {trade.plan_respected}
                          </button>

                          <button
                            onClick={() => deleteTrade(trade.id)}
                            className="ml-auto inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-xs text-gray-400 hover:text-red-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Supprimer
                          </button>
                        </div>

                        {/* Metadata */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-gray-600 bg-gray-50/70 rounded-lg p-3 border border-gray-100">
                          <div>Risque : <strong className="text-gray-900">{trade.risk_pct} % ({formatEur(trade.risk_amount)})</strong></div>
                          <div>Lot MT5 : <strong className="text-gray-900">{trade.lot_size ?? "—"}</strong></div>
                          <div>Entrée / SL / TP : <strong className="text-gray-900">{trade.entry_price ?? "—"} / {trade.stop_loss ?? "—"} / {trade.take_profit ?? "—"}</strong></div>
                          <div>Date : <strong className="text-gray-900">{trade.day_of_week} · {trade.entry_hour} · {trade.month_name}</strong></div>
                        </div>

                        {/* Checklist 12 points */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-gray-900">Checklist avant entrée (12 points)</span>
                            <span className="text-gray-500">{checkedCount} / 12 validés</span>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                            {CHECKLIST_12_ITEMS.map((label, idx) => (
                              <label
                                key={label}
                                className="flex items-start gap-2 rounded-lg border border-gray-100 bg-gray-50/40 px-2.5 py-2 text-xs text-gray-700 cursor-pointer hover:bg-gray-50"
                              >
                                <input
                                  type="checkbox"
                                  checked={Boolean(checklist[idx])}
                                  onChange={() => {
                                    const next = [...checklist];
                                    next[idx] = !next[idx];
                                    patchTrade(trade.id, { checklist_json: next });
                                  }}
                                  className="mt-0.5 rounded border-gray-300 text-gray-900"
                                />
                                <span className={checklist[idx] ? "line-through text-gray-400" : ""}>{label}</span>
                              </label>
                            ))}
                          </div>
                        </div>

                        {/* 3 Notion-style Notes Sections */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          {[
                            { key: "notes_entry", label: "Prise de position", val: trade.notes_entry },
                            { key: "notes_management", label: "Management du trade", val: trade.notes_management },
                            { key: "notes_exit", label: "Clôture de position", val: trade.notes_exit },
                          ].map((sec) => (
                            <div key={sec.key} className="space-y-1">
                              <label className="text-xs font-medium text-gray-700">{sec.label}</label>
                              <textarea
                                defaultValue={sec.val}
                                onBlur={(e) => {
                                  if (e.target.value !== sec.val) {
                                    patchTrade(trade.id, { [sec.key]: e.target.value }, "Notes enregistrées.");
                                  }
                                }}
                                rows={3}
                                placeholder="Observations, zones touchées, lien capture TradingView..."
                                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-800 focus:outline-none focus:border-gray-400"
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
                <div className="rounded-xl border border-gray-200 bg-white p-8 text-center text-xs text-gray-500">
                  Aucun trade enregistré pour le moment. Clique sur « J&apos;ai pris ce trade » depuis le Pipeline ou crée un trade manuel.
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== ONGLET 4 : STATISTIQUES (9 TABLEAUX NOTION) ==================== */}
        {tab === "stats" && (
          <div className="space-y-4">
            <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-2xs flex flex-wrap items-center justify-between gap-4 text-xs">
              <div>
                <p className="text-gray-500">Trades clôturés</p>
                <p className="text-lg font-bold text-gray-900">{risk.closedCount}</p>
              </div>
              <div>
                <p className="text-gray-500">Taux de réussite</p>
                <p className="text-lg font-bold text-gray-900">{risk.winRate} %</p>
              </div>
              <div>
                <p className="text-gray-500">Gains / Pertes</p>
                <p className="text-lg font-bold text-gray-900">{risk.winCount} / {risk.lossCount}</p>
              </div>
              <div>
                <p className="text-gray-500">Somme en R</p>
                <p className={`text-lg font-bold ${risk.totalR >= 0 ? "text-emerald-700" : "text-red-700"}`}>
                  {risk.totalR >= 0 ? "+" : ""}{risk.totalR} R
                </p>
              </div>
              <div>
                <p className="text-gray-500">Performance capital</p>
                <p className={`text-lg font-bold ${risk.totalPnlPct >= 0 ? "text-emerald-700" : "text-red-700"}`}>
                  {risk.totalPnlPct >= 0 ? "+" : ""}{risk.totalPnlPct} %
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {statGroups.map((group) => (
                <div key={group.title} className="rounded-xl border border-gray-200 bg-white p-4 shadow-2xs">
                  <h3 className="text-xs font-bold text-gray-900 mb-3">{group.title}</h3>
                  {group.rows.length === 0 ? (
                    <p className="text-xs text-gray-400">Aucune donnée clôturée.</p>
                  ) : (
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-left text-gray-400 border-b border-gray-100">
                          <th className="py-1.5 font-medium">Critère</th>
                          <th className="py-1.5 text-right font-medium">Win %</th>
                          <th className="py-1.5 text-right font-medium">R</th>
                          <th className="py-1.5 text-right font-medium">%</th>
                        </tr>
                      </thead>
                      <tbody>
                        {group.rows.map((r) => (
                          <tr key={r.label} className="border-b border-gray-50 last:border-0 text-gray-700">
                            <td className="py-2 font-medium">{r.label}</td>
                            <td className="py-2 text-right">{Math.round((r.wins / r.count) * 100)} %</td>
                            <td className={`py-2 text-right font-semibold ${r.sumR >= 0 ? "text-emerald-700" : "text-red-700"}`}>
                              {r.sumR >= 0 ? "+" : ""}{r.sumR}
                            </td>
                            <td className="py-2 text-right">{r.sumPct >= 0 ? "+" : ""}{r.sumPct} %</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ==================== ONGLET 5 : PARAMÈTRES & RESEND ==================== */}
        {tab === "settings" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-2xs space-y-4">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-gray-700" />
                <h2 className="text-sm font-bold text-gray-900">Capital, Risque & Fréquence de scan</h2>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Nom du compte</label>
                  <input
                    value={accountNameInput}
                    onChange={(e) => setAccountNameInput(e.target.value)}
                    className="w-full h-10 rounded-lg border border-gray-300 px-3 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Capital de départ (€) — tous les calculs s&apos;adaptent automatiquement</label>
                  <input
                    type="number"
                    min={100}
                    step={100}
                    value={capitalInput}
                    onChange={(e) => setCapitalInput(e.target.value)}
                    className="w-full h-10 rounded-lg border border-gray-300 px-3 text-sm"
                  />
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {[1000, 5000, 10000, 25000, 50000, 100000].map((preset) => (
                      <button
                        key={preset}
                        onClick={() => setCapitalInput(String(preset))}
                        className="px-2.5 py-1 rounded-md border border-gray-200 bg-gray-50 text-xs text-gray-700 hover:bg-gray-100"
                      >
                        {formatEur(preset)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Risque de base (%)</label>
                    <input
                      type="number"
                      min={0.25}
                      max={3}
                      step={0.25}
                      value={baseRiskInput}
                      onChange={(e) => setBaseRiskInput(e.target.value)}
                      className="w-full h-10 rounded-lg border border-gray-300 px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Intervalle de scan MT5 (heures, min 0.5)</label>
                    <input
                      type="number"
                      min={0.5}
                      max={4}
                      step={0.5}
                      value={scanHoursInput}
                      onChange={(e) => setScanHoursInput(e.target.value)}
                      className="w-full h-10 rounded-lg border border-gray-300 px-3 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Adresse email des alertes (Resend)</label>
                  <input
                    type="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    className="w-full h-10 rounded-lg border border-gray-300 px-3 text-sm"
                  />
                </div>

                <button
                  onClick={() =>
                    updateSettings(
                      {
                        account_name: accountNameInput,
                        initial_capital: Number(capitalInput),
                        base_risk_pct: Number(baseRiskInput),
                        scan_interval_hours: Number(scanHoursInput),
                        alert_email: emailInput,
                      },
                      "Paramètres enregistrés et calculs mis à jour."
                    )
                  }
                  disabled={busy === "settings"}
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-gray-900 text-white text-xs font-medium hover:bg-gray-800"
                >
                  <Check className="w-4 h-4" />
                  Enregistrer les paramètres
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-2xs space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-gray-700" />
                  <h2 className="text-sm font-bold text-gray-900">Historique des alertes Resend</h2>
                </div>
                <span className="text-xs text-gray-500">
                  Dernier scan MT5 : {settings.last_scan_at ? new Date(settings.last_scan_at).toLocaleString("fr-FR") : "En attente"}
                </span>
              </div>

              {data.alertLogs.length === 0 ? (
                <p className="text-xs text-gray-500">Aucun email envoyé pour le moment. Clique sur « Briefing email » en haut pour tester Resend.</p>
              ) : (
                <div className="space-y-2">
                  {data.alertLogs.map((log) => (
                    <div key={log.id} className="rounded-lg border border-gray-100 bg-gray-50/50 p-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-gray-900">{log.subject}</span>
                        <span className={log.status === "sent" ? "text-emerald-700 font-medium" : "text-red-700 font-medium"}>
                          {log.status === "sent" ? "Envoyé" : "Erreur"}
                        </span>
                      </div>
                      <p className="text-gray-500 mt-1">
                        {log.recipient} · {new Date(log.created_at).toLocaleString("fr-FR")}
                      </p>
                      {log.error_message && <p className="text-red-600 mt-1">{log.error_message}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
        </main>
      </div>
    </div>
  );
}
