export interface AccountSettings {
  id: number;
  account_name: string;
  initial_capital: number;
  currency: string;
  base_risk_pct: number;
  daily_limit_pct: number;
  weekly_limit_pct: number;
  monthly_limit_pct: number;
  weekly_quota: number;
  paused_until_sunday: boolean;
  scan_interval_hours: number;
  alert_email: string;
  email_alerts_enabled: boolean;
  sunday_briefing_enabled: boolean;
  last_scan_at: string | null;
}

export interface TradeRow {
  id: number;
  opportunity_id: number | null;
  title: string;
  pair: string;
  timeframe: string;
  direction: "Achat" | "Vente";
  structure_1: string;
  structure_2: string;
  foundation: string;
  entry_type: "Cassure directe" | "Pullback";
  swap_status: "Positif" | "Neutre" | "Négatif";
  plan_respected: "Conforme" | "Hors plan";
  risk_pct: number;
  risk_amount: number;
  lot_size: number | null;
  entry_price: number | null;
  stop_loss: number | null;
  take_profit: number | null;
  is_breakeven: boolean;
  status: "Observation" | "En cours" | "Take profit" | "Gains" | "Stop loss";
  result_r: number | null;
  result_pct: number | null;
  day_of_week: string;
  month_name: string;
  entry_hour: string;
  checklist_json: boolean[];
  notes_entry: string;
  notes_management: string;
  notes_exit: string;
  bg_trend?: string;
  img_entry?: string | null;
  img_management?: string | null;
  img_exit?: string | null;
  mt5_ticket?: number | null;
  opened_at: string;
  closed_at: string | null;
}

export interface RiskSummary {
  initialCapital: number;
  currentBalance: number;
  totalPnlEur: number;
  totalPnlPct: number;
  totalR: number;
  winRate: number;
  closedCount: number;
  winCount: number;
  lossCount: number;
  openCount: number;
  openNonBeCount: number;
  openRiskPct: number;
  currentTierIndex: number;
  currentRiskPct: number;
  currentRiskAmount: number;
  lossStreak: number;
  winStreak: number;
  ddTiers: { label: string; pct: number; amount: number; active: boolean }[];
  pmTiers: { peakPct: number; floorPct: number; floorEur: number; reached: boolean }[];
  monthlyCurrentPct: number;
  monthlyPeakPct: number;
  monthlyFloorPct: number | null;
  monthlyLocked: boolean;
  weeklyTakenCount: number;
  weeklyQuota: number;
  pausedUntilSunday: boolean;
  canTakeNewTrade: boolean;
  blockReason: string | null;
  killSwitchAmount: number;
  dailyLimitAmount: number;
  weeklyLimitAmount: number;
  monthlyLimitAmount: number;
  dailyPnlPct: number;
  weeklyPnlPct: number;
}

export function getStartOfIsoWeek(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

const parisDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit",
});

