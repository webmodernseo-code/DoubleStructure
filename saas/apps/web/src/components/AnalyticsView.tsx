"use client";

import { useMemo } from "react";
import { Lightbulb, TrendingDown, TrendingUp } from "lucide-react";
import type { RiskSummary, TradeRow } from "@/lib/risk";

interface StatBucket {
  label: string;
  count: number;
  wins: number;
  losses: number;
  sumR: number;
  sumPct: number;
  winRate: number;
}

export function AnalyticsView({ trades, risk }: { trades: TradeRow[]; risk: RiskSummary }) {
  const closed = useMemo(
    () =>
      trades
        .filter((t) => t.status === "Take profit" || t.status === "Gains" || t.status === "Stop loss")
        .sort((a, b) => new Date(a.closed_at ?? a.opened_at).getTime() - new Date(b.closed_at ?? b.opened_at).getTime()),
    [trades]
  );

  // Equity curve points (cumulative R)
  const equityPoints = useMemo(() => {
    const pts: { idx: number; label: string; cumR: number; deltaR: number }[] = [
      { idx: 0, label: "Départ", cumR: 0, deltaR: 0 },
    ];
    let acc = 0;
    closed.forEach((t, i) => {
      const r = Number(t.result_r ?? 0);
      acc = Number((acc + r).toFixed(2));
      pts.push({ idx: i + 1, label: `${t.pair} (${t.timeframe})`, cumR: acc, deltaR: r });
    });
    return pts;
  }, [closed]);

  const groups = useMemo(() => {
    const build = (keyFn: (t: TradeRow) => string): StatBucket[] => {
      const map = new Map<string, StatBucket>();
      for (const t of closed) {
        const label = keyFn(t) || "Non renseigné";
        const cur = map.get(label) || { label, count: 0, wins: 0, losses: 0, sumR: 0, sumPct: 0, winRate: 0 };
        const r = Number(t.result_r ?? 0);
        const pct = Number(t.result_pct ?? 0);
        cur.count += 1;
        if (r > 0) cur.wins += 1;
        if (r < 0) cur.losses += 1;
        cur.sumR = Number((cur.sumR + r).toFixed(2));
        cur.sumPct = Number((cur.sumPct + pct).toFixed(2));
        cur.winRate = Math.round((cur.wins / cur.count) * 100);
        map.set(label, cur);
      }
      return Array.from(map.values()).sort((a, b) => b.sumR - a.sumR);
    };

    return {
      pairs: build((t) => t.pair),
      timeframes: build((t) => t.timeframe),
      s1: build((t) => t.structure_1),
      s2: build((t) => t.structure_2),
      foundation: build((t) => t.foundation),
      entryType: build((t) => t.entry_type),
      plan: build((t) => t.plan_respected),
      days: build((t) => t.day_of_week),
      hours: build((t) => t.entry_hour),
      months: build((t) => t.month_name),
    };
  }, [closed]);

  // Automatic strategy coaching insights
  const insights = useMemo(() => {
    if (closed.length === 0) return [];
    const list: { tone: "good" | "warn"; title: string; detail: string }[] = [];

    const bestPair = groups.pairs[0];
    if (bestPair && bestPair.sumR > 0) {
      list.push({
        tone: "good",
        title: `Meilleure paire : ${bestPair.label}`,
        detail: `+${bestPair.sumR} R sur ${bestPair.count} trade(s) (${bestPair.winRate} % de réussite).`,
      });
    }

    const worstPair = groups.pairs[groups.pairs.length - 1];
    if (worstPair && worstPair.sumR < 0 && worstPair.label !== bestPair?.label) {
      list.push({
        tone: "warn",
        title: `Paire à surveiller : ${worstPair.label}`,
        detail: `${worstPair.sumR} R sur ${worstPair.count} trade(s) — vérifie les spreads et la qualité des zones.`,
      });
    }

    const bestTf = groups.timeframes[0];
    if (bestTf) {
      list.push({
        tone: bestTf.sumR >= 0 ? "good" : "warn",
        title: `Unité de temps leader : ${bestTf.label}`,
        detail: `${bestTf.sumR >= 0 ? "+" : ""}${bestTf.sumR} R (${bestTf.winRate} % de réussite sur ${bestTf.count} trade(s)).`,
      });
    }

    const horsPlan = groups.plan.find((p) => p.label === "Hors plan");
    if (horsPlan && horsPlan.count > 0) {
      list.push({
        tone: "warn",
        title: `Coût des trades hors plan : ${horsPlan.sumR >= 0 ? "+" : ""}${horsPlan.sumR} R`,
        detail: `${horsPlan.count} trade(s) hors plan détecté(s). Respecter strictement la checklist 12 points protège ton espérance.`,
      });
    }

    return list;
  }, [closed.length, groups]);

  // SVG Equity Curve dimensions
  const svgW = 680;
  const svgH = 190;
  const padX = 36;
  const padY = 20;
  const values = equityPoints.map((p) => p.cumR);
  const minR = Math.min(0, ...values);
  const maxR = Math.max(2, ...values);
  const spanR = Math.max(1, maxR - minR);

  const coords = equityPoints.map((p, i) => {
    const x = padX + (equityPoints.length > 1 ? (i / (equityPoints.length - 1)) * (svgW - padX * 2) : (svgW - padX * 2) / 2);
    const y = padY + ((maxR - p.cumR) / spanR) * (svgH - padY * 2);
    return { ...p, x, y };
  });

  const zeroY = padY + ((maxR - 0) / spanR) * (svgH - padY * 2);
  const polyline = coords.map((c) => `${c.x},${c.y}`).join(" ");
  const areaPath =
    coords.length > 1
      ? `M ${coords[0].x},${zeroY} L ${coords.map((c) => `${c.x},${c.y}`).join(" L ")} L ${coords[coords.length - 1].x},${zeroY} Z`
      : "";

  const cards = [
    { title: "Actifs (Paires)", rows: groups.pairs },
    { title: "Unités de temps", rows: groups.timeframes },
    { title: "Structure 2", rows: groups.s2 },
    { title: "Fondation (Détachée vs 2 en 1)", rows: groups.foundation },
    { title: "Type d'entrée (Cassure vs Pullback)", rows: groups.entryType },
    { title: "Respect du plan", rows: groups.plan },
    { title: "Jours de la semaine", rows: groups.days },
    { title: "Heures d'entrée", rows: groups.hours },
    { title: "Mois", rows: groups.months },
  ];

  return (
    <div className="space-y-5">
      {/* Top KPI Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="ac-card p-4">
          <p className="text-[12px] text-[var(--text-muted)]">Trades clôturés</p>
          <p className="text-[22px] font-semibold font-mono text-[var(--foreground)] mt-1">{risk.closedCount}</p>
        </div>
        <div className="ac-card p-4">
          <p className="text-[12px] text-[var(--text-muted)]">Taux de réussite</p>
          <p className="text-[22px] font-semibold font-mono text-[var(--foreground)] mt-1">{risk.winRate} %</p>
        </div>
        <div className="ac-card p-4">
          <p className="text-[12px] text-[var(--text-muted)]">Gains / Pertes</p>
          <p className="text-[22px] font-semibold font-mono text-[var(--foreground)] mt-1">{risk.winCount} / {risk.lossCount}</p>
        </div>
        <div className="ac-card p-4">
          <p className="text-[12px] text-[var(--text-muted)]">Cumul net en R</p>
          <p className={`text-[22px] font-semibold font-mono mt-1 ${risk.totalR >= 0 ? "text-[var(--success)]" : "text-[var(--danger)]"}`}>
            {risk.totalR >= 0 ? "+" : ""}{risk.totalR} R
          </p>
        </div>
        <div className="ac-card p-4 col-span-2 sm:col-span-1">
          <p className="text-[12px] text-[var(--text-muted)]">Espérance / trade</p>
          <p className={`text-[22px] font-semibold font-mono mt-1 ${risk.closedCount > 0 && risk.totalR >= 0 ? "text-[var(--success)]" : "text-[var(--foreground)]"}`}>
            {risk.closedCount > 0 ? `${(risk.totalR / risk.closedCount).toFixed(2)} R` : "—"}
          </p>
        </div>
      </div>

      {/* Equity Curve + Automatic Coaching Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="ac-card p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-[14px] font-semibold text-[var(--foreground)]">Courbe de performance (Cumul en R)</h3>
              <p className="text-[12px] text-[var(--text-muted)]">Se construit automatiquement à chaque trade clôturé</p>
            </div>
            <span className="text-[12px] font-mono text-[var(--text-secondary)]">
              {risk.totalPnlPct >= 0 ? "+" : ""}{risk.totalPnlPct} % capital
            </span>
          </div>

          {closed.length === 0 ? (
            <div className="h-[190px] rounded-[10px] border border-dashed border-[var(--border)] bg-[var(--sidebar)] flex items-center justify-center text-[12.5px] text-[var(--text-muted)] px-4 text-center">
              Clôture ton premier trade dans le Journal pour voir ta courbe de capital et tes axes d&apos;amélioration apparaître ici.
            </div>
          ) : (
            <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto overflow-visible">
              <defs>
                <linearGradient id="jadeArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#007F5F" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#007F5F" stopOpacity="0.01" />
                </linearGradient>
              </defs>
              {/* Zero baseline */}
              <line x1={padX} y1={zeroY} x2={svgW - padX} y2={zeroY} stroke="#E5E5E5" strokeDasharray="4 4" strokeWidth="1" />
              <text x={8} y={zeroY + 4} fill="#737373" fontSize="10" fontFamily="monospace">0R</text>
              <text x={4} y={padY + 4} fill="#737373" fontSize="10" fontFamily="monospace">+{maxR.toFixed(1)}R</text>
              {minR < 0 && (
                <text x={4} y={svgH - padY + 4} fill="#737373" fontSize="10" fontFamily="monospace">{minR.toFixed(1)}R</text>
              )}

              {areaPath && <path d={areaPath} fill="url(#jadeArea)" />}
              <polyline fill="none" stroke="#007F5F" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" points={polyline} />
              {coords.map((c) => (
                <circle
                  key={c.idx}
                  cx={c.x}
                  cy={c.y}
                  r={c.idx === 0 ? 3 : 4}
                  fill={c.deltaR < 0 ? "#DC4545" : "#007F5F"}
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                >
                  <title>{`${c.label} : ${c.cumR >= 0 ? "+" : ""}${c.cumR} R`}</title>
                </circle>
              ))}
            </svg>
          )}
        </div>

        {/* Strategy Improvement Insights */}
        <div className="ac-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Lightbulb className="size-4 text-[var(--brand-primary)]" />
            <h3 className="text-[14px] font-semibold text-[var(--foreground)]">Peaufiner ma stratégie</h3>
          </div>
          {insights.length === 0 ? (
            <p className="text-[12.5px] text-[var(--text-muted)] leading-relaxed">
              Dès tes premiers trades clôturés, cette section identifiera automatiquement tes paires les plus rentables, tes meilleures unités de temps et le coût éventuel des écarts au plan.
            </p>
          ) : (
            <div className="space-y-2.5">
              {insights.map((ins) => (
                <div
                  key={ins.title}
                  className={`rounded-[10px] border p-3 text-[12.5px] ${
                    ins.tone === "good"
                      ? "bg-[var(--brand-soft)] border-[var(--success-border)] text-[var(--brand-text)]"
                      : "bg-[var(--warning-bg)] border-[var(--warning-border)] text-[var(--warning)]"
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-semibold">
                    {ins.tone === "good" ? <TrendingUp className="size-3.5" /> : <TrendingDown className="size-3.5" />}
                    <span>{ins.title}</span>
                  </div>
                  <p className="mt-1 opacity-90 text-[12px] leading-snug">{ins.detail}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Visual Breakdown Cards with Horizontal Performance Bars */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((group) => {
          const maxAbsR = Math.max(1, ...group.rows.map((r) => Math.abs(r.sumR)));
          return (
            <div key={group.title} className="ac-card p-4 space-y-3">
              <h3 className="text-[13.5px] font-semibold text-[var(--foreground)]">{group.title}</h3>
              {group.rows.length === 0 ? (
                <p className="text-[12px] text-[var(--text-muted)]">Aucune donnée clôturée.</p>
              ) : (
                <div className="space-y-2.5">
                  {group.rows.map((r) => {
                    const barWidth = Math.max(8, Math.round((Math.abs(r.sumR) / maxAbsR) * 100));
                    const positive = r.sumR >= 0;
                    return (
                      <div key={r.label} className="space-y-1">
                        <div className="flex items-center justify-between text-[12px]">
                          <span className="font-medium text-[var(--foreground)] truncate pr-2">
                            {r.label} <span className="text-[var(--text-muted)] font-normal">({r.count})</span>
                          </span>
                          <span className="flex items-center gap-2 shrink-0 font-mono">
                            <span className="text-[var(--text-muted)]">{r.winRate}%</span>
                            <span className={`font-semibold ${positive ? "text-[var(--success)]" : "text-[var(--danger)]"}`}>
                              {positive ? "+" : ""}{r.sumR}R
                            </span>
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[var(--surface-inset)] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${positive ? "bg-[#007F5F]" : "bg-[#DC4545]"}`}
                            style={{ width: `${barWidth}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
