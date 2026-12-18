"use client";

import { useEffect, useState } from "react";
import { Bell, CheckCircle2, LineChart, Pause, Play, Plus, RefreshCw, ShieldCheck, SlidersHorizontal, Trash2, Zap } from "lucide-react";
import { FOREX_28_PAIRS, TIMEFRAMES } from "@/lib/constants";
import { estimateLotSize, type TradeRow } from "@/lib/risk";
import type { OpportunityRow } from "./DashboardApp";

export interface Mt5DemoAccountOption {
  id: number;
  label: string;
  login: string;
  server: string;
  is_demo: boolean;
}

export interface PriceAlertRow {
  id: number;
  pair: string;
  timeframe: string;
  condition_type: "above" | "below" | "zone" | "breakeven" | "sl_watch" | "tp_watch";
  target_price: number;
  target_price_high: number | null;
  alert_category: string;
  note: string;
  opportunity_id: number | null;
  trade_id: number | null;
  status: "active" | "triggered" | "paused";
  triggered_price: number | null;
  triggered_at: string | null;
  auto_execute?: boolean;
  auto_action?: "notify" | "open_trade" | "modify_sltp";
  wait_candle_close?: boolean;
  direction?: "Achat" | "Vente" | null;
  stop_loss?: number | null;
  take_profit?: number | null;
  mt5_account_id?: number | null;
  created_at: string;
}

export interface AlertDraftPayload {
  pair: string;
  timeframe?: string;
  condition_type?: PriceAlertRow["condition_type"];
  target_price?: number;
  alert_category?: string;
  note?: string;
  opportunity_id?: number;
  trade_id?: number;
}

interface AlertsViewProps {
  opportunities: OpportunityRow[];
  openTrades: TradeRow[];
  mt5Accounts: Mt5DemoAccountOption[];
  currentRiskAmount: number;
  draft?: AlertDraftPayload | null;
  onDraftConsumed?: () => void;
  onOpenChart: (pair: string, tf: string) => void;
  onNotify: (type: "ok" | "err", text: string) => void;
}

const CONDITION_OPTIONS: { value: PriceAlertRow["condition_type"]; label: string }[] = [
  { value: "above", label: "Prix passe au-dessus (≥)" },
  { value: "below", label: "Prix passe en dessous (≤)" },
  { value: "zone", label: "Zone de prix touchée (bas – haut)" },
  { value: "breakeven", label: "Break-Even atteint" },
  { value: "sl_watch", label: "Approche / Contact SL" },
  { value: "tp_watch", label: "Approche / Contact TP" },
];

const CATEGORIES = [
  "Entrée / Cassure",
  "Pullback confirmé",
  "Break-Even",
  "Gestion SL / TP",
  "Surveillance générale",
];

function formatCondition(a: PriceAlertRow): string {
  switch (a.condition_type) {
    case "above":
      return `Prix ≥ ${a.target_price}`;
    case "below":
      return `Prix ≤ ${a.target_price}`;
    case "zone":
      return `Zone ${a.target_price} – ${a.target_price_high ?? a.target_price}`;
    case "breakeven":
      return `Break-Even à ${a.target_price}`;
    case "sl_watch":
      return `Contact SL (${a.target_price})`;
    case "tp_watch":
      return `Contact TP (${a.target_price})`;
    default:
      return `Cible ${a.target_price}`;
  }
}

