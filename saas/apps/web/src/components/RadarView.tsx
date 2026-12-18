"use client";

import { useMemo, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  CheckCircle2,
  Clock,
  Filter,
  LineChart,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  TrendingUp,
  XCircle,
} from "lucide-react";
import { FOREX_28_PAIRS } from "@/lib/constants";
import type { OpportunityRow } from "./DashboardApp";
import type { AlertDraftPayload } from "./AlertsView";

type PriorityTier = "A" | "B" | "C";

interface ScoredOpportunity {
  opp: OpportunityRow;
  score: number;
  tier: PriorityTier;
  tierLabel: string;
  checks: {
    s1Ok: boolean;
    s1Note: string;
    s2Ok: boolean;
    emaOk: boolean;
    rrOk: boolean;
    macroOk: boolean;
  };
  roundLevel: string;
}

interface RadarViewProps {
  opportunities: OpportunityRow[];
  openTradePairs: string[];
  autoNewsByPair?: Record<string, string>;
  busyKey: string | null;
  onPromoteToPipeline: (opp: OpportunityRow) => Promise<void> | void;
  onRejectOpportunity: (opp: OpportunityRow) => Promise<void> | void;
  onOpenInPipeline: () => void;
  onOpenChart: (pair: string, timeframe: string) => void;
  onCreateAlert: (draft: AlertDraftPayload) => void;
  onAskPaco: (question: string, contextLabel: string) => void;
  onRefresh: () => Promise<void> | void;
}

function formatPrice(pair: string, val: number | null | undefined): string {
  if (val == null || !Number.isFinite(Number(val)) || Number(val) === 0) return "—";
  const digits = pair.toUpperCase().includes("JPY") ? 3 : 5;
  return Number(val).toFixed(digits);
}

function nearestRoundLevel(pair: string, price: number | null | undefined): string {
  if (price == null || !Number.isFinite(Number(price)) || Number(price) <= 0) return "—";
  const isJpy = pair.toUpperCase().includes("JPY");
  const step = isJpy ? 0.5 : 0.005;
  const rounded = Math.round(Number(price) / step) * step;
  return rounded.toFixed(isJpy ? 2 : 4);
}

