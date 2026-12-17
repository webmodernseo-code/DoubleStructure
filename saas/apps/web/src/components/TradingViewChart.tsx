"use client";

import { useEffect, useRef } from "react";
import { ExternalLink } from "lucide-react";

interface TradingViewChartProps {
  pair: string;
  timeframe: string;
  height?: number;
  theme?: "dark" | "light";
}

function mapInterval(tf: string): string {
  switch (tf.toUpperCase()) {
    case "M30":
      return "30";
    case "M45":
      return "45";
    case "H1":
      return "60";
    case "M90":
      return "90";
    case "H2":
      return "120";
    case "H3":
      return "180";
    case "H4":
      return "240";
    default:
      return "60";
  }
}

export function TradingViewChart({ pair, timeframe, height = 340, theme = "dark" }: TradingViewChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const symbol = `OANDA:${pair.replace("/", "").toUpperCase()}`;
  const interval = mapInterval(timeframe);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    el.innerHTML = "";

    const widgetContainer = document.createElement("div");
    widgetContainer.className = "tradingview-widget-container__widget";
    widgetContainer.style.height = `${height}px`;
    widgetContainer.style.width = "100%";

    const script = document.createElement("script");
    script.src = "https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js";
    script.type = "text/javascript";
    script.async = true;
    script.innerHTML = JSON.stringify({
      autosize: false,
      width: "100%",
      height,
      symbol,
      interval,
      timezone: "Europe/Paris",
      theme,
      backgroundColor: theme === "dark" ? "#0E0F11" : "#FFFFFF",
      gridColor: theme === "dark" ? "rgba(255, 255, 255, 0.03)" : "rgba(0, 0, 0, 0.05)",
      style: "1",
      locale: "fr",
      allow_symbol_change: false,
      hide_side_toolbar: false,
      hide_top_toolbar: false,
      save_image: true,
      calendar: true,
      studies: [
        {
          id: "MAExp@tv-basicstudies",
          inputs: { length: 100 },
        },
      ],
      support_host: "https://www.tradingview.com",
    });

    el.appendChild(widgetContainer);
    el.appendChild(script);

    return () => {
      el.innerHTML = "";
    };
  }, [symbol, interval, height, theme]);

  return (
    <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-[var(--border-subtle)] bg-[var(--sidebar)] text-[12px]">
        <span className="font-medium text-[var(--foreground)]">
          TradingView Live · <span className="font-mono text-[var(--text-secondary)]">{symbol}</span> ({timeframe}) · EMA 100
        </span>
        <a
          href={`https://www.tradingview.com/chart/?symbol=${encodeURIComponent(symbol)}&interval=${interval}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 font-medium text-[var(--brand-text)] hover:underline"
        >
          Ouvrir sur TradingView
          <ExternalLink className="size-3" />
        </a>
      </div>
      <div ref={containerRef} className="tradingview-widget-container w-full" style={{ height }} />
    </div>
  );
}
