"use client";

import { useState, useMemo, useEffect } from "react";
import {
  Activity,
  BarChart3,
  Bell,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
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
    <span className="relative inline-flex size-7 shrink-0 items-center justify-center rounded-[8px] bg-[#121212] text-white shadow-2xs ring-1 ring-white/10">
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 17l5-5 4 4 7-9" />
        <path d="M15 7h5v5" />
      </svg>
      <span
        aria-hidden="true"
        className="absolute -top-0.5 -right-0.5 size-1.5 rounded-full border border-white bg-[#007F5F]"
      />
    </span>
  );
}

export function DashboardApp({ initialData }: { initialData: DashboardData }) {
  const [data, setData] = useState<DashboardData>(initialData);
  const [tab, setTab] = useState<TabKey>("pilote");
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        setCollapsed((prev) => !prev);
      }
      if (e.key === "Escape") {
        setMobileMenuOpen(false);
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

  const workspaceNav: { key: TabKey; label: string; icon: typeof Activity; badge?: string; badgeTone?: "green" | "neutral" }[] = [
    { key: "pilote", label: "Dashboard", icon: Activity },
    { key: "pipeline", label: "Pipeline", icon: Target, badge: String(activeOppCount), badgeTone: "green" },
    { key: "journal", label: "Journal", icon: BookOpen, badge: String(data.trades.length), badgeTone: "neutral" },
    { key: "stats", label: "Statistiques", icon: BarChart3 },
  ];

  const managementNav: { key: TabKey; label: string; icon: typeof Settings }[] = [
    { key: "settings", label: "Paramètres", icon: Settings },
  ];

  const tabMeta: Record<TabKey, { title: string; subtitle: string }> = {
    pilote: {
      title: "Vue d’ensemble",
      subtitle: `Voici un aperçu de ton compte ${settings.account_name} (${formatEur(risk.initialCapital)}) · Priorité M30 / H1 / H2.`,
    },
    pipeline: {
      title: "Pipeline des opportunités",
      subtitle: `Scan MT5 toutes les ${settings.scan_interval_hours} h (8h–21h Paris) · Lot calculé sur palier ${risk.currentRiskPct} %.`,
    },
    journal: {
      title: "Journal Double Structure",
      subtitle: "Checklist 12 points, gestion Break-Even et saisie rapide du ratio R.",
    },
    stats: {
      title: "Statistiques",
      subtitle: "Récolte de données automatique par actif, unité de temps, structure et horaire.",
    },
    settings: {
      title: "Paramètres",
      subtitle: `Capital dynamique, fréquence de scan et alertes Resend (${settings.alert_email}).`,
    },
  };

  const renderSidebar = (isMobileDrawer: boolean) => {
    const isCollapsed = isMobileDrawer ? false : collapsed;
    return (
      <div className="flex h-full flex-col bg-[var(--sidebar)] font-sans select-none">
        {/* Sidebar Header (AutoCall exact h-14 + BrandMark + SidebarToggleSvg) */}
        <div
          className={`flex h-14 shrink-0 items-center border-b border-[var(--border)] px-3 ${
            isCollapsed ? "justify-center" : "justify-between"
          }`}
        >
          {!isCollapsed && (
            <button
              type="button"
              onClick={() => {
                setTab("pilote");
                setMobileMenuOpen(false);
              }}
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
            onClick={() => (isMobileDrawer ? setMobileMenuOpen(false) : setCollapsed((prev) => !prev))}
            title={isMobileDrawer ? "Fermer" : isCollapsed ? "Ouvrir la barre latérale (Ctrl+B)" : "Réduire (Ctrl+B)"}
            className={
              isCollapsed
                ? "group relative inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-xl text-[var(--foreground)] transition-colors hover:bg-[var(--surface-hover)]"
                : "inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
            }
          >
            {isMobileDrawer ? (
              <X className="size-[18px]" />
            ) : isCollapsed ? (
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

        {/* Navigation scrollable */}
        <nav aria-label="Navigation principale" className="flex-1 overflow-y-auto px-3 pt-3 pb-4">
          <section>
            {!isCollapsed && (
              <div className="mb-1.5 flex items-center px-3 py-1 text-[12px] leading-4 font-medium text-[var(--text-muted)]">
                <h2>Espace de travail</h2>
              </div>
            )}
            <ul className="space-y-1">
              {workspaceNav.map((item) => {
                const Icon = item.icon;
                const isActive = tab === item.key;
                return (
                  <li key={item.key}>
                    <button
                      type="button"
                      onClick={() => {
                        setTab(item.key);
                        setMobileMenuOpen(false);
                      }}
                      title={item.label}
                      className={`flex w-full items-center rounded-[10px] text-[13.5px] leading-[20px] transition-colors cursor-pointer ${
                        isCollapsed ? "h-10 justify-center px-0" : "h-10 justify-between px-3"
                      } ${
                        isActive
                          ? "bg-[var(--surface-selected)] font-medium text-[var(--foreground)]"
                          : "font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <Icon className={`size-5 shrink-0 ${isActive ? "text-[var(--foreground)]" : "text-[var(--text-secondary)]"}`} strokeWidth={isActive ? 2 : 1.7} />
                        {!isCollapsed && <span className="truncate">{item.label}</span>}
                      </span>
                      {!isCollapsed && item.badge !== undefined && (
                        <span
                          className={`ml-2 inline-flex h-[22px] items-center rounded-md px-2 text-[12px] font-medium tabular-nums ${
                            item.badgeTone === "green"
                              ? "bg-[var(--brand-soft)] text-[var(--brand-text)]"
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
          </section>

          <section className="mt-5">
            {!isCollapsed ? (
              <div className="mb-1.5 flex items-center px-3 py-1 text-[12px] leading-4 font-medium text-[var(--text-muted)]">
                <h2>Gestion</h2>
              </div>
            ) : (
              <div className="mx-auto my-3 h-px w-6 bg-[var(--border-subtle)]" />
            )}
            <ul className="space-y-1">
              {managementNav.map((item) => {
                const Icon = item.icon;
                const isActive = tab === item.key;
                return (
                  <li key={item.key}>
                    <button
                      type="button"
                      onClick={() => {
                        setTab(item.key);
                        setMobileMenuOpen(false);
                      }}
                      title={item.label}
                      className={`flex w-full items-center rounded-[10px] text-[13.5px] leading-[20px] transition-colors cursor-pointer ${
                        isCollapsed ? "h-10 justify-center px-0" : "h-10 justify-between px-3"
                      } ${
                        isActive
                          ? "bg-[var(--surface-selected)] font-medium text-[var(--foreground)]"
                          : "font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <Icon className={`size-5 shrink-0 ${isActive ? "text-[var(--foreground)]" : "text-[var(--text-secondary)]"}`} strokeWidth={isActive ? 2 : 1.7} />
                        {!isCollapsed && <span className="truncate">{item.label}</span>}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        </nav>

        {/* Bottom AutoCall-style Quota & Action Card */}
        {!isCollapsed && (
          <div className="p-3 border-t border-[var(--border)] space-y-2.5">
            <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-3 space-y-2 shadow-2xs">
              <div className="flex items-center justify-between text-[12px]">
                <span className="text-[var(--text-muted)] font-medium">Quota semaine</span>
                <span className="font-semibold text-[var(--foreground)] tabular-nums">
                  {risk.weeklyTakenCount} / {risk.weeklyQuota}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {[1, 2, 3].map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => updateSettings({ weekly_quota: q }, `Objectif hebdomadaire réglé sur ${q} opportunité${q > 1 ? "s" : ""}.`)}
                    className={`h-7 rounded-[8px] text-[12px] font-medium border transition cursor-pointer ${
                      settings.weekly_quota === q
                        ? "bg-[var(--brand-soft)] text-[var(--brand-text)] border-[var(--success-border)]"
                        : "bg-[var(--surface)] text-[var(--text-secondary)] border-[var(--border)] hover:bg-[var(--surface-hover)]"
                    }`}
                  >
                    Max {q}
                  </button>
                ))}
              </div>
              <div className="pt-1.5 border-t border-[var(--border-subtle)] flex items-center justify-between text-[12px]">
                <span className="text-[var(--text-muted)]">Palier actif</span>
                <span className="font-semibold text-[var(--foreground)] tabular-nums">
                  {risk.currentRiskPct} % ({formatEur(risk.currentRiskAmount)})
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                updateSettings(
                  { paused_until_sunday: !settings.paused_until_sunday },
                  !settings.paused_until_sunday
                    ? "Alertes mises en pause jusqu'au prochain dimanche."
                    : "Suivi des opportunités réactivé."
                )
              }
              className={`w-full inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-[10px] border text-[13px] font-medium transition cursor-pointer ${
                settings.paused_until_sunday
                  ? "bg-[var(--warning-bg)] border-[var(--warning-border)] text-[var(--warning)]"
                  : "btn-surface"
              }`}
            >
              {settings.paused_until_sunday ? (
                <>
                  <PlayCircle className="size-4" />
                  Reprendre
                </>
              ) : (
                <>
                  <PauseCircle className="size-4" />
                  Stop jusqu&apos;à dimanche
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => sendAlertEmail("sunday_briefing")}
              disabled={busy === "mail-briefing"}
              className="btn-jade w-full inline-flex items-center justify-center gap-1.5 h-9 px-3 text-[13px] font-medium disabled:opacity-50 cursor-pointer"
            >
              <Mail className="size-4" />
              {busy === "mail-briefing" ? "Envoi..." : "Briefing email"}
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[var(--background)] flex">
      {/* Desktop Fixed Sidebar (AutoCall w-64 / w-[72px]) */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 border-r border-[var(--border)] bg-[var(--sidebar)] z-30 transition-[width] duration-200 ${
          collapsed ? "lg:w-[72px]" : "lg:w-64"
        }`}
      >
        {renderSidebar(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="fixed inset-0 bg-black/30" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative w-64 max-w-[85vw] h-full border-r border-[var(--border)] bg-[var(--sidebar)] z-50">
            {renderSidebar(true)}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div
        className={`flex-1 min-w-0 flex flex-col transition-[padding] duration-200 ${
          collapsed ? "lg:pl-[72px]" : "lg:pl-64"
        }`}
      >
        {/* AutoCall Topbar (h-14, bg-white, border-b #E5E5E5, notifications + avatar on right) */}
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--topbar)] px-4 sm:px-7">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden inline-flex size-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] hover:bg-[var(--surface-hover)] cursor-pointer"
              aria-label="Ouvrir le menu"
            >
              <Menu className="size-4" />
            </button>
            <div className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--sidebar)] px-3 h-8 text-[12.5px] text-[var(--text-secondary)]">
              <span className={`size-2 rounded-full ${risk.canTakeNewTrade ? "bg-[#007F5F]" : "bg-[#E5A000]"}`} />
              <span className="truncate">
                {risk.canTakeNewTrade
                  ? `Suivi actif · ${risk.weeklyTakenCount}/${risk.weeklyQuota} cette semaine`
                  : "En pause · Focus Trade Management"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={refresh}
              disabled={busy === "refresh"}
              title="Actualiser"
              className="inline-flex size-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] transition-colors hover:border-[var(--border-control)] hover:bg-[var(--surface-hover)] cursor-pointer"
            >
              <RefreshCw className={`size-4 ${busy === "refresh" ? "animate-spin" : ""}`} />
            </button>

            {/* Notification Bell (Resend Alerts) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Notifications"
                className="relative inline-flex size-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] transition-colors hover:border-[var(--border-control)] hover:bg-[var(--surface-hover)] cursor-pointer"
              >
                <Bell className="size-4" />
                {data.alertLogs.length > 0 && (
                  <span className="absolute -top-1 -right-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full border-[1.5px] border-white bg-[#DC2626] px-1 text-[10px] font-semibold leading-none text-white tabular-nums">
                    {Math.min(9, data.alertLogs.length)}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-3 shadow-xs z-30">
                  <div className="flex items-center justify-between pb-2 border-b border-[var(--border-subtle)]">
                    <span className="text-[13px] font-semibold text-[var(--foreground)]">Alertes Resend</span>
                    <button type="button" onClick={() => setNotifOpen(false)} className="text-[12px] text-[var(--text-muted)] hover:text-[var(--foreground)]">
                      Fermer
                    </button>
                  </div>
                  <div className="mt-2 max-h-64 overflow-y-auto space-y-2">
                    {data.alertLogs.length === 0 ? (
                      <p className="text-[12px] text-[var(--text-muted)] py-3 text-center">Aucune alerte envoyée.</p>
                    ) : (
                      data.alertLogs.slice(0, 6).map((log) => (
                        <div key={log.id} className="rounded-lg bg-[var(--sidebar)] border border-[var(--border-subtle)] p-2.5 text-[12px]">
                          <p className="font-medium text-[var(--foreground)] line-clamp-2">{log.subject}</p>
                          <p className="text-[11px] text-[var(--text-muted)] mt-1">
                            {new Date(log.created_at).toLocaleString("fr-FR")} · {log.status === "sent" ? "Envoyé" : "Erreur"}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User Avatar (AutoCall top-right circle) */}
            <button
              type="button"
              onClick={() => setTab("settings")}
              title="Paramètres du compte"
              className="inline-flex size-8 items-center justify-center rounded-full border border-[var(--border)] bg-[#005F47] text-[11px] font-semibold text-white cursor-pointer"
            >
              JP
            </button>
          </div>
        </header>

        {/* Main Content Canvas (#F7F7F7) */}
        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-7 py-6 space-y-6">
          {/* Page Header (AutoCall OverviewHeader style) */}
          <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
            <div>
              <h1 className="text-[24px] sm:text-[26px] leading-[1.25] font-bold tracking-[-0.025em] text-[var(--foreground)]">
                {tabMeta[tab].title}
              </h1>
              <p className="text-[13.5px] text-[var(--text-secondary)] mt-1">
                {tabMeta[tab].subtitle}
              </p>
            </div>
            {tab === "journal" && (
              <button
                type="button"
                onClick={() => setShowNewTrade((v) => !v)}
                className="btn-jade inline-flex items-center gap-1.5 h-10 px-4 text-[13px] font-medium self-start sm:self-auto cursor-pointer"
              >
                <Plus className="size-4" />
                Nouveau trade manuel
              </button>
            )}
          </header>

          {/* Toast */}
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

          {/* Protection Banner */}
          {risk.blockReason && (
            <div className="rounded-[12px] border border-[var(--warning-border)] bg-[var(--warning-bg)] px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="flex items-center gap-2.5 text-[13px] text-[var(--warning)]">
                <ShieldCheck className="size-4 shrink-0" />
                <span>
                  <strong>Protection active :</strong> {risk.blockReason}
                </span>
              </div>
              {settings.paused_until_sunday && (
                <button
                  type="button"
                  onClick={() => updateSettings({ paused_until_sunday: false }, "Suivi réactivé.")}
                  className="text-[13px] font-semibold text-[var(--warning)] underline self-start sm:self-auto cursor-pointer"
                >
                  Lever la pause
                </button>
              )}
            </div>
          )}

          {/* ==================== ONGLET 1 : DASHBOARD / PILOTE ==================== */}
          {tab === "pilote" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="ac-card p-5">
                  <p className="text-[12.5px] font-medium text-[var(--text-muted)]">Capital actuel</p>
                  <p className="text-[28px] leading-[1.2] font-bold tracking-[-0.02em] text-[var(--foreground)] mt-1.5 tabular-nums">
                    {formatEur(risk.currentBalance)}
                  </p>
                  <p className="text-[12.5px] mt-1.5 text-[var(--text-secondary)]">
                    Départ {formatEur(risk.initialCapital)} ·{" "}
                    <span className={risk.totalPnlPct >= 0 ? "text-[var(--success)] font-semibold" : "text-[var(--danger)] font-semibold"}>
                      {risk.totalPnlPct >= 0 ? "+" : ""}{risk.totalPnlPct} % ({risk.totalR >= 0 ? "+" : ""}{risk.totalR} R)
                    </span>
                  </p>
                </div>

                <div className="ac-card p-5">
                  <p className="text-[12.5px] font-medium text-[var(--text-muted)]">Quota de la semaine</p>
                  <p className="text-[28px] leading-[1.2] font-bold tracking-[-0.02em] text-[var(--foreground)] mt-1.5 tabular-nums">
                    {risk.weeklyTakenCount} / {risk.weeklyQuota}
                  </p>
                  <p className="text-[12.5px] mt-1.5 text-[var(--text-secondary)]">
                    {risk.canTakeNewTrade ? "Alertes actives jusqu'à validation" : "Focus Trade Management"}
                  </p>
                </div>

                <div className="ac-card p-5">
                  <p className="text-[12.5px] font-medium text-[var(--text-muted)]">Palier Drawdown actif</p>
                  <p className="text-[28px] leading-[1.2] font-bold tracking-[-0.02em] text-[var(--foreground)] mt-1.5 tabular-nums">
                    {risk.currentRiskPct} %{" "}
                    <span className="text-[15px] font-medium text-[var(--text-muted)]">({formatEur(risk.currentRiskAmount)})</span>
                  </p>
                  <p className="text-[12.5px] mt-1.5 text-[var(--text-secondary)]">
                    Série : {risk.lossStreak > 0 ? `${risk.lossStreak} perte(s)` : `${risk.winStreak} gain(s)`} · Ouvert : {risk.openRiskPct} %
                  </p>
                </div>

                <div className="ac-card p-5">
                  <p className="text-[12.5px] font-medium text-[var(--text-muted)]">Profit Management (mois)</p>
                  <p className="text-[28px] leading-[1.2] font-bold tracking-[-0.02em] text-[var(--foreground)] mt-1.5 tabular-nums">
                    {risk.monthlyCurrentPct >= 0 ? "+" : ""}{risk.monthlyCurrentPct} %
                  </p>
                  <p className="text-[12.5px] mt-1.5 text-[var(--text-secondary)]">
                    Sommet +{risk.monthlyPeakPct} % ·{" "}
                    {risk.monthlyFloorPct !== null ? `Plancher +${risk.monthlyFloorPct} %` : "Aucun palier verrouillé"}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="ac-card p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-[15px] font-semibold text-[var(--foreground)]">Drawdown Management</h2>
                    <span className="text-[12px] text-[var(--text-muted)]">Remontée : +1 palier / 2 gains</span>
                  </div>
                  <table className="w-full">
                    <thead>
                      <tr className="text-left text-[12px] text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
                        <th className="py-2 font-medium">Palier</th>
                        <th className="py-2 text-right font-medium">Risque</th>
                        <th className="py-2 text-right font-medium">Montant</th>
                      </tr>
                    </thead>
                    <tbody>
                      {risk.ddTiers.map((t) => (
                        <tr
                          key={t.label}
                          className={`border-b border-[var(--border-subtle)] last:border-0 text-[13px] ${
                            t.active ? "bg-[var(--brand-soft)] font-semibold text-[var(--brand-text)]" : "text-[var(--text-secondary)]"
                          }`}
                        >
                          <td className="py-2.5 pl-2 rounded-l-lg flex items-center gap-2">
                            <span className={`size-1.5 rounded-full ${t.active ? "bg-[#007F5F]" : "bg-[#D4D4D4]"}`} />
                            {t.label}
                          </td>
                          <td className="py-2.5 text-right tabular-nums">{t.pct} %</td>
                          <td className="py-2.5 pr-2 rounded-r-lg text-right tabular-nums">{formatEur(t.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="text-[12px] text-[var(--text-muted)] mt-4 pt-3 border-t border-[var(--border-subtle)]">
                    Plafonds : Jour {formatEur(risk.dailyLimitAmount)} · Semaine {formatEur(risk.weeklyLimitAmount)} · Mois {formatEur(risk.monthlyLimitAmount)} · Coupe-circuit −50 % ({formatEur(risk.killSwitchAmount)})
                  </p>
                </div>

                <div className="ac-card p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-[15px] font-semibold text-[var(--foreground)]">Profit Management (mensuel)</h2>
                    <span className="text-[12px] text-[var(--text-muted)]">Marge de sécurité : 3 R</span>
                  </div>
                  <table className="w-full">
                    <thead>
                      <tr className="text-left text-[12px] text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
                        <th className="py-2 font-medium">Sommet latent</th>
                        <th className="py-2 text-right font-medium">Plancher d&apos;arrêt</th>
                        <th className="py-2 text-right font-medium">Gain sécurisé</th>
                      </tr>
                    </thead>
                    <tbody>
                      {risk.pmTiers.map((p) => (
                        <tr
                          key={p.peakPct}
                          className={`border-b border-[var(--border-subtle)] last:border-0 text-[13px] ${
                            p.reached ? "bg-[var(--brand-soft)] font-semibold text-[var(--brand-text)]" : "text-[var(--text-secondary)]"
                          }`}
                        >
                          <td className="py-2.5 pl-2 rounded-l-lg tabular-nums">+{p.peakPct} %</td>
                          <td className="py-2.5 text-right tabular-nums">+{p.floorPct} %</td>
                          <td className="py-2.5 pr-2 rounded-r-lg text-right tabular-nums">{formatEur(p.floorEur)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="text-[12px] text-[var(--text-muted)] mt-4 pt-3 border-t border-[var(--border-subtle)]">
                    Priorité entre setups : Consolidation &gt; Figure · Cassure directe &gt; Pullback · Swap favorable.
                  </p>
                </div>
              </div>

              <div className="ac-card p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-[15px] font-semibold text-[var(--foreground)]">Opportunités concrètes de la semaine</h2>
                    <p className="text-[12.5px] text-[var(--text-muted)]">
                      Scan automatique toutes les {settings.scan_interval_hours} h (8h–21h Paris)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab("pipeline")}
                    className="btn-surface h-8 px-3 text-[12.5px] font-medium cursor-pointer"
                  >
                    Ouvrir le Pipeline
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {data.opportunities
                    .filter((o) => o.phase === "Surveillance" || o.phase === "Construction")
                    .slice(0, 3)
                    .map((opp) => {
                      const { slPips, lotSize } = estimateLotSize(opp.pair, opp.entry_price, opp.stop_loss, risk.currentRiskAmount);
                      return (
                        <div key={opp.id} className="rounded-[12px] border border-[var(--border)] bg-[var(--sidebar)] p-4 flex flex-col justify-between gap-3">
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[15px] font-bold text-[var(--foreground)]">{opp.pair}</span>
                              <span
                                className={`text-[12px] font-medium px-2 py-0.5 rounded-md border ${
                                  opp.phase === "Surveillance"
                                    ? "bg-[var(--success-bg)] text-[var(--success)] border-[var(--success-border)]"
                                    : "bg-[var(--warning-bg)] text-[var(--warning)] border-[var(--warning-border)]"
                                }`}
                              >
                                {opp.phase}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 mt-1 text-[12.5px] text-[var(--text-secondary)]">
                              <span className={opp.direction === "Achat" ? "text-[var(--success)] font-semibold" : "text-[var(--danger)] font-semibold"}>
                                {opp.direction}
                              </span>
                              <span>·</span>
                              <span>{opp.timeframe}</span>
                              <span>·</span>
                              <span className="font-semibold text-[var(--foreground)] tabular-nums">{Number(opp.estimated_rr).toFixed(2)} R</span>
                            </div>
                            <p className="text-[12.5px] text-[var(--text-secondary)] mt-2.5 line-clamp-3 leading-relaxed">
                              {opp.trigger_condition}
                            </p>
                          </div>

                          <div className="pt-2.5 border-t border-[var(--border)] flex items-center justify-between text-[12.5px]">
                            <span className="text-[var(--text-muted)]">
                              Lot MT5 : <strong className="text-[var(--foreground)] tabular-nums">{lotSize}</strong> ({slPips}p)
                            </span>
                            <button
                              type="button"
                              onClick={() => takeOpportunity(opp)}
                              disabled={busy === `take-${opp.id}`}
                              className="font-semibold text-[var(--brand-text)] hover:underline cursor-pointer"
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
                      type="button"
                      onClick={() => setPhaseFilter(p)}
                      className={`h-9 px-3.5 rounded-[10px] text-[13px] font-medium border transition cursor-pointer ${
                        phaseFilter === p
                          ? "bg-[var(--surface-selected)] text-[var(--foreground)] border-[var(--border-control)]"
                          : "bg-[var(--surface)] text-[var(--text-secondary)] border-[var(--border)] hover:bg-[var(--surface-hover)]"
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
                <span className="text-[12.5px] text-[var(--text-muted)]">
                  Palier actif : {risk.currentRiskPct} % ({formatEur(risk.currentRiskAmount)})
                </span>
              </div>

              <div className="space-y-4">
                {filteredOpps.map((opp) => {
                  const { slPips, lotSize } = estimateLotSize(opp.pair, opp.entry_price, opp.stop_loss, risk.currentRiskAmount);
                  return (
                    <div key={opp.id} className="ac-card p-5 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-[16px] font-bold text-[var(--foreground)]">{opp.pair}</h3>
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
                          <span className="text-[12px] font-medium px-2 py-0.5 rounded-md bg-[var(--surface-inset)] text-[var(--text-secondary)]">
                            {opp.timeframe}
                          </span>
                          <span className="text-[12.5px] text-[var(--text-muted)]">{opp.foundation}</span>
                          <span
                            className={`text-[12px] font-medium px-2 py-0.5 rounded-md border ${
                              opp.phase === "Surveillance"
                                ? "bg-[var(--success-bg)] text-[var(--success)] border-[var(--success-border)]"
                                : opp.phase === "Construction"
                                ? "bg-[var(--warning-bg)] text-[var(--warning)] border-[var(--warning-border)]"
                                : opp.phase === "En cours"
                                ? "bg-[var(--info-bg)] text-[var(--info)] border-[var(--info-border)]"
                                : "bg-[var(--surface-inset)] text-[var(--text-secondary)] border-[var(--border)]"
                            }`}
                          >
                            {opp.phase}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => sendAlertEmail("opportunity", opp.id)}
                            disabled={busy === `mail-${opp.id}`}
                            className="btn-surface inline-flex items-center gap-1.5 h-9 px-3 text-[12.5px] font-medium cursor-pointer"
                          >
                            <Mail className="size-3.5" />
                            Recevoir par email
                          </button>
                          {opp.phase !== "Rejeté" && opp.phase !== "Clôturé" && (
                            <button
                              type="button"
                              onClick={() => takeOpportunity(opp)}
                              disabled={busy === `take-${opp.id}`}
                              className="btn-jade inline-flex items-center gap-1.5 h-9 px-3.5 text-[12.5px] font-medium disabled:opacity-50 cursor-pointer"
                            >
                              <CheckCircle2 className="size-3.5" />
                              J&apos;ai pris ce trade
                            </button>
                          )}
                        </div>
                      </div>

                      <OpportunityChart
                        pair={opp.pair}
                        direction={opp.direction}
                        entryPrice={opp.entry_price}
                        stopLoss={opp.stop_loss}
                        takeProfit={opp.take_profit}
                        ema100={opp.ema_100}
                        candles={opp.candles_json}
                      />

                      <div className="rounded-[10px] border border-[var(--border)] bg-[var(--sidebar)] p-3.5 text-[13px] text-[var(--foreground)] leading-relaxed">
                        <span className="font-semibold">Condition de déclenchement : </span>
                        {opp.trigger_condition}
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                        <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--sidebar)] p-3">
                          <p className="text-[12px] text-[var(--text-muted)]">Entrée</p>
                          <p className="text-[14px] font-bold text-[var(--foreground)] mt-0.5 tabular-nums">{opp.entry_price}</p>
                        </div>
                        <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--sidebar)] p-3">
                          <p className="text-[12px] text-[var(--text-muted)]">Stop Loss ({slPips} pips)</p>
                          <p className="text-[14px] font-bold text-[var(--danger)] mt-0.5 tabular-nums">{opp.stop_loss}</p>
                        </div>
                        <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--sidebar)] p-3">
                          <p className="text-[12px] text-[var(--text-muted)]">Take Profit</p>
                          <p className="text-[14px] font-bold text-[var(--success)] mt-0.5 tabular-nums">{opp.take_profit}</p>
                        </div>
                        <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--sidebar)] p-3">
                          <p className="text-[12px] text-[var(--text-muted)]">Ratio estimé</p>
                          <p className={`text-[14px] font-bold mt-0.5 tabular-nums ${Number(opp.estimated_rr) >= 2.5 ? "text-[var(--success)]" : "text-[var(--warning)]"}`}>
                            {Number(opp.estimated_rr).toFixed(2)} R
                          </p>
                        </div>
                        <div className="rounded-[10px] border border-[var(--success-border)] bg-[var(--brand-soft)] p-3 col-span-2 sm:col-span-1">
                          <p className="text-[12px] text-[var(--brand-text)]">Lot MT5 conseillé</p>
                          <p className="text-[14px] font-bold text-[var(--brand-text)] mt-0.5 tabular-nums">{lotSize} lot</p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[12.5px] text-[var(--text-secondary)] pt-3 border-t border-[var(--border-subtle)]">
                        <div className="space-y-1">
                          <p><strong className="text-[var(--foreground)]">Structure 1 :</strong> {opp.structure_1}</p>
                          <p><strong className="text-[var(--foreground)]">Structure 2 :</strong> {opp.structure_2}</p>
                          <p><strong className="text-[var(--foreground)]">Zone psychologique :</strong> {opp.psych_zone}</p>
                        </div>
                        <div className="space-y-1">
                          <p><strong className="text-[var(--foreground)]">EMA 100 :</strong> {opp.ema_note || opp.ema_100}</p>
                          <p><strong className="text-[var(--foreground)]">Zones de management :</strong> {opp.management_zones}</p>
                          {opp.news_warning && (
                            <p className="text-[var(--warning)]"><strong>Vigilance calendrier :</strong> {opp.news_warning}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}

                {filteredOpps.length === 0 && (
                  <div className="ac-card p-8 text-center text-[13px] text-[var(--text-muted)]">
                    Aucune opportunité dans cette catégorie pour le moment.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================== ONGLET 3 : JOURNAL ==================== */}
          {tab === "journal" && (
            <div className="space-y-4">
              {showNewTrade && (
                <div className="ac-card p-5 space-y-3">
                  <p className="text-[13px] font-semibold text-[var(--foreground)]">Ajouter un trade manuellement</p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
                    <select value={newTradePair} onChange={(e) => setNewTradePair(e.target.value)} className="h-10 rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)] px-2.5 text-[13px]">
                      {FOREX_28_PAIRS.map((p) => <option key={p} value={p}>{p}</option>)}
                    </select>
                    <select value={newTradeTf} onChange={(e) => setNewTradeTf(e.target.value)} className="h-10 rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)] px-2.5 text-[13px]">
                      {TIMEFRAMES.map((tf) => <option key={tf} value={tf}>{tf}</option>)}
                    </select>
                    <select value={newTradeDir} onChange={(e) => setNewTradeDir(e.target.value as "Achat" | "Vente")} className="h-10 rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)] px-2.5 text-[13px]">
                      <option value="Achat">Achat</option>
                      <option value="Vente">Vente</option>
                    </select>
                    <select value={newTradeS2} onChange={(e) => setNewTradeS2(e.target.value)} className="h-10 rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)] px-2.5 text-[13px]">
                      {S2_TYPES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <select value={newTradeFound} onChange={(e) => setNewTradeFound(e.target.value)} className="h-10 rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)] px-2.5 text-[13px]">
                      <option value="Structure détachée">Structure détachée</option>
                      <option value="Two in One">Two in One</option>
                    </select>
                    <select value={newTradeEntryType} onChange={(e) => setNewTradeEntryType(e.target.value as "Cassure directe" | "Pullback")} className="h-10 rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)] px-2.5 text-[13px]">
                      <option value="Cassure directe">Cassure directe</option>
                      <option value="Pullback">Pullback</option>
                    </select>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setShowNewTrade(false)} className="btn-surface h-9 px-3.5 text-[13px] cursor-pointer">
                      Annuler
                    </button>
                    <button type="button" onClick={createManualTrade} disabled={busy === "create-trade"} className="btn-jade h-9 px-4 text-[13px] font-medium cursor-pointer">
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
                    <div key={trade.id} className="ac-card overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setExpandedTradeId(isOpen ? null : trade.id)}
                        className="w-full px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-left hover:bg-[var(--surface-hover)] transition cursor-pointer"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[14px] font-bold text-[var(--foreground)]">{trade.pair}</span>
                          <span className={`text-[12.5px] font-semibold ${trade.direction === "Achat" ? "text-[var(--success)]" : "text-[var(--danger)]"}`}>
                            {trade.direction} · {trade.timeframe}
                          </span>
                          <span className="text-[12.5px] text-[var(--text-muted)]">
                            {trade.structure_2} · {trade.foundation} · {trade.entry_type}
                          </span>
                        </div>

                        <div className="flex items-center gap-2.5">
                          {trade.is_breakeven && trade.status === "En cours" && (
                            <span className="text-[12px] px-2 py-0.5 rounded-md bg-[var(--info-bg)] text-[var(--info)] border border-[var(--info-border)] font-medium">
                              BE sécurisé
                            </span>
                          )}
                          <span
                            className={`text-[12px] font-medium px-2 py-0.5 rounded-md border ${
                              trade.status === "Take profit" || trade.status === "Gains"
                                ? "bg-[var(--success-bg)] text-[var(--success)] border-[var(--success-border)]"
                                : trade.status === "Stop loss"
                                ? "bg-[var(--danger-bg)] text-[var(--danger)] border-[var(--danger-border)]"
                                : "bg-[var(--surface-inset)] text-[var(--text-secondary)] border-[var(--border)]"
                            }`}
                          >
                            {trade.status}
                          </span>
                          {trade.result_r !== null && (
                            <span className={`text-[13px] font-bold tabular-nums ${Number(trade.result_r) >= 0 ? "text-[var(--success)]" : "text-[var(--danger)]"}`}>
                              {Number(trade.result_r) >= 0 ? "+" : ""}{trade.result_r} R ({Number(trade.result_pct) >= 0 ? "+" : ""}{trade.result_pct} %)
                            </span>
                          )}
                          {isOpen ? <ChevronUp className="size-4 text-[var(--text-muted)]" /> : <ChevronDown className="size-4 text-[var(--text-muted)]" />}
                        </div>
                      </button>

                      {isOpen && (
                        <div className="px-5 pb-5 pt-4 border-t border-[var(--border-subtle)] space-y-4">
                          <div className="flex flex-wrap items-center gap-2">
                            {trade.status === "En cours" && (
                              <button
                                type="button"
                                onClick={() =>
                                  patchTrade(
                                    trade.id,
                                    { is_breakeven: !trade.is_breakeven },
                                    !trade.is_breakeven ? "Position passée à Break-Even (budget 1 % libéré)." : "Break-Even retiré."
                                  )
                                }
                                className="h-8 px-3 rounded-[8px] border border-[var(--info-border)] bg-[var(--info-bg)] text-[var(--info)] text-[12.5px] font-medium cursor-pointer"
                              >
                                {trade.is_breakeven ? "Retirer BE" : "Sécuriser à Break-Even"}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                const input = window.prompt("Ratio atteint sur le Take Profit (ex: 2.65) :", "2.5");
                                if (input !== null && !Number.isNaN(Number(input))) {
                                  patchTrade(trade.id, { status: "Take profit", result_r: Number(input) }, "Trade clôturé en Take profit.");
                                }
                              }}
                              className="h-8 px-3 rounded-[8px] border border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success)] text-[12.5px] font-medium cursor-pointer"
                            >
                              Clôturer TP (+R)
                            </button>
                            <button
                              type="button"
                              onClick={() => patchTrade(trade.id, { status: "Gains", result_r: 0 }, "Trade clôturé à Break-Even (0 R).")}
                              className="btn-surface h-8 px-3 text-[12.5px] font-medium cursor-pointer"
                            >
                              Clôturer BE (0 R)
                            </button>
                            <button
                              type="button"
                              onClick={() => patchTrade(trade.id, { status: "Stop loss", result_r: -0.5 }, "Trade clôturé en SL réduit (-0.5 R).")}
                              className="h-8 px-3 rounded-[8px] border border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning)] text-[12.5px] font-medium cursor-pointer"
                            >
                              SL réduit (-0.5 R)
                            </button>
                            <button
                              type="button"
                              onClick={() => patchTrade(trade.id, { status: "Stop loss", result_r: -1 }, "Trade clôturé en Stop loss (-1 R).")}
                              className="h-8 px-3 rounded-[8px] border border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger)] text-[12.5px] font-medium cursor-pointer"
                            >
                              Stop loss (-1 R)
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteTrade(trade.id)}
                              className="ml-auto inline-flex items-center gap-1 h-8 px-2.5 rounded-[8px] text-[12.5px] text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                            >
                              <Trash2 className="size-3.5" />
                              Supprimer
                            </button>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[12.5px] text-[var(--text-secondary)] bg-[var(--sidebar)] rounded-[10px] p-3 border border-[var(--border-subtle)]">
                            <div>Risque : <strong className="text-[var(--foreground)]">{trade.risk_pct} % ({formatEur(trade.risk_amount)})</strong></div>
                            <div>Lot MT5 : <strong className="text-[var(--foreground)]">{trade.lot_size ?? "—"}</strong></div>
                            <div>Entrée / SL / TP : <strong className="text-[var(--foreground)]">{trade.entry_price ?? "—"} / {trade.stop_loss ?? "—"} / {trade.take_profit ?? "—"}</strong></div>
                            <div>Date : <strong className="text-[var(--foreground)]">{trade.day_of_week} · {trade.entry_hour} · {trade.month_name}</strong></div>
                          </div>

                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-[12.5px]">
                              <span className="font-semibold text-[var(--foreground)]">Checklist avant entrée (12 points)</span>
                              <span className="text-[var(--text-muted)] tabular-nums">{checkedCount} / 12 validés</span>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                              {CHECKLIST_12_ITEMS.map((label, idx) => (
                                <label
                                  key={label}
                                  className="flex items-start gap-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--sidebar)] px-2.5 py-2 text-[12.5px] text-[var(--text-secondary)] cursor-pointer hover:bg-[var(--surface-hover)]"
                                >
                                  <input
                                    type="checkbox"
                                    checked={Boolean(checklist[idx])}
                                    onChange={() => {
                                      const next = [...checklist];
                                      next[idx] = !next[idx];
                                      patchTrade(trade.id, { checklist_json: next });
                                    }}
                                    className="mt-0.5 rounded border-[var(--border-control)] accent-[#007F5F]"
                                  />
                                  <span className={checklist[idx] ? "line-through text-[var(--text-disabled)]" : ""}>{label}</span>
                                </label>
                              ))}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            {[
                              { key: "notes_entry", label: "Prise de position", val: trade.notes_entry },
                              { key: "notes_management", label: "Management du trade", val: trade.notes_management },
                              { key: "notes_exit", label: "Clôture de position", val: trade.notes_exit },
                            ].map((sec) => (
                              <div key={sec.key} className="space-y-1">
                                <label className="text-[12.5px] font-medium text-[var(--foreground)]">{sec.label}</label>
                                <textarea
                                  defaultValue={sec.val}
                                  onBlur={(e) => {
                                    if (e.target.value !== sec.val) {
                                      patchTrade(trade.id, { [sec.key]: e.target.value }, "Notes enregistrées.");
                                    }
                                  }}
                                  rows={3}
                                  placeholder="Observations, zones touchées, lien capture TradingView..."
                                  className="w-full rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)] px-3 py-2 text-[12.5px] text-[var(--foreground)] focus:outline-none focus:border-[#007F5F]"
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
                    Aucun trade enregistré pour le moment. Clique sur « J&apos;ai pris ce trade » depuis le Pipeline ou crée un trade manuel.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================== ONGLET 4 : STATISTIQUES ==================== */}
          {tab === "stats" && (
            <div className="space-y-4">
              <div className="ac-card p-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-[12px] text-[var(--text-muted)]">Trades clôturés</p>
                  <p className="text-[22px] font-bold text-[var(--foreground)] tabular-nums">{risk.closedCount}</p>
                </div>
                <div>
                  <p className="text-[12px] text-[var(--text-muted)]">Taux de réussite</p>
                  <p className="text-[22px] font-bold text-[var(--foreground)] tabular-nums">{risk.winRate} %</p>
                </div>
                <div>
                  <p className="text-[12px] text-[var(--text-muted)]">Gains / Pertes</p>
                  <p className="text-[22px] font-bold text-[var(--foreground)] tabular-nums">{risk.winCount} / {risk.lossCount}</p>
                </div>
                <div>
                  <p className="text-[12px] text-[var(--text-muted)]">Somme en R</p>
                  <p className={`text-[22px] font-bold tabular-nums ${risk.totalR >= 0 ? "text-[var(--success)]" : "text-[var(--danger)]"}`}>
                    {risk.totalR >= 0 ? "+" : ""}{risk.totalR} R
                  </p>
                </div>
                <div>
                  <p className="text-[12px] text-[var(--text-muted)]">Performance capital</p>
                  <p className={`text-[22px] font-bold tabular-nums ${risk.totalPnlPct >= 0 ? "text-[var(--success)]" : "text-[var(--danger)]"}`}>
                    {risk.totalPnlPct >= 0 ? "+" : ""}{risk.totalPnlPct} %
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {statGroups.map((group) => (
                  <div key={group.title} className="ac-card p-5">
                    <h3 className="text-[13.5px] font-semibold text-[var(--foreground)] mb-3">{group.title}</h3>
                    {group.rows.length === 0 ? (
                      <p className="text-[12.5px] text-[var(--text-muted)]">Aucune donnée clôturée.</p>
                    ) : (
                      <table className="w-full text-[12.5px]">
                        <thead>
                          <tr className="text-left text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
                            <th className="py-1.5 font-medium">Critère</th>
                            <th className="py-1.5 text-right font-medium">Win %</th>
                            <th className="py-1.5 text-right font-medium">R</th>
                            <th className="py-1.5 text-right font-medium">%</th>
                          </tr>
                        </thead>
                        <tbody>
                          {group.rows.map((r) => (
                            <tr key={r.label} className="border-b border-[var(--border-subtle)] last:border-0 text-[var(--text-secondary)]">
                              <td className="py-2 font-medium text-[var(--foreground)]">{r.label}</td>
                              <td className="py-2 text-right tabular-nums">{Math.round((r.wins / r.count) * 100)} %</td>
                              <td className={`py-2 text-right font-semibold tabular-nums ${r.sumR >= 0 ? "text-[var(--success)]" : "text-[var(--danger)]"}`}>
                                {r.sumR >= 0 ? "+" : ""}{r.sumR}
                              </td>
                              <td className="py-2 text-right tabular-nums">{r.sumPct >= 0 ? "+" : ""}{r.sumPct} %</td>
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

          {/* ==================== ONGLET 5 : PARAMÈTRES ==================== */}
          {tab === "settings" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="ac-card p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="size-4 text-[var(--brand-primary)]" />
                  <h2 className="text-[15px] font-semibold text-[var(--foreground)]">Capital, Risque & Fréquence de scan</h2>
                </div>

                <div className="space-y-3.5">
                  <div>
                    <label className="block text-[12.5px] font-medium text-[var(--foreground)] mb-1">Nom du compte</label>
                    <input
                      value={accountNameInput}
                      onChange={(e) => setAccountNameInput(e.target.value)}
                      className="w-full h-10 rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)] px-3 text-[13.5px]"
                    />
                  </div>

                  <div>
                    <label className="block text-[12.5px] font-medium text-[var(--foreground)] mb-1">
                      Capital de départ (€) — tous les calculs s&apos;adaptent automatiquement
                    </label>
                    <input
                      type="number"
                      min={100}
                      step={100}
                      value={capitalInput}
                      onChange={(e) => setCapitalInput(e.target.value)}
                      className="w-full h-10 rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)] px-3 text-[13.5px] tabular-nums"
                    />
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {[1000, 5000, 10000, 25000, 50000, 100000].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setCapitalInput(String(preset))}
                          className="btn-surface px-2.5 py-1 text-[12px] cursor-pointer"
                        >
                          {formatEur(preset)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[12.5px] font-medium text-[var(--foreground)] mb-1">Risque de base (%)</label>
                      <input
                        type="number"
                        min={0.25}
                        max={3}
                        step={0.25}
                        value={baseRiskInput}
                        onChange={(e) => setBaseRiskInput(e.target.value)}
                        className="w-full h-10 rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)] px-3 text-[13.5px] tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[12.5px] font-medium text-[var(--foreground)] mb-1">Intervalle scan MT5 (heures, min 0.5)</label>
                      <input
                        type="number"
                        min={0.5}
                        max={4}
                        step={0.5}
                        value={scanHoursInput}
                        onChange={(e) => setScanHoursInput(e.target.value)}
                        className="w-full h-10 rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)] px-3 text-[13.5px] tabular-nums"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[12.5px] font-medium text-[var(--foreground)] mb-1">Adresse email des alertes (Resend)</label>
                    <input
                      type="email"
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      className="w-full h-10 rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)] px-3 text-[13.5px]"
                    />
                  </div>

                  <button
                    type="button"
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
                    className="btn-jade inline-flex items-center gap-1.5 h-10 px-4 text-[13px] font-medium cursor-pointer"
                  >
                    <Check className="size-4" />
                    Enregistrer les paramètres
                  </button>
                </div>
              </div>

              <div className="ac-card p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Clock className="size-4 text-[var(--brand-primary)]" />
                    <h2 className="text-[15px] font-semibold text-[var(--foreground)]">Historique des alertes Resend</h2>
                  </div>
                  <span className="text-[12px] text-[var(--text-muted)]">
                    Dernier scan MT5 : {settings.last_scan_at ? new Date(settings.last_scan_at).toLocaleString("fr-FR") : "En attente"}
                  </span>
                </div>

                {data.alertLogs.length === 0 ? (
                  <p className="text-[13px] text-[var(--text-muted)]">
                    Aucun email envoyé pour le moment. Clique sur « Briefing email » dans la barre latérale pour tester Resend.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {data.alertLogs.map((log) => (
                      <div key={log.id} className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--sidebar)] p-3 text-[12.5px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-[var(--foreground)]">{log.subject}</span>
                          <span className={log.status === "sent" ? "text-[var(--success)] font-semibold" : "text-[var(--danger)] font-semibold"}>
                            {log.status === "sent" ? "Envoyé" : "Erreur"}
                          </span>
                        </div>
                        <p className="text-[var(--text-muted)] mt-1">
                          {log.recipient} · {new Date(log.created_at).toLocaleString("fr-FR")}
                        </p>
                        {log.error_message && <p className="text-[var(--danger)] mt-1">{log.error_message}</p>}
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