export function AlertsView({
  opportunities,
  openTrades,
  mt5Accounts,
  currentRiskAmount,
  draft,
  onDraftConsumed,
  onOpenChart,
  onNotify,
}: AlertsViewProps) {
  const [alerts, setAlerts] = useState<PriceAlertRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState<"all" | "active" | "triggered" | "paused">("all");

  const demoAccounts = mt5Accounts.filter((a) => a.is_demo);
  const mt5OpenTrades = openTrades.filter((t) => Boolean((t as TradeRow & { mt5_ticket?: number | null }).mt5_ticket));

  const [pair, setPair] = useState<string>("EUR/GBP");
  const [timeframe, setTimeframe] = useState<string>("H1");
  const [conditionType, setConditionType] = useState<PriceAlertRow["condition_type"]>("above");
  const [targetPrice, setTargetPrice] = useState<string>("");
  const [targetPriceHigh, setTargetPriceHigh] = useState<string>("");
  const [category, setCategory] = useState<string>("Entrée / Cassure");
  const [note, setNote] = useState<string>("");
  const [oppId, setOppId] = useState<number | undefined>(undefined);
  const [tradeId, setTradeId] = useState<number | undefined>(undefined);

  // Action on trigger: notify (default) | open_trade (MT5 DEMO) | modify_sltp (Trade Management MT5 DEMO)
  const [autoAction, setAutoAction] = useState<"notify" | "open_trade" | "modify_sltp">("notify");
  const [direction, setDirection] = useState<"Achat" | "Vente">("Achat");
  const [stopLoss, setStopLoss] = useState<string>("");
  const [takeProfit, setTakeProfit] = useState<string>("");
  const [waitCandleClose, setWaitCandleClose] = useState<boolean>(true);
  const [mt5AccountId, setMt5AccountId] = useState<string>(demoAccounts[0] ? String(demoAccounts[0].id) : "");

  useEffect(() => {
    if (!mt5AccountId && demoAccounts[0]) {
      setMt5AccountId(String(demoAccounts[0].id));
    }
  }, [demoAccounts, mt5AccountId]);

  const loadAlerts = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/alerts", { cache: "no-store" });
      const json = await res.json();
      if (res.ok) setAlerts(json.alerts || []);
    } catch {
      onNotify("err", "Impossible de charger vos alertes.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAlerts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!draft) return;
    setPair(draft.pair);
    if (draft.timeframe) setTimeframe(draft.timeframe);
    if (draft.condition_type) setConditionType(draft.condition_type);
    if (draft.target_price) setTargetPrice(String(draft.target_price));
    if (draft.alert_category) setCategory(draft.alert_category);
    if (draft.note !== undefined) setNote(draft.note);
    setOppId(draft.opportunity_id);
    setTradeId(draft.trade_id);
    onDraftConsumed?.();
  }, [draft, onDraftConsumed]);

  // Live R:R & Lot preview when autoAction === "open_trade"
  const numEntry = Number(targetPrice.replace(",", "."));
  const numSl = Number(stopLoss.replace(",", "."));
  const numTp = Number(takeProfit.replace(",", "."));
  const hasValidOpenLevels =
    autoAction === "open_trade" &&
    Number.isFinite(numEntry) &&
    Number.isFinite(numSl) &&
    Number.isFinite(numTp) &&
    numEntry > 0 &&
    numSl > 0 &&
    numTp > 0;
  const liveRiskDist = hasValidOpenLevels ? (direction === "Achat" ? numEntry - numSl : numSl - numEntry) : 0;
  const liveRewardDist = hasValidOpenLevels ? (direction === "Achat" ? numTp - numEntry : numEntry - numTp) : 0;
  const liveRR = liveRiskDist > 0 && liveRewardDist > 0 ? liveRewardDist / liveRiskDist : 0;
  const liveLotPreview =
    hasValidOpenLevels && liveRiskDist > 0 ? estimateLotSize(pair, numEntry, numSl, currentRiskAmount) : null;

  const createAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(targetPrice.replace(",", "."));
    if (!Number.isFinite(num) || num <= 0) {
      onNotify("err", "Saisis un prix cible valide (ex. 0.83950).");
      return;
    }
    const numHigh = targetPriceHigh.trim() ? Number(targetPriceHigh.replace(",", ".")) : null;
    const slVal = stopLoss.trim() ? Number(stopLoss.replace(",", ".")) : null;
    const tpVal = takeProfit.trim() ? Number(takeProfit.replace(",", ".")) : null;

    if (autoAction === "open_trade") {
      if (!mt5AccountId) {
        onNotify("err", "Sélectionne un compte MT5 DÉMO cible.");
        return;
      }
      if (liveRR < 2.5) {
        onNotify("err", `Ratio R:R insuffisant (${liveRR.toFixed(2)} < 2,5 obligatoire).`);
        return;
      }
    }
    if (autoAction === "modify_sltp" && !tradeId) {
      onNotify("err", "Sélectionne le trade ouvert à gérer automatiquement.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pair,
          timeframe,
          condition_type: conditionType,
          target_price: num,
          target_price_high: conditionType === "zone" && numHigh && Number.isFinite(numHigh) ? numHigh : null,
          alert_category: category,
          note,
          opportunity_id: oppId,
          trade_id: tradeId,
          auto_action: autoAction,
          auto_execute: autoAction !== "notify",
          wait_candle_close: autoAction === "open_trade" ? waitCandleClose : false,
          direction: autoAction === "open_trade" ? direction : null,
          stop_loss: autoAction !== "notify" && slVal && Number.isFinite(slVal) ? slVal : null,
          take_profit: autoAction !== "notify" && tpVal && Number.isFinite(tpVal) ? tpVal : null,
          mt5_account_id: autoAction === "open_trade" && mt5AccountId ? Number(mt5AccountId) : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Erreur de création");
      setAlerts((prev) => [json.alert, ...prev]);
      setTargetPrice("");
      setTargetPriceHigh("");
      setStopLoss("");
      setTakeProfit("");
      setNote("");
      setOppId(undefined);
      setTradeId(undefined);
      setAutoAction("notify");
      onNotify(
        "ok",
        autoAction === "open_trade"
          ? `Alerte armée (Ouverture auto MT5 DÉMO) créée sur ${pair}.`
          : autoAction === "modify_sltp"
          ? `Alerte armée (Déplacement SL/TP auto MT5 DÉMO) créée sur ${pair}.`
          : `Alerte H24 créée sur ${pair} (${formatCondition(json.alert)}).`
      );
    } catch (err) {
      onNotify("err", err instanceof Error ? err.message : "Erreur de création");
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (a: PriceAlertRow) => {
    const next = a.status === "active" ? "paused" : "active";
    try {
      const res = await fetch("/api/alerts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: a.id, status: next }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Mise à jour impossible");
      setAlerts((prev) => prev.map((x) => (x.id === a.id ? json.alert : x)));
      onNotify("ok", next === "active" ? `Alerte ${a.pair} réactivée.` : `Alerte ${a.pair} mise en pause.`);
    } catch (err) {
      onNotify("err", err instanceof Error ? err.message : "Erreur");
    }
  };

  const deleteAlert = async (id: number) => {
    try {
      const res = await fetch(`/api/alerts?id=${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Suppression impossible");
      setAlerts((prev) => prev.filter((x) => x.id !== id));
      onNotify("ok", "Alerte supprimée.");
    } catch (err) {
      onNotify("err", err instanceof Error ? err.message : "Erreur");
    }
  };

  const visibleAlerts = alerts.filter((a) => (filter === "all" ? true : a.status === filter));
  const activeCount = alerts.filter((a) => a.status === "active").length;
  const triggeredCount = alerts.filter((a) => a.status === "triggered").length;

  return (
    <div className="space-y-5">
      {/* Create Alert Card */}
      <form onSubmit={createAlert} className="ac-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
          <div>
            <h2 className="text-[14.5px] font-semibold text-[var(--foreground)]">
              Programmer une alerte de prix H24 (MT5 + Email)
            </h2>
            <p className="text-[12px] text-[var(--text-secondary)] mt-0.5">
              Choisissez au moment de la mise en place : notification seule, ouverture automatique (DÉMO) ou déplacement SL/TP automatique.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full bg-[var(--brand-soft)] text-[var(--brand-text)] text-[11.5px] font-medium">
            <Bell className="size-3" />
            {activeCount} active(s)
          </span>
        </div>

        {/* Action Mode Selector (User decides right at creation) */}
        <div className="space-y-1.5">
          <label className="block text-[12px] font-medium text-[var(--text-secondary)]">
            Action au déclenchement
          </label>
          <div className="inline-flex flex-wrap rounded-[11px] border border-[var(--border)] bg-[var(--surface-inset)] p-1 gap-1 text-[12px]">
            <button
              type="button"
              onClick={() => setAutoAction("notify")}
              className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-[8px] font-medium transition cursor-pointer ${
                autoAction === "notify"
                  ? "pill-active shadow-2xs"
                  : "text-[var(--text-secondary)] hover:text-[var(--foreground)]"
              }`}
            >
              <Bell className="size-3.5" />
              Notification seule (je décide)
            </button>
            <button
              type="button"
              onClick={() => setAutoAction("open_trade")}
              className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-[8px] font-medium transition cursor-pointer ${
                autoAction === "open_trade"
                  ? "pill-active shadow-2xs"
                  : "text-[var(--text-secondary)] hover:text-[var(--foreground)]"
              }`}
            >
              <Zap className="size-3.5" />
              Ouvrir position auto (MT5 DÉMO)
            </button>
            <button
              type="button"
              onClick={() => {
                setAutoAction("modify_sltp");
                setCategory("Gestion SL / TP");
              }}
              className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-[8px] font-medium transition cursor-pointer ${
                autoAction === "modify_sltp"
                  ? "pill-active shadow-2xs"
                  : "text-[var(--text-secondary)] hover:text-[var(--foreground)]"
              }`}
            >
              <SlidersHorizontal className="size-3.5" />
              Déplacer SL / TP auto (Trade ouvert)
            </button>
          </div>
        </div>

        {/* Quick prefill from Pipeline or Open Trades */}
        {(opportunities.length > 0 || openTrades.length > 0) && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11.5px]">
            <span className="text-[var(--text-muted)] mr-1">Pré-remplir depuis :</span>
            {opportunities
              .filter((o) => o.phase === "Surveillance" || o.phase === "Construction")
              .slice(0, 4)
              .map((o) => (
                <button
                  key={`opp-${o.id}`}
                  type="button"
                  onClick={() => {
                    setPair(o.pair);
                    setTimeframe(o.timeframe);
                    setDirection(o.direction);
                    setConditionType(o.direction === "Achat" ? "above" : "below");
                    setTargetPrice(String(o.entry_price));
                    setStopLoss(String(o.stop_loss));
                    setTakeProfit(String(o.take_profit));
                    setCategory("Entrée / Cassure");
                    setNote(o.trigger_condition || `Surveillance ${o.direction} sur ${o.pair}`);
                    setOppId(o.id);
                    setTradeId(undefined);
                  }}
                  className="btn-surface h-7 px-2.5 text-[11.5px] cursor-pointer"
                >
                  Pipeline · {o.pair} ({o.timeframe})
                </button>
              ))}
            {openTrades.slice(0, 3).map((t) => (
              <button
                key={`trade-${t.id}`}
                type="button"
                onClick={() => {
                  setPair(t.pair);
                  setTimeframe(t.timeframe);
                  setConditionType(t.direction === "Achat" ? "above" : "below");
                  setTargetPrice(String(t.entry_price ?? ""));
                  setStopLoss(String(t.entry_price ?? ""));
                  setTakeProfit(String(t.take_profit ?? ""));
                  setCategory("Break-Even");
                  setNote(`Passage BE automatique sur ${t.pair} (${t.direction})`);
                  setTradeId(t.id);
                  setOppId(undefined);
                }}
                className="btn-surface h-7 px-2.5 text-[11.5px] cursor-pointer"
              >
                En cours · {t.pair} (BE)
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div>
            <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">Paire Forex</label>
            <select
              value={pair}
              onChange={(e) => setPair(e.target.value)}
              className="w-full h-10 rounded-[10px] border border-[var(--border-control)] px-3 text-[13px] text-[var(--foreground)]"
            >
              {FOREX_28_PAIRS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">Unité de temps</label>
            <select
              value={timeframe}
              onChange={(e) => setTimeframe(e.target.value)}
              className="w-full h-10 rounded-[10px] border border-[var(--border-control)] px-3 text-[13px] text-[var(--foreground)]"
            >
              {TIMEFRAMES.map((tf) => (
                <option key={tf} value={tf}>
                  {tf}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">Condition de déclenchement</label>
            <select
              value={conditionType}
              onChange={(e) => setConditionType(e.target.value as PriceAlertRow["condition_type"])}
              className="w-full h-10 rounded-[10px] border border-[var(--border-control)] px-3 text-[13px] text-[var(--foreground)]"
            >
              {CONDITION_OPTIONS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">Catégorie</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full h-10 rounded-[10px] border border-[var(--border-control)] px-3 text-[13px] text-[var(--foreground)]"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div>
            <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
              {conditionType === "zone" ? "Prix bas de zone" : "Prix déclencheur"}
            </label>
            <input
              type="text"
              inputMode="decimal"
              required
              value={targetPrice}
              onChange={(e) => setTargetPrice(e.target.value)}
              placeholder="ex. 0.83950"
              className="w-full h-10 rounded-[10px] border border-[var(--border-control)] px-3 font-mono text-[13px] text-[var(--foreground)]"
            />
          </div>

          {conditionType === "zone" && (
            <div>
              <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">Prix haut de zone</label>
              <input
                type="text"
                inputMode="decimal"
                value={targetPriceHigh}
                onChange={(e) => setTargetPriceHigh(e.target.value)}
                placeholder="ex. 0.84100"
                className="w-full h-10 rounded-[10px] border border-[var(--border-control)] px-3 font-mono text-[13px] text-[var(--foreground)]"
              />
            </div>
          )}

          <div className={conditionType === "zone" ? "lg:col-span-2" : "lg:col-span-3"}>
            <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
              Condition / Rappel envoyé dans votre notification
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="ex. Si EUR/GBP ≥ 0,83950, valider la clôture H1 pour achat"
              className="w-full h-10 rounded-[10px] border border-[var(--border-control)] px-3 text-[13px] text-[var(--foreground)]"
            />
          </div>
        </div>

        {/* Armed Open Trade MT5 DEMO Panel */}
        {autoAction === "open_trade" && (
          <div className="rounded-[12px] border border-[var(--success-border)] bg-[var(--success-bg)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[var(--brand-text)]">
                <ShieldCheck className="size-4" />
                Ouverture automatique armée — Compte MT5 DÉMO uniquement (R:R ≥ 2,5 · 8h–21h Paris)
              </div>
              {liveLotPreview && (
                <span className="font-mono text-[12px] font-semibold text-[var(--brand-text)]">
                  R:R {liveRR.toFixed(2)} · Lot auto {liveLotPreview.lotSize} ({liveLotPreview.slPips} pips)
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">Compte MT5 DÉMO</label>
                <select
                  value={mt5AccountId}
                  onChange={(e) => setMt5AccountId(e.target.value)}
                  className="w-full h-10 rounded-[10px] border border-[var(--border-control)] px-3 text-[12.5px] text-[var(--foreground)]"
                >
                  {demoAccounts.length === 0 ? (
                    <option value="">Aucun compte DÉMO connecté</option>
                  ) : (
                    demoAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.label} ({acc.login} · DÉMO)
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">Sens de l&apos;ordre</label>
                <select
                  value={direction}
                  onChange={(e) => setDirection(e.target.value as "Achat" | "Vente")}
                  className="w-full h-10 rounded-[10px] border border-[var(--border-control)] px-3 text-[13px] text-[var(--foreground)]"
                >
                  <option value="Achat">Achat (Buy)</option>
                  <option value="Vente">Vente (Sell)</option>
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">Stop Loss (SL)</label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={stopLoss}
                  onChange={(e) => setStopLoss(e.target.value)}
                  placeholder="ex. 0.83350"
                  className="w-full h-10 rounded-[10px] border border-[var(--border-control)] px-3 font-mono text-[13px] text-[var(--foreground)]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">Take Profit (TP)</label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={takeProfit}
                  onChange={(e) => setTakeProfit(e.target.value)}
                  placeholder="ex. 0.85900"
                  className="w-full h-10 rounded-[10px] border border-[var(--border-control)] px-3 font-mono text-[13px] text-[var(--foreground)]"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-[12px] text-[var(--foreground)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={waitCandleClose}
                onChange={(e) => setWaitCandleClose(e.target.checked)}
                className="rounded accent-[var(--brand-primary)]"
              />
              Attendre la clôture de la bougie {timeframe} + filtre anti-doji (recommandé Double Structure)
            </label>
          </div>
        )}

        {/* Armed Modify SL/TP Panel (Trade Management) */}
        {autoAction === "modify_sltp" && (
          <div className="rounded-[12px] border border-[var(--border-control)] bg-[var(--surface-inset)] p-4 space-y-3">
            <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[var(--foreground)]">
              <SlidersHorizontal className="size-4 text-[var(--brand-primary)]" />
              Trade Management auto — Déplacer SL et/ou TP sur MT5 DÉMO dès que le prix touche l&apos;alerte
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                  Trade ouvert (lié MT5)
                </label>
                <select
                  value={tradeId ?? ""}
                  onChange={(e) => {
                    const id = Number(e.target.value);
                    setTradeId(id || undefined);
                    const found = mt5OpenTrades.find((t) => t.id === id);
                    if (found) {
                      setPair(found.pair);
                      setTimeframe(found.timeframe);
                      if (found.entry_price) setStopLoss(String(found.entry_price));
                      if (found.take_profit) setTakeProfit(String(found.take_profit));
                    }
                  }}
                  className="w-full h-10 rounded-[10px] border border-[var(--border-control)] px-3 text-[12.5px] text-[var(--foreground)]"
                >
                  <option value="">
                    {mt5OpenTrades.length === 0 ? "Aucun trade ouvert lié à MT5" : "Choisir un trade ouvert…"}
                  </option>
                  {mt5OpenTrades.map((t) => (
                    <option key={t.id} value={t.id}>
                      #{t.id} · {t.pair} {t.direction} (Entrée {t.entry_price ?? "?"})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                  Nouveau SL (ex. Break-Even)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={stopLoss}
                  onChange={(e) => setStopLoss(e.target.value)}
                  placeholder="Laisser vide pour ne pas changer"
                  className="w-full h-10 rounded-[10px] border border-[var(--border-control)] px-3 font-mono text-[13px] text-[var(--foreground)]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                  Nouveau TP (optionnel)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={takeProfit}
                  onChange={(e) => setTakeProfit(e.target.value)}
                  placeholder="Laisser vide pour ne pas changer"
                  className="w-full h-10 rounded-[10px] border border-[var(--border-control)] px-3 font-mono text-[13px] text-[var(--foreground)]"
                />
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center justify-end">
          <button
            type="submit"
            disabled={saving}
            className="btn-jade inline-flex items-center gap-1.5 h-9 px-4 text-[12.5px] font-medium cursor-pointer disabled:opacity-50"
          >
            <Plus className="size-4" />
            {saving
              ? "Enregistrement…"
              : autoAction === "open_trade"
              ? "Armer l'alerte + Ouverture MT5 DÉMO"
              : autoAction === "modify_sltp"
              ? "Armer l'alerte + Déplacement SL/TP"
              : "Activer cette alerte H24"}
          </button>
        </div>
      </form>

      {/* Alerts List */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-[11px] border border-[var(--border)] bg-[var(--surface)] p-1 text-[12px]">
            {(
              [
                { id: "all", label: `Toutes (${alerts.length})` },
                { id: "active", label: `Actives (${activeCount})` },
                { id: "triggered", label: `Déclenchées (${triggeredCount})` },
                { id: "paused", label: "En pause" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`h-7 px-3 rounded-[8px] font-medium transition cursor-pointer ${
                  filter === f.id
                    ? "pill-active shadow-2xs"
                    : "text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void loadAlerts()}
            className="btn-surface inline-flex items-center gap-1.5 h-8 px-3 text-[12px] font-medium cursor-pointer"
          >
            <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
            Actualiser
          </button>
        </div>

        {loading && alerts.length === 0 ? (
          <div className="ac-card p-8 text-center text-[13px] text-[var(--text-muted)]">
            Chargement de vos alertes…
          </div>
        ) : visibleAlerts.length === 0 ? (
          <div className="ac-card p-8 text-center text-[13px] text-[var(--text-muted)]">
            Aucune alerte dans cette vue. Programmez votre première alerte ci-dessus (notification seule ou action MT5 DÉMO).
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {visibleAlerts.map((a) => {
              const effAction = a.auto_action || (a.auto_execute ? "open_trade" : "notify");
              return (
                <article key={a.id} className="ac-card p-4 flex flex-col justify-between gap-3">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[14px] font-bold text-[var(--foreground)]">{a.pair}</span>
                        <span className="px-2 py-0.5 rounded-[6px] bg-[var(--surface-inset)] border border-[var(--border-subtle)] font-mono text-[11px] text-[var(--text-secondary)]">
                          {a.timeframe}
                        </span>
                        {effAction === "open_trade" && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-[var(--brand-soft)] text-[var(--brand-text)]">
                            <Zap className="size-3" />
                            Auto {a.direction} · DÉMO
                          </span>
                        )}
                        {effAction === "modify_sltp" && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-[var(--brand-soft)] text-[var(--brand-text)]">
                            <SlidersHorizontal className="size-3" />
                            Auto SL/TP · DÉMO
                          </span>
                        )}
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                          a.status === "active"
                            ? "bg-[var(--success-bg)] text-[var(--success)] border-[var(--success-border)]"
                            : a.status === "triggered"
                            ? "bg-[var(--warning-bg)] text-[var(--warning)] border-[var(--warning-border)]"
                            : "bg-[var(--surface-inset)] text-[var(--text-muted)] border-[var(--border)]"
                        }`}
                      >
                        {a.status === "triggered" && <CheckCircle2 className="size-3" />}
                        {a.status === "active" ? "Active H24" : a.status === "triggered" ? "Déclenchée" : "En pause"}
                      </span>
                    </div>

                    <p className="font-mono text-[13px] font-semibold text-[var(--foreground)]">{formatCondition(a)}</p>

                    {effAction !== "notify" && (a.stop_loss || a.take_profit) && (
                      <p className="font-mono text-[11.5px] text-[var(--brand-text)]">
                        {effAction === "open_trade" ? "Ordre armé :" : "Cible SL/TP :"}{" "}
                        {a.stop_loss ? `SL ${a.stop_loss}` : ""}{" "}
                        {a.take_profit ? `· TP ${a.take_profit}` : ""}
                        {effAction === "open_trade" && a.wait_candle_close ? " · Clôture bougie" : ""}
                      </p>
                    )}

                    {a.note && (
                      <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">{a.note}</p>
                    )}

                    {a.status === "triggered" && a.triggered_at && (
                      <p className="text-[11.5px] font-mono text-[var(--warning)]">
                        Touchée à {a.triggered_price ?? a.target_price} le{" "}
                        {new Date(a.triggered_at).toLocaleString("fr-FR", {
                          timeZone: "Europe/Paris",
                          day: "2-digit",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    )}
                  </div>

                  <div className="pt-2.5 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenChart(a.pair, a.timeframe)}
                      className="btn-surface inline-flex items-center gap-1.5 h-7 px-2.5 text-[11.5px] font-medium cursor-pointer"
                    >
                      <LineChart className="size-3.5 text-[var(--brand-primary)]" />
                      Voir graphique
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void toggleStatus(a)}
                        className="btn-surface inline-flex items-center gap-1 h-7 px-2.5 text-[11.5px] font-medium cursor-pointer"
                      >
                        {a.status === "active" ? <Pause className="size-3" /> : <Play className="size-3" />}
                        {a.status === "active" ? "Pause" : "Réactiver"}
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteAlert(a.id)}
                        title="Supprimer l'alerte"
                        className="btn-surface inline-flex items-center justify-center size-7 text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