function scoreOpportunity(opp: OpportunityRow, autoNewsSummary?: string): ScoredOpportunity {
  let score = 0;

  // 1. Phase maturity (max 26)
  if (opp.phase === "En cours") score += 26;
  else if (opp.phase === "Surveillance") score += 25;
  else if (opp.phase === "En consultation") score += 17;
  else if (opp.phase === "Construction") score += 13;

  // 2. Risk:Reward (max 24)
  const rr = Number(opp.estimated_rr || 0);
  const rrOk = rr >= 2.5;
  if (rr >= 3.2) score += 24;
  else if (rr >= 2.5) score += 21;
  else if (rr >= 2.0) score += 11;
  else if (rr > 0) score += 4;

  // 3. Timeframe priority M30/H1/H2 (max 12)
  const tfUpper = (opp.timeframe || "").toUpperCase();
  if (tfUpper === "M30" || tfUpper === "H1" || tfUpper === "H2") score += 12;
  else score += 8;

  // 4. EMA 100 alignment (max 15)
  const emaVal = opp.ema_100 != null ? Number(opp.ema_100) : null;
  const entryVal = Number(opp.entry_price || 0);
  const emaNoteLow = (opp.ema_note || "").toLowerCase();
  let emaOk = false;
  if (emaVal && entryVal > 0) {
    emaOk = opp.direction === "Achat" ? entryVal >= emaVal : entryVal <= emaVal;
  } else if (emaNoteLow.includes("valid") || emaNoteLow.includes("au-dessus") || emaNoteLow.includes("en dessous") || emaNoteLow.includes("align")) {
    emaOk = true;
  }
  if (emaOk) score += 15;
  else score += 5;

  // 5. Structure 1 & 2 quality (max 13)
  const s1Text = (opp.structure_1 || "").toLowerCase();
  const s2Text = (opp.structure_2 || "").toLowerCase();
  const has3Pivots = s1Text.includes("3 pivot") || s1Text.includes("3 rebond") || s1Text.includes("dow confirm");
  const has2Pivots = s1Text.includes("2 pivot") || s1Text.includes("par défaut");
  const s1Ok = Boolean(opp.structure_1 && opp.structure_1.trim().length > 4);
  const s2Ok = Boolean(opp.structure_2 && opp.structure_2.trim().length > 4);
  if (has3Pivots) score += 8;
  else if (has2Pivots) score += 6;
  else if (s1Ok) score += 6;
  if (s2Ok && opp.phase === "Surveillance") score += 5;
  else if (s2Ok) score += 3;

  // 6. Swap & Economic calendar (max 10)
  const swapOk = opp.swap_status !== "Négatif";
  const effectiveNews = (autoNewsSummary || opp.news_warning || "").trim();
  const hasNewsWarn = Boolean(
    effectiveNews.length > 0 &&
      !effectiveNews.toLowerCase().includes("aucun") &&
      !effectiveNews.toLowerCase().includes("ras") &&
      !effectiveNews.toLowerCase().includes("calme")
  );
  if (opp.swap_status === "Positif") score += 5;
  else if (opp.swap_status === "Neutre") score += 4;
  else score += 1;
  if (!hasNewsWarn) score += 5;

  const clamped = Math.min(100, Math.max(10, Math.round(score)));
  const tier: PriorityTier = clamped >= 78 && rrOk ? "A" : clamped >= 60 ? "B" : "C";
  const tierLabel =
    tier === "A"
      ? "Priorité A · Prête"
      : tier === "B"
        ? "Priorité B · À suivre"
        : "Priorité C · Précoce";

  return {
    opp,
    score: clamped,
    tier,
    tierLabel,
    checks: {
      s1Ok,
      s1Note: has3Pivots ? "S1 · 3 pivots" : has2Pivots ? "S1 · 2 pivots (défaut)" : "S1 Dow",
      s2Ok,
      emaOk,
      rrOk,
      macroOk: swapOk && !hasNewsWarn,
    },
    roundLevel: nearestRoundLevel(opp.pair, opp.entry_price),
  };
}

