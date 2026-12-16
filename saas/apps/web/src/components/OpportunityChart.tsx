"use client";

import { useEffect, useRef } from "react";
import { createChart, ColorType, LineStyle, type UTCTimestamp } from "lightweight-charts";

export interface CandlePoint {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

interface OpportunityChartProps {
  pair: string;
  direction: "Achat" | "Vente";
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  ema100: number | null;
  candles?: CandlePoint[] | null;
}

function buildIllustrativeCandles(
  direction: "Achat" | "Vente",
  entry: number,
  sl: number,
  tp: number
): CandlePoint[] {
  const nowSec = Math.floor(Date.now() / 1000);
  const stepSec = 1800;
  const total = 48;
  const isBuy = direction === "Achat";
  const range = Math.abs(entry - sl) * 0.85;
  const out: CandlePoint[] = [];

  // Structure 1 (first 26 candles moving from TP origin toward S2)
  for (let i = 0; i < total; i++) {
    const t = (nowSec - (total - i) * stepSec) as UTCTimestamp;
    let base: number;
    if (i < 26) {
      const p = i / 25;
      const wave = Math.sin(p * Math.PI * 4) * range * 0.35;
      base = tp + (entry - tp) * p + wave;
    } else {
      // Structure 2 (consolidation box near entry / SL)
      const q = (i - 26) / (total - 26);
      const midS2 = isBuy ? (entry + sl) * 0.5 : (entry + sl) * 0.5;
      const osc = Math.sin(q * Math.PI * 3.5) * range * 0.45;
      base = midS2 + osc + (i === total - 1 ? (isBuy ? range * 0.35 : -range * 0.35) : 0);
    }
    const prevClose = i > 0 ? out[i - 1].close : base;
    const open = prevClose;
    const close = base;
    const wick = range * 0.16;
    const high = Math.max(open, close) + wick * (0.4 + ((i * 7) % 10) / 15);
    const low = Math.min(open, close) - wick * (0.4 + ((i * 11) % 10) / 15);
    out.push({ time: t, open, high, low, close });
  }
  return out;
}

export function OpportunityChart({
  pair,
  direction,
  entryPrice,
  stopLoss,
  takeProfit,
  ema100,
  candles,
}: OpportunityChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const hasRealCandles = Array.isArray(candles) && candles.length >= 10;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const isJpy = pair.toUpperCase().includes("JPY");
    const precision = isJpy ? 3 : 5;
    const minMove = isJpy ? 0.001 : 0.00001;

    const chart = createChart(el, {
      width: el.clientWidth,
      height: 230,
      layout: {
        background: { type: ColorType.Solid, color: "#ffffff" },
        textColor: "#6b7280",
        fontSize: 11,
      },
      grid: {
        vertLines: { color: "#f3f4f6" },
        horzLines: { color: "#f3f4f6" },
      },
      rightPriceScale: {
        borderColor: "#e5e7eb",
      },
      timeScale: {
        borderColor: "#e5e7eb",
        timeVisible: true,
        secondsVisible: false,
      },
      crosshair: {
        vertLine: { color: "#d1d5db", style: LineStyle.Dashed },
        horzLine: { color: "#d1d5db", style: LineStyle.Dashed },
      },
    });

    const series = chart.addCandlestickSeries({
      upColor: "#007F5F",
      downColor: "#DC4545",
      borderUpColor: "#007F5F",
      borderDownColor: "#DC4545",
      wickUpColor: "#007F5F",
      wickDownColor: "#DC4545",
      priceFormat: { type: "price", precision, minMove },
    });

    const data = hasRealCandles
      ? candles!.map((c) => ({
          time: c.time as UTCTimestamp,
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
        }))
      : buildIllustrativeCandles(direction, entryPrice, stopLoss, takeProfit).map((c) => ({
          ...c,
          time: c.time as UTCTimestamp,
        }));

    series.setData(data);

    series.createPriceLine({
      price: takeProfit,
      color: "#059669",
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
      axisLabelVisible: true,
      title: "TP",
    });

    series.createPriceLine({
      price: entryPrice,
      color: "#111827",
      lineWidth: 1,
      lineStyle: LineStyle.Solid,
      axisLabelVisible: true,
      title: "Entrée",
    });

    series.createPriceLine({
      price: stopLoss,
      color: "#dc2626",
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
      axisLabelVisible: true,
      title: "SL",
    });

    if (ema100 !== null && ema100 !== undefined) {
      series.createPriceLine({
        price: ema100,
        color: "#4f46e5",
        lineWidth: 1,
        lineStyle: LineStyle.Dotted,
        axisLabelVisible: true,
        title: "EMA 100",
      });
    }

    chart.timeScale().fitContent();

    const handleResize = () => {
      if (containerRef.current) {
        chart.applyOptions({ width: containerRef.current.clientWidth });
      }
    };
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      chart.remove();
    };
  }, [pair, direction, entryPrice, stopLoss, takeProfit, ema100, candles, hasRealCandles]);

  return (
    <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-[var(--border-subtle)] bg-[var(--sidebar)] text-xs text-[var(--text-muted)]">
        <span className="font-medium text-[var(--foreground)]">Graphique {pair}</span>
        <span>{hasRealCandles ? "Flux MT5 synchronisé" : "Aperçu niveaux · En attente du flux MT5"}</span>
      </div>
      <div ref={containerRef} className="w-full" />
    </div>
  );
}