function parisDateKey(date: Date): string {
  const parts = Object.fromEntries(parisDateFormatter.formatToParts(date).map((part) => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function parisWeekStartKey(date: Date): string {
  const [year, month, day] = parisDateKey(date).split("-").map(Number);
  const localDate = new Date(Date.UTC(year, month - 1, day));
  const mondayOffset = (localDate.getUTCDay() + 6) % 7;
  localDate.setUTCDate(localDate.getUTCDate() - mondayOffset);
  return localDate.toISOString().slice(0, 10);
}

export function computeRiskSummary(settings: AccountSettings, trades: TradeRow[]): RiskSummary {
  const initialCapital = Number(settings.initial_capital) || 25000;
  const baseRisk = Number(settings.base_risk_pct) || 1.0;

  const tierMultipliers = [1.0, 0.7, 0.5, 0.4];
  const tierLabels = [
    "Normal (0–2 pertes)",
    "Palier 1 (3 pertes d'affilée)",
    "Palier 2 (6 pertes d'affilée)",
    "Palier 3 (9+ pertes · plancher)",
  ];

  // Closed trades sorted chronologically for DD & PM calculation
  const closedTrades = trades
    .filter((t) => t.status === "Take profit" || t.status === "Gains" || t.status === "Stop loss")
    .sort((a, b) => new Date(a.closed_at ?? a.opened_at).getTime() - new Date(b.closed_at ?? b.opened_at).getTime());

  let tierIdx = 0;
  let lossStreak = 0;
  let winStreak = 0;
  let totalR = 0;
  let totalPct = 0;
  let winCount = 0;
  let lossCount = 0;

  for (const t of closedTrades) {
    const r = Number(t.result_r ?? 0);
    const pct = Number(t.result_pct ?? r * (t.risk_pct || baseRisk));
    totalR += r;
    totalPct += pct;

    if (r < 0) {
      lossCount += 1;
      lossStreak += 1;
      winStreak = 0;
      if (lossStreak > 0 && lossStreak % 3 === 0 && tierIdx < 3) {
        tierIdx += 1;
      }
    } else if (r > 0) {
      winCount += 1;
      winStreak += 1;
      lossStreak = 0;
      if (winStreak > 0 && winStreak % 2 === 0 && tierIdx > 0) {
        tierIdx -= 1;
      }
    }
  }

  const currentRiskPct = Number((baseRisk * tierMultipliers[tierIdx]).toFixed(2));
  const currentRiskAmount = Number(((initialCapital * currentRiskPct) / 100).toFixed(2));
  const currentBalance = Number((initialCapital * (1 + totalPct / 100)).toFixed(2));
  const totalPnlEur = Number((currentBalance - initialCapital).toFixed(2));

  const now = new Date();
  const todayKey = parisDateKey(now);
  const weekStartKey = parisWeekStartKey(now);
  const realizedPct = (trade: TradeRow) => Number(trade.result_pct ?? Number(trade.result_r ?? 0) * (trade.risk_pct || baseRisk));
  const tradesToday = closedTrades.filter((trade) => parisDateKey(new Date(trade.closed_at ?? trade.opened_at)) === todayKey);
  const tradesThisWeek = closedTrades.filter((trade) => parisDateKey(new Date(trade.closed_at ?? trade.opened_at)) >= weekStartKey);
  const dailyPnlPct = Number(tradesToday.reduce((sum, trade) => sum + realizedPct(trade), 0).toFixed(2));
  const weeklyPnlPct = Number(tradesThisWeek.reduce((sum, trade) => sum + realizedPct(trade), 0).toFixed(2));

  // Monthly Profit Management
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  const monthTrades = closedTrades.filter((t) => {
    const d = new Date(t.closed_at ?? t.opened_at);
    return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
  });

  let monthlyRunning = 0;
  let monthlyPeakPct = 0;
  for (const t of monthTrades) {
    monthlyRunning += Number(t.result_pct ?? 0);
    if (monthlyRunning > monthlyPeakPct) {
      monthlyPeakPct = monthlyRunning;
    }
  }
  const monthlyCurrentPct = Number(monthlyRunning.toFixed(2));
  monthlyPeakPct = Number(monthlyPeakPct.toFixed(2));

  const pmScale = baseRisk;
  const pmDefs = [
    { peakPct: 4 * pmScale, floorPct: 1 * pmScale },
    { peakPct: 7 * pmScale, floorPct: 4 * pmScale },
    { peakPct: 10 * pmScale, floorPct: 7 * pmScale },
  ];

  let monthlyFloorPct: number | null = null;
  for (const p of pmDefs) {
    if (monthlyPeakPct >= p.peakPct) {
      monthlyFloorPct = p.floorPct;
    }
  }
  const monthlyLocked = monthlyFloorPct !== null && monthlyCurrentPct <= monthlyFloorPct;

  // Open exposure
  const openTrades = trades.filter((t) => t.status === "En cours");
  const openNonBe = openTrades.filter((t) => !t.is_breakeven);
  const openRiskPct = Number(openNonBe.reduce((acc, t) => acc + Number(t.risk_pct || currentRiskPct), 0).toFixed(2));

  // Weekly quota (Mon -> Sun)
  const weeklyTakenCount = trades.filter((t) => {
    if (t.status === "Observation") return false;
    return parisDateKey(new Date(t.opened_at)) >= weekStartKey;
  }).length;

  const weeklyQuota = Number(settings.weekly_quota) || 2;
  const pausedUntilSunday = Boolean(settings.paused_until_sunday);

  let blockReason: string | null = null;
  if (currentBalance <= initialCapital * 0.5) {
    blockReason = "Coupe-circuit −50 % atteint : arrêt obligatoire.";
  } else if (pausedUntilSunday) {
    blockReason = "Pause manuelle activée jusqu'au prochain dimanche.";
  } else if (dailyPnlPct <= -Number(settings.daily_limit_pct)) {
    blockReason = `Limite de perte quotidienne (−${settings.daily_limit_pct} %) atteinte.`;
  } else if (weeklyPnlPct <= -Number(settings.weekly_limit_pct)) {
    blockReason = `Limite de perte hebdomadaire (−${settings.weekly_limit_pct} %) atteinte.`;
  } else if (monthlyLocked) {
    blockReason = `Profit Management activé : plancher mensuel +${monthlyFloorPct} % atteint.`;
  } else if (monthlyCurrentPct <= -settings.monthly_limit_pct) {
    blockReason = `Plafond de perte mensuel (−${settings.monthly_limit_pct} %) atteint.`;
  } else if (openRiskPct + currentRiskPct > Number(settings.daily_limit_pct) + 1e-6) {
    blockReason = `Exposition ouverte maximale atteinte (${openRiskPct} % non-BE + ${currentRiskPct} % > ${settings.daily_limit_pct} % / jour) — passe une position en Break-Even pour libérer du risque.`;
  } else if (weeklyTakenCount >= weeklyQuota) {
    blockReason = `Quota hebdomadaire atteint (${weeklyTakenCount}/${weeklyQuota}) — Focus Trade Management.`;
  }

  return {
    initialCapital,
    currentBalance,
    totalPnlEur,
    totalPnlPct: Number(totalPct.toFixed(2)),
    totalR: Number(totalR.toFixed(2)),
    winRate: closedTrades.length > 0 ? Number(((winCount / closedTrades.length) * 100).toFixed(1)) : 0,
    closedCount: closedTrades.length,
    winCount,
    lossCount,
    openCount: openTrades.length,
    openNonBeCount: openNonBe.length,
    openRiskPct,
    currentTierIndex: tierIdx,
    currentRiskPct,
    currentRiskAmount,
    lossStreak,
    winStreak,
    ddTiers: tierMultipliers.map((m, idx) => {
      const pct = Number((baseRisk * m).toFixed(2));
      return {
        label: tierLabels[idx],
        pct,
        amount: Number(((initialCapital * pct) / 100).toFixed(2)),
        active: idx === tierIdx,
      };
    }),
    pmTiers: pmDefs.map((p) => ({
      peakPct: Number(p.peakPct.toFixed(1)),
      floorPct: Number(p.floorPct.toFixed(1)),
      floorEur: Number(((initialCapital * p.floorPct) / 100).toFixed(2)),
      reached: monthlyPeakPct >= p.peakPct,
    })),
    monthlyCurrentPct,
    monthlyPeakPct,
    monthlyFloorPct,
    monthlyLocked,
    weeklyTakenCount,
    weeklyQuota,
    pausedUntilSunday,
    canTakeNewTrade: blockReason === null,
    blockReason,
    killSwitchAmount: Number((initialCapital * 0.5).toFixed(2)),
    dailyLimitAmount: Number(((initialCapital * settings.daily_limit_pct) / 100).toFixed(2)),
    weeklyLimitAmount: Number(((initialCapital * settings.weekly_limit_pct) / 100).toFixed(2)),
    monthlyLimitAmount: Number(((initialCapital * settings.monthly_limit_pct) / 100).toFixed(2)),
    dailyPnlPct,
    weeklyPnlPct,
  };
}

export function estimateLotSize(
  pair: string,
  entryPrice: number,
  stopLoss: number,
  riskAmountEur: number
): { slPips: number; lotSize: number } {
  const isJpy = pair.toUpperCase().includes("JPY");
  const pipSize = isJpy ? 0.01 : 0.0001;
  const slPips = Math.max(1, Math.round((Math.abs(entryPrice - stopLoss) / pipSize) * 10) / 10);

  // Approximate EUR pip value per 1.00 standard lot (100,000 units)
  const quote = pair.toUpperCase().split("/")[1] || "USD";
  const pipValuePerLotEur: Record<string, number> = {
    USD: 9.2,
    EUR: 10.0,
    GBP: 11.7,
    CHF: 10.6,
    CAD: 6.4,
    AUD: 5.9,
    NZD: 5.3,
    JPY: 6.1,
  };
  const pv = pipValuePerLotEur[quote] ?? 9.0;
  const rawLot = riskAmountEur / (slPips * pv);
  const lotSize = Math.max(0.01, Math.floor(rawLot * 100) / 100);
  return { slPips, lotSize };
}