export function RadarView({
  opportunities,
  openTradePairs,
  autoNewsByPair,
  busyKey,
  onPromoteToPipeline,
  onRejectOpportunity,
  onOpenInPipeline,
  onOpenChart,
  onCreateAlert,
  onAskPaco,
  onRefresh,
}: RadarViewProps) {
  const [filterMode, setFilterMode] = useState<"all" | "A" | "Surveillance" | "Construction" | "Achat" | "Vente">("all");
  const [search, setSearch] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const activeOpps = useMemo(
    () =>
      opportunities.filter(
        (o) => o.phase !== "Rejeté" && o.phase !== "Clôturé"
      ),
    [opportunities]
  );

  const scored = useMemo(() => {
    return activeOpps
      .map((o) => scoreOpportunity(o, autoNewsByPair?.[o.pair]))
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return Number(b.opp.estimated_rr || 0) - Number(a.opp.estimated_rr || 0);
      });
  }, [activeOpps, autoNewsByPair]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scored.filter((item) => {
      if (filterMode === "A" && item.tier !== "A") return false;
      if (filterMode === "Surveillance" && item.opp.phase !== "Surveillance") return false;
      if (filterMode === "Construction" && item.opp.phase !== "Construction" && item.opp.phase !== "En consultation") return false;
      if (filterMode === "Achat" && item.opp.direction !== "Achat") return false;
      if (filterMode === "Vente" && item.opp.direction !== "Vente") return false;
      if (q) {
        const hay = `${item.opp.pair} ${item.opp.timeframe} ${item.opp.direction} ${item.opp.foundation} ${item.opp.s2_type}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [scored, filterMode, search]);

  const countTierA = scored.filter((s) => s.tier === "A").length;
  const countSurveillance = scored.filter((s) => s.opp.phase === "Surveillance").length;
  const countConstruction = scored.filter((s) => s.opp.phase === "Construction" || s.opp.phase === "En consultation").length;

  const pairStatusMap = useMemo(() => {
    const map = new Map<string, ScoredOpportunity>();
    for (const s of scored) {
      const existing = map.get(s.opp.pair);
      if (!existing || s.score > existing.score) {
        map.set(s.opp.pair, s);
      }
    }
    return map;
  }, [scored]);

  const openPairsSet = useMemo(() => new Set(openTradePairs), [openTradePairs]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI summary strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="ac-card p-4 space-y-1">
          <p className="text-[12px] text-[var(--text-muted)]">Priorité A · Prêtes</p>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[24px] font-bold font-mono text-[var(--foreground)]">{countTierA}</span>
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--success-border)] bg-[var(--success-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--success)]">
              Score ≥ 78
            </span>
          </div>
          <p className="text-[11.5px] text-[var(--text-secondary)]">R:R ≥ 2,5 et critères alignés</p>
        </div>

        <div className="ac-card p-4 space-y-1">
          <p className="text-[12px] text-[var(--text-muted)]">Synchronisées Pipeline</p>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[24px] font-bold font-mono text-[var(--foreground)]">{countSurveillance}</span>
            <button
              type="button"
              onClick={onOpenInPipeline}
              className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--brand-text)] hover:underline cursor-pointer"
            >
              Pipeline
              <ArrowUpRight className="size-3" />
            </button>
          </div>
          <p className="text-[11.5px] text-[var(--text-secondary)]">En Surveillance active</p>
        </div>

        <div className="ac-card p-4 space-y-1">
          <p className="text-[12px] text-[var(--text-muted)]">En préparation</p>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[24px] font-bold font-mono text-[var(--foreground)]">{countConstruction}</span>
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-inset)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
              Construction
            </span>
          </div>
          <p className="text-[11.5px] text-[var(--text-secondary)]">À basculer dès maturation</p>
        </div>

        <div className="ac-card p-4 space-y-1">
          <p className="text-[12px] text-[var(--text-muted)]">Couverture MT5</p>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[24px] font-bold font-mono text-[var(--foreground)]">28</span>
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-inset)] px-2 py-0.5 text-[11px] font-mono text-[var(--text-secondary)]">
              M30–H4
            </span>
          </div>
          <p className="text-[11.5px] text-[var(--text-secondary)]">Paires Forex majeures &amp; mineures</p>
        </div>
      </div>

      {/* Filters & sync toolbar */}
      <div className="ac-card p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[12px] text-[var(--text-muted)] mr-1">
            <Filter className="size-3.5" />
            Filtre :
          </span>
          {(
            [
              { id: "all", label: `Toutes (${scored.length})` },
              { id: "A", label: `Priorité A (${countTierA})` },
              { id: "Surveillance", label: `Surveillance (${countSurveillance})` },
              { id: "Construction", label: `Construction (${countConstruction})` },
              { id: "Achat", label: "Achat" },
              { id: "Vente", label: "Vente" },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterMode(f.id)}
              className={`h-8 px-3 rounded-[8px] text-[12px] font-medium transition cursor-pointer ${
                filterMode === f.id
                  ? "pill-active shadow-2xs"
                  : "text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-48">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-[var(--text-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher une paire…"
              style={{ paddingLeft: "2rem" }}
              className="w-full h-8 rounded-[9px] border border-[var(--border)] bg-[var(--input-bg)] pr-3 text-[12px] text-[var(--foreground)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--brand-primary)]"
            />
          </div>
          <button
            type="button"
            disabled={refreshing}
            onClick={() => void handleRefresh()}
            className="btn-surface inline-flex items-center gap-1.5 h-8 px-3 text-[12px] font-medium shrink-0 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Actualiser
          </button>
        </div>
      </div>

      {/* Ranked Opportunities List */}
      {filtered.length === 0 ? (
        <div className="ac-card p-8 text-center space-y-2.5">
          <p className="text-[14px] font-semibold text-[var(--foreground)]">
            Aucune opportunité dans ce filtre pour le moment
          </p>
          <p className="text-[12.5px] text-[var(--text-secondary)] max-w-md mx-auto">
            Le Worker MT5 scanne les 28 paires Forex en continu. Dès qu&apos;une Structure 1 Dow et une Structure 2 se dessinent, elle est classée ici par fiabilité et prête à basculer dans ton Pipeline.
          </p>
          {filterMode !== "all" && (
            <button
              type="button"
              onClick={() => setFilterMode("all")}
              className="btn-surface inline-flex items-center gap-1.5 h-8 px-3.5 text-[12px] font-medium mt-1 cursor-pointer"
            >
              Afficher toutes les opportunités
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item, idx) => {
            const { opp, score, tier, tierLabel, checks, roundLevel } = item;
            const isSyncedPipeline = opp.phase === "Surveillance" || opp.phase === "En cours";
            const isBusy = busyKey === `opp-${opp.id}`;
            const isBuy = opp.direction === "Achat";

            return (
              <div
                key={opp.id}
                className="ac-card p-4 sm:p-5 space-y-3.5 transition hover:border-[var(--border-control)]"
              >
                {/* Top row: Rank + Score + Pair + Direction + Sync status */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                    <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-[8px] bg-[var(--surface-inset)] border border-[var(--border)] font-mono text-[12px] font-semibold text-[var(--text-secondary)]">
                      #{idx + 1}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-[8px] font-mono text-[12px] font-bold border ${
                        tier === "A"
                          ? "border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success)]"
                          : tier === "B"
                            ? "border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning)]"
                            : "border-[var(--border)] bg-[var(--surface-inset)] text-[var(--text-secondary)]"
                      }`}
                    >
                      {score}/100
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[16px] font-bold tracking-tight text-[var(--foreground)] font-mono">
                        {opp.pair}
                      </span>
                      <span className="inline-flex items-center h-6 px-2 rounded-[6px] bg-[var(--surface-inset)] border border-[var(--border)] font-mono text-[11.5px] font-medium text-[var(--foreground)]">
                        {opp.timeframe}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 h-6 px-2 rounded-[6px] text-[11.5px] font-semibold border ${
                          isBuy
                            ? "border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success)]"
                            : "border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger)]"
                        }`}
                      >
                        {isBuy ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}
                        {opp.direction}
                      </span>
                      <span className="text-[12px] text-[var(--text-secondary)]">
                        {opp.foundation}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 h-6 px-2.5 rounded-full text-[11.5px] font-medium border ${
                        tier === "A"
                          ? "border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success)]"
                          : tier === "B"
                            ? "border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning)]"
                            : "border-[var(--border)] bg-[var(--surface-inset)] text-[var(--text-muted)]"
                      }`}
                    >
                      {tierLabel}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 h-6 px-2.5 rounded-full text-[11.5px] font-medium border ${
                        isSyncedPipeline
                          ? "border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--brand-text)]"
                          : "border-[var(--border)] bg-[var(--surface-inset)] text-[var(--text-secondary)]"
                      }`}
                    >
                      {isSyncedPipeline ? (
                        <>
                          <CheckCircle2 className="size-3" />
                          Dans le Pipeline ({opp.phase})
                        </>
                      ) : (
                        <>
                          <Clock className="size-3" />
                          {opp.phase}
                        </>
                      )}
                    </span>
                  </div>
                </div>

                {/* 5-point Double Structure checklist chips */}
                <div className="flex flex-wrap items-center gap-1.5 text-[11.5px]">
                  {[
                    { ok: checks.s1Ok, label: checks.s1Note },
                    { ok: checks.s2Ok, label: opp.s2_type ? `S2 · ${opp.s2_type}` : "S2 développée" },
                    { ok: checks.emaOk, label: opp.ema_100 ? `EMA 100 (${formatPrice(opp.pair, opp.ema_100)})` : "EMA 100" },
                    { ok: checks.rrOk, label: `R:R ${Number(opp.estimated_rr || 0).toFixed(2)}` },
                    { ok: checks.macroOk, label: `Swap ${opp.swap_status}` },
                  ].map((c) => (
                    <span
                      key={c.label}
                      className={`inline-flex items-center gap-1 h-6 px-2 rounded-[6px] border ${
                        c.ok
                          ? "border-[var(--border)] bg-[var(--surface-inset)] text-[var(--foreground)]"
                          : "border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning)]"
                      }`}
                    >
                      <span
                        className={`size-1.5 rounded-full ${
                          c.ok ? "bg-[var(--success)]" : "bg-[var(--warning)]"
                        }`}
                      />
                      {c.label}
                    </span>
                  ))}
                  {autoNewsByPair?.[opp.pair] ? (
                    <span className="inline-flex items-center gap-1 h-6 px-2 rounded-[6px] border border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning)]">
                      Annonce : {autoNewsByPair[opp.pair]}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 h-6 px-2 rounded-[6px] border border-[var(--border)] bg-[var(--surface-inset)] text-[var(--text-secondary)]">
                      <span className="size-1.5 rounded-full bg-[var(--success)]" />
                      Aucune annonce économique
                    </span>
                  )}
                </div>

                {/* Key price levels grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-3 text-[12px]">
                  <div>
                    <span className="block text-[11px] text-[var(--text-muted)]">Entrée</span>
                    <span className="font-mono font-semibold text-[var(--foreground)]">
                      {formatPrice(opp.pair, opp.entry_price)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-[var(--text-muted)]">Stop Loss</span>
                    <span className="font-mono font-semibold text-[var(--danger)]">
                      {formatPrice(opp.pair, opp.stop_loss)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-[var(--text-muted)]">Take Profit</span>
                    <span className="font-mono font-semibold text-[var(--success)]">
                      {formatPrice(opp.pair, opp.take_profit)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-[var(--text-muted)]">Ratio R:R</span>
                    <span className="font-mono font-semibold text-[var(--foreground)]">
                      1 : {Number(opp.estimated_rr || 0).toFixed(2)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-[var(--text-muted)]">Zone psycho</span>
                    <span className="font-mono text-[var(--foreground)] truncate block" title={opp.psych_zone || "—"}>
                      {opp.psych_zone || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-[var(--text-muted)]">Chiffre rond</span>
                    <span className="font-mono text-[var(--text-secondary)]">{roundLevel}</span>
                  </div>
                </div>

                {/* Trigger condition summary */}
                {opp.trigger_condition && (
                  <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">
                    <span className="font-medium text-[var(--foreground)]">Déclencheur : </span>
                    {opp.trigger_condition}
                  </p>
                )}

                {/* Actions synchronized with Pipeline, Charts, Alerts, Paco */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--border-subtle)]">
                  <div className="flex flex-wrap items-center gap-2">
                    {!isSyncedPipeline ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void onPromoteToPipeline(opp)}
                        className="btn-jade inline-flex items-center gap-1.5 h-8 px-3.5 text-[12px] font-medium cursor-pointer disabled:opacity-50"
                      >
                        <ArrowRight className="size-3.5" />
                        {isBusy ? "Synchronisation…" : "Basculer en Surveillance (Pipeline)"}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={onOpenInPipeline}
                        className="btn-jade inline-flex items-center gap-1.5 h-8 px-3.5 text-[12px] font-medium cursor-pointer"
                      >
                        <ShieldCheck className="size-3.5" />
                        Ouvrir dans le Pipeline
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onOpenChart(opp.pair, opp.timeframe)}
                      className="btn-surface inline-flex items-center gap-1.5 h-8 px-3 text-[12px] font-medium cursor-pointer"
                    >
                      <LineChart className="size-3.5" />
                      Courbe
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onCreateAlert({
                          pair: opp.pair,
                          timeframe: opp.timeframe,
                          condition_type: opp.direction === "Achat" ? "above" : "below",
                          target_price: Number(opp.entry_price || 0) || undefined,
                          alert_category: "Entrée / Cassure",
                          note: `${opp.direction} · ${opp.foundation} · SL ${formatPrice(opp.pair, opp.stop_loss)} · TP ${formatPrice(opp.pair, opp.take_profit)}`,
                          opportunity_id: opp.id,
                        })
                      }
                      className="btn-surface inline-flex items-center gap-1.5 h-8 px-3 text-[12px] font-medium cursor-pointer"
                    >
                      <Bell className="size-3.5" />
                      Alerte
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onAskPaco(
                          `Analyse cette opportunité Radar (${opp.pair} ${opp.timeframe}, ${opp.direction}, ${opp.foundation}, score ${score}/100, entrée ${formatPrice(opp.pair, opp.entry_price)}, SL ${formatPrice(opp.pair, opp.stop_loss)}, TP ${formatPrice(opp.pair, opp.take_profit)}, R:R ${Number(opp.estimated_rr || 0).toFixed(2)}). Est-elle vraiment prête à basculer en exécution ?`,
                          `${opp.pair} ${opp.timeframe} · Radar (${score}/100)`
                        )
                      }
                      className="btn-surface inline-flex items-center gap-1.5 h-8 px-3 text-[12px] font-medium cursor-pointer"
                    >
                      <Sparkles className="size-3.5 text-[var(--brand-primary)]" />
                      Paco
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void onRejectOpportunity(opp)}
                    className="inline-flex items-center gap-1 h-8 px-2.5 rounded-[8px] text-[12px] text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-bg)] transition cursor-pointer disabled:opacity-50"
                    title="Écarter du Radar et du Pipeline"
                  >
                    <XCircle className="size-3.5" />
                    Écarter
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 28 Forex Pairs Live Coverage Matrix */}
      <div className="ac-card p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[14px] font-semibold text-[var(--foreground)]">
              Matrice des 28 paires Forex
            </h2>
            <p className="text-[12px] text-[var(--text-secondary)]">
              Clique sur n&apos;importe quelle paire pour ouvrir sa courbe TradingView en plein écran.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11.5px] text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-[var(--success)]" />
              Priorité A / Surveillance
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-[var(--warning)]" />
              En construction
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-[var(--brand-primary)]" />
              Trade en cours
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-[var(--border-control)]" />
              Neutre
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
          {FOREX_28_PAIRS.map((pair) => {
            const match = pairStatusMap.get(pair);
            const hasOpenTrade = openPairsSet.has(pair);
            const dotClass = hasOpenTrade
              ? "bg-[var(--brand-primary)]"
              : match?.tier === "A" || match?.opp.phase === "Surveillance"
                ? "bg-[var(--success)]"
                : match
                  ? "bg-[var(--warning)]"
                  : "bg-[var(--border-control)]";

            return (
              <button
                key={pair}
                type="button"
                onClick={() => onOpenChart(pair, match?.opp.timeframe || "H1")}
                className={`flex items-center justify-between gap-1.5 rounded-[9px] border px-2.5 py-2 text-left transition cursor-pointer ${
                  match || hasOpenTrade
                    ? "border-[var(--border-control)] bg-[var(--surface-inset)] hover:border-[var(--brand-primary)]"
                    : "border-[var(--border-subtle)] bg-[var(--surface)] hover:bg-[var(--surface-hover)]"
                }`}
                title={
                  match
                    ? `${pair} · ${match.opp.timeframe} · ${match.opp.direction} · Score ${match.score}/100`
                    : `Ouvrir ${pair} (H1) sur Graphiques`
                }
              >
                <div className="min-w-0">
                  <span className="block font-mono text-[12px] font-semibold text-[var(--foreground)]">
                    {pair}
                  </span>
                  <span className="block text-[10.5px] font-mono text-[var(--text-muted)] truncate">
                    {hasOpenTrade
                      ? "En cours"
                      : match
                        ? `${match.opp.timeframe} · ${match.score}`
                        : "Neutre"}
                  </span>
                </div>
                <span className={`size-2 shrink-0 rounded-full ${dotClass}`} />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
