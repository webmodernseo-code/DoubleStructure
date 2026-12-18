"use client";

import { useState } from "react";
import { BookmarkPlus, Check, Download, Eye, EyeOff, Maximize2 } from "lucide-react";
import type { PacoAnnotationItem, PacoAnnotationPayload } from "@/lib/paco";

interface AnnotatedChartCardProps {
  imageSrc: string;
  annotations: PacoAnnotationPayload;
  onZoom?: (dataUrl: string) => void;
  onNotify?: (type: "ok" | "err", text: string) => void;
  onOpportunitySaved?: () => void;
}

const COLOR_MAP: Record<NonNullable<PacoAnnotationItem["color"]>, { stroke: string; fill: string; badgeBg: string }> = {
  green: { stroke: "#16A34A", fill: "rgba(22, 163, 74, 0.14)", badgeBg: "#166534" },
  red: { stroke: "#DC2626", fill: "rgba(220, 38, 38, 0.14)", badgeBg: "#991B1B" },
  brand: { stroke: "#16423C", fill: "rgba(43, 107, 97, 0.16)", badgeBg: "#16423C" },
  amber: { stroke: "#D97706", fill: "rgba(217, 119, 6, 0.16)", badgeBg: "#B45309" },
  neutral: { stroke: "#0F172A", fill: "rgba(15, 23, 42, 0.12)", badgeBg: "#0F172A" },
};

function clampPct(v: number | undefined, fallback = 50): number {
  if (typeof v !== "number" || Number.isNaN(v)) return fallback;
  return Math.max(0, Math.min(100, v));
}

function priceToYPct(price: number | undefined, priceTop: number | undefined, priceBottom: number | undefined): number | null {
  if (
    typeof price !== "number" ||
    typeof priceTop !== "number" ||
    typeof priceBottom !== "number" ||
    priceTop <= priceBottom
  ) {
    return null;
  }
  // Standard TradingView screenshot plot bounds (~10% below OHLC/EMA header to ~86% above date axis)
  const ratio = (priceTop - price) / (priceTop - priceBottom);
  return Math.max(6, Math.min(89, 10 + ratio * 76));
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function AnnotatedChartCard({
  imageSrc,
  annotations,
  onZoom,
  onNotify,
  onOpportunitySaved,
}: AnnotatedChartCardProps) {
  const [showOverlay, setShowOverlay] = useState(true);
  const [dims, setDims] = useState<{ w: number; h: number }>({ w: 1200, h: 675 });
  const [exporting, setExporting] = useState(false);
  const [savingOpp, setSavingOpp] = useState(false);
  const [savedOpp, setSavedOpp] = useState(false);

  // Auto-derive priceTop / priceBottom from item & opportunity prices if GPT omitted them
  const allPrices: number[] = [];
  for (const it of annotations.items) {
    if (typeof it.price === "number") allPrices.push(it.price);
    if (typeof it.priceHigh === "number") allPrices.push(it.priceHigh);
    if (typeof it.priceLow === "number") allPrices.push(it.priceLow);
    if (typeof it.price1 === "number") allPrices.push(it.price1);
    if (typeof it.price2 === "number") allPrices.push(it.price2);
  }
  if (annotations.opportunity) {
    allPrices.push(
      annotations.opportunity.entry_price,
      annotations.opportunity.stop_loss,
      annotations.opportunity.take_profit
    );
  }
  const finitePrices = allPrices.filter((p) => Number.isFinite(p) && p > 0);
  const minP = finitePrices.length > 0 ? Math.min(...finitePrices) : undefined;
  const maxP = finitePrices.length > 0 ? Math.max(...finitePrices) : undefined;
  const spanP = minP !== undefined && maxP !== undefined ? Math.max(maxP - minP, maxP * 0.004) : 0;

  const effectivePriceTop =
    typeof annotations.priceTop === "number"
      ? annotations.priceTop
      : maxP !== undefined
      ? maxP + spanP * 0.14
      : undefined;
  const effectivePriceBottom =
    typeof annotations.priceBottom === "number"
      ? annotations.priceBottom
      : minP !== undefined
      ? minP - spanP * 0.22
      : undefined;

  const resolveYPct = (item: PacoAnnotationItem, fallback = 50): number => {
    const fromPrice = priceToYPct(item.price, effectivePriceTop, effectivePriceBottom);
    if (fromPrice !== null) return fromPrice;
    return clampPct(item.y, fallback);
  };

  const resolveTrendlineY = (item: PacoAnnotationItem): { y1Pct: number; y2Pct: number } => {
    const p1 = priceToYPct(item.price1, effectivePriceTop, effectivePriceBottom);
    const p2 = priceToYPct(item.price2, effectivePriceTop, effectivePriceBottom);
    return {
      y1Pct: p1 !== null ? p1 : clampPct(item.y1, 70),
      y2Pct: p2 !== null ? p2 : clampPct(item.y2, 25),
    };
  };

  const resolveZoneY = (item: PacoAnnotationItem): { yPct: number; hPct: number } => {
    const yHigh = priceToYPct(item.priceHigh, effectivePriceTop, effectivePriceBottom);
    const yLow = priceToYPct(item.priceLow, effectivePriceTop, effectivePriceBottom);
    if (yHigh !== null && yLow !== null) {
      const top = Math.min(yHigh, yLow);
      const height = Math.max(2.5, Math.abs(yLow - yHigh));
      return { yPct: top, hPct: height };
    }
    return { yPct: clampPct(item.y, 30), hPct: clampPct(item.h, 12) };
  };

  const compositeToPng = async (): Promise<string | null> => {
    try {
      const img = new Image();
      img.crossOrigin = "anonymous";
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Image load error"));
        img.src = imageSrc;
      });

      const W = img.naturalWidth || dims.w;
      const H = img.naturalHeight || dims.h;
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;

      ctx.drawImage(img, 0, 0, W, H);

      if (showOverlay) {
        const fontSize = Math.max(13, Math.round(W * 0.0135));
        const strokeW = Math.max(2.2, W * 0.0024);
        ctx.font = `600 ${fontSize}px Poppins, system-ui, -apple-system, sans-serif`;

        const drawBadge = (text: string, bx: number, by: number, bg: string) => {
          const metrics = ctx.measureText(text);
          const badgeW = Math.max(84, metrics.width + 20);
          const badgeH = fontSize + 12;
          const clampedX = Math.min(Math.max(8, bx), W - badgeW - 8);
          const clampedY = Math.min(Math.max(8, by), H - badgeH - 8);
          ctx.save();
          ctx.setLineDash([]);
          ctx.fillStyle = bg;
          drawRoundedRect(ctx, clampedX, clampedY, badgeW, badgeH, 6);
          ctx.fill();
          ctx.fillStyle = "#FFFFFF";
          ctx.fillText(text, clampedX + 10, clampedY + badgeH - 8);
          ctx.restore();
        };

        for (const item of annotations.items) {
          const palette = COLOR_MAP[item.color || "brand"] || COLOR_MAP.brand;
          const labelText = item.label.slice(0, 38);
          const badgeH = fontSize + 12;

          ctx.save();
          ctx.strokeStyle = palette.stroke;
          ctx.lineWidth = strokeW;

          if (item.type === "zone") {
            const { yPct, hPct } = resolveZoneY(item);
            const x = (clampPct(item.x, 20) / 100) * W;
            const y = (yPct / 100) * H;
            const w = (clampPct(item.w, 25) / 100) * W;
            const h = (hPct / 100) * H;
            const placeBottom = /structure\s*2/i.test(labelText);
            ctx.fillStyle = palette.fill;
            ctx.setLineDash([strokeW * 3, strokeW * 2]);
            drawRoundedRect(ctx, x, y, w, h, 6);
            ctx.fill();
            ctx.stroke();
            drawBadge(labelText, x + 8, placeBottom ? y + h + 6 : y - badgeH - 5, palette.badgeBg);
          } else if (item.type === "hline") {
            const y = (resolveYPct(item, 50) / 100) * H;
            const x1 = (clampPct(item.x1, 10) / 100) * W;
            const x2 = (clampPct(item.x2, 92) / 100) * W;
            ctx.setLineDash([strokeW * 3.5, strokeW * 2]);
            ctx.beginPath();
            ctx.moveTo(x1, y);
            ctx.lineTo(x2, y);
            ctx.stroke();
            const metrics = ctx.measureText(labelText);
            const badgeW = Math.max(84, metrics.width + 20);
            drawBadge(labelText, x2 - badgeW, y - badgeH - 5, palette.badgeBg);
          } else if (item.type === "trendline") {
            const { y1Pct, y2Pct } = resolveTrendlineY(item);
            const x1 = (clampPct(item.x1, 20) / 100) * W;
            const y1 = (y1Pct / 100) * H;
            const x2 = (clampPct(item.x2, 75) / 100) * W;
            const y2 = (y2Pct / 100) * H;
            ctx.lineWidth = strokeW * 1.25;
            ctx.lineCap = "round";
            ctx.setLineDash([]);
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
            ctx.fillStyle = palette.stroke;
            ctx.beginPath();
            ctx.arc(x1, y1, strokeW * 2, 0, Math.PI * 2);
            ctx.arc(x2, y2, strokeW * 2, 0, Math.PI * 2);
            ctx.fill();
            const metrics = ctx.measureText(labelText);
            const badgeW = Math.max(84, metrics.width + 20);
            drawBadge(labelText, (x1 + x2) / 2 - badgeW / 2, (y1 + y2) / 2 - badgeH - 8, palette.badgeBg);
          } else {
            const x = (clampPct(item.x, 50) / 100) * W;
            const y = (resolveYPct(item, 50) / 100) * H;
            ctx.fillStyle = palette.badgeBg;
            ctx.strokeStyle = "#FFFFFF";
            ctx.lineWidth = strokeW * 0.8;
            ctx.beginPath();
            ctx.arc(x, y, strokeW * 2.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            drawBadge(labelText, x + 10, y - badgeH / 2, palette.badgeBg);
          }
          ctx.restore();
        }

        // Optional Verdict Banner in top-right (matching exact editorial chart style)
        if (annotations.verdictTitle) {
          const titleStr = annotations.verdictTitle.slice(0, 68);
          const noteStr = (annotations.verdictNote || "").slice(0, 96);
          const titleFont = Math.max(13, Math.round(W * 0.0125));
          const noteFont = Math.max(11, Math.round(W * 0.0102));
          ctx.save();
          ctx.font = `600 ${titleFont}px Poppins, system-ui, sans-serif`;
          const w1 = ctx.measureText(titleStr).width;
          ctx.font = `400 ${noteFont}px Poppins, system-ui, sans-serif`;
          const w2 = noteStr ? ctx.measureText(noteStr).width : 0;
          const bw = Math.min(W * 0.52, Math.max(w1, w2) + 34);
          const bh = noteStr ? titleFont + noteFont + 30 : titleFont + 22;
          const bx = W - bw - Math.round(W * 0.075);
          const by = Math.round(H * 0.045);
          ctx.fillStyle = "rgba(22, 66, 60, 0.95)";
          drawRoundedRect(ctx, bx, by, bw, bh, 10);
          ctx.fill();
          ctx.fillStyle = "#FFFFFF";
          ctx.font = `600 ${titleFont}px Poppins, system-ui, sans-serif`;
          ctx.fillText(titleStr, bx + 16, by + titleFont + 10);
          if (noteStr) {
            ctx.fillStyle = "#D1EFE9";
            ctx.font = `400 ${noteFont}px Poppins, system-ui, sans-serif`;
            ctx.fillText(noteStr, bx + 16, by + titleFont + noteFont + 18);
          }
          ctx.restore();
        }
      }

      return canvas.toDataURL("image/png");
    } catch {
      return null;
    }
  };

  const handleSaveToPipeline = async () => {
    const opp = annotations.opportunity;
    if (!opp || savingOpp || savedOpp) return;
    setSavingOpp(true);
    try {
      const res = await fetch("/api/opportunities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pair: opp.pair,
          timeframe: opp.timeframe,
          direction: opp.direction,
          phase: "Surveillance",
          foundation: opp.foundation || "À confirmer manuellement",
          structure_1: opp.structure_1 || "Identifiée via Paco Vision",
          structure_2: opp.structure_2 || "En développement — à surveiller",
          s2_type: "Consolidation",
          psych_zone: "Voir tracés Paco",
          trigger_condition:
            opp.trigger_condition || "Attendre le développement complet de Structure 2 et une clôture franche.",
          entry_price: opp.entry_price,
          stop_loss: opp.stop_loss,
          take_profit: opp.take_profit,
          estimated_rr: opp.estimated_rr,
          comment: "Opportunité identifiée et marquée « À surveiller » depuis Paco.",
        }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error || "Impossible d'ajouter au Pipeline");
      }
      setSavedOpp(true);
      onNotify?.("ok", `${opp.pair} (${opp.timeframe}) marquée « À surveiller » dans ton Pipeline.`);
      onOpportunitySaved?.();
    } catch (e) {
      onNotify?.("err", e instanceof Error ? e.message : "Erreur lors de l'ajout au Pipeline.");
    } finally {
      setSavingOpp(false);
    }
  };

  const handleDownload = async () => {
    setExporting(true);
    try {
      const pngUrl = await compositeToPng();
      if (!pngUrl) return;
      const a = document.createElement("a");
      a.href = pngUrl;
      const slug = (annotations.title || "analyse-paco")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      a.download = `${slug || "analyse-paco"}.png`;
      a.click();
    } finally {
      setExporting(false);
    }
  };

  const handleZoom = async () => {
    if (!onZoom) return;
    const pngUrl = await compositeToPng();
    onZoom(pngUrl || imageSrc);
  };

  const W = dims.w;
  const H = dims.h;
  const fontSize = Math.max(10.5, Math.round(W * 0.0098));
  const strokeW = Math.max(1.8, W * 0.0019);

  // Filter out noisy extra "point" badges when structural items already exist (keeps chart ultra-clean & airy)
  const displayItems =
    annotations.items.filter((i) => i.type !== "point").length >= 4
      ? annotations.items.filter((i) => i.type !== "point").slice(0, 6)
      : annotations.items.slice(0, 6);

  // Pre-compute non-overlapping badge placements so labels NEVER pile on top of each other
  const placedBadges: Array<{ x: number; y: number; w: number; h: number }> = [];
  const placeBadge = (prefX: number, prefY: number, bw: number, bh: number): { x: number; y: number } => {
    const pad = 8;
    const x = Math.min(Math.max(8, prefX), W - bw - 8);
    let y = Math.min(Math.max(8, prefY), H - bh - 8);

    const overlaps = (cx: number, cy: number) =>
      placedBadges.some(
        (b) => cx < b.x + b.w + pad && cx + bw + pad > b.x && cy < b.y + b.h + pad && cy + bh + pad > b.y
      );

    if (overlaps(x, y)) {
      for (let step = 1; step <= 8; step++) {
        const upY = y - step * (bh + pad);
        if (upY >= 8 && !overlaps(x, upY)) {
          y = upY;
          break;
        }
        const downY = y + step * (bh + pad);
        if (downY <= H - bh - 8 && !overlaps(x, downY)) {
          y = downY;
          break;
        }
      }
    }

    placedBadges.push({ x, y, w: bw, h: bh });
    return { x, y };
  };

  // Reserve Verdict banner area first so no label ever collides with it (and text never overflows)
  let verdictBox: { bx: number; by: number; bw: number; bh: number; titleStr: string; noteStr: string; titleFont: number; noteFont: number } | null = null;
  if (annotations.verdictTitle) {
    const titleStr = annotations.verdictTitle.length > 54 ? `${annotations.verdictTitle.slice(0, 53)}…` : annotations.verdictTitle;
    const rawNote = annotations.verdictNote || "";
    const noteStr = rawNote.length > 72 ? `${rawNote.slice(0, 71)}…` : rawNote;
    const titleFont = Math.max(11.5, Math.round(W * 0.0112));
    const noteFont = Math.max(10, Math.round(W * 0.0092));
    const estW = Math.max(titleStr.length * titleFont * 0.62, noteStr.length * noteFont * 0.6) + 38;
    const bw = Math.min(W * 0.56, Math.max(260, estW));
    const bh = noteStr ? titleFont + noteFont + 28 : titleFont + 20;
    const bx = W - bw - Math.round(W * 0.075);
    const by = Math.round(H * 0.042);
    verdictBox = { bx, by, bw, bh, titleStr, noteStr, titleFont, noteFont };
    placedBadges.push({ x: bx, y: by, w: bw, h: bh });
  }

  return (
    <div className="mt-2.5 overflow-hidden rounded-[12px] border border-[var(--border-control)] bg-[var(--surface)] shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-[var(--border-subtle)] bg-[var(--sidebar)]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="size-2 rounded-full bg-[var(--brand-primary)] shrink-0" />
          <span className="text-[12px] font-semibold text-[var(--foreground)] truncate">
            {annotations.title || "Graphique annoté par Paco"}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowOverlay((v) => !v)}
            className="btn-surface inline-flex items-center gap-1 h-7 px-2.5 text-[11px] font-medium cursor-pointer"
          >
            {showOverlay ? <EyeOff className="size-3" /> : <Eye className="size-3" />}
            {showOverlay ? "Masquer tracés" : "Afficher tracés"}
          </button>
          {onZoom && (
            <button
              type="button"
              onClick={() => void handleZoom()}
              title="Voir en plein écran"
              className="btn-surface inline-flex items-center justify-center size-7 cursor-pointer"
            >
              <Maximize2 className="size-3" />
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleDownload()}
            disabled={exporting}
            className="btn-jade inline-flex items-center gap-1 h-7 px-2.5 text-[11px] font-medium cursor-pointer disabled:opacity-50"
          >
            <Download className="size-3" />
            {exporting ? "Export…" : "PNG"}
          </button>
        </div>
      </div>

      <div className="w-full bg-white flex justify-center">
        <div className="relative inline-block max-w-full">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageSrc}
            alt={annotations.title || "Graphique annoté par Paco"}
            onLoad={(e) => {
              const target = e.currentTarget;
              if (target.naturalWidth && target.naturalHeight) {
                setDims({ w: target.naturalWidth, h: target.naturalHeight });
              }
            }}
            className="block max-w-full h-auto max-h-[420px]"
          />

          {showOverlay && (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width={W}
              height={H}
              viewBox={`0 0 ${W} ${H}`}
              className="pointer-events-none absolute inset-0 w-full h-full"
            >
              {displayItems.map((item, idx) => {
                const palette = COLOR_MAP[item.color || "brand"] || COLOR_MAP.brand;
                const labelText = item.label.length > 28 ? `${item.label.slice(0, 27)}…` : item.label;
                const badgeW = Math.max(72, labelText.length * (fontSize * 0.58) + 18);
                const badgeH = fontSize + 9;

                if (item.type === "zone") {
                  const { yPct, hPct } = resolveZoneY(item);
                  const x = (clampPct(item.x, 20) / 100) * W;
                  const y = (yPct / 100) * H;
                  const w = (clampPct(item.w, 25) / 100) * W;
                  const h = (hPct / 100) * H;
                  const placeBottom = /structure\s*2/i.test(labelText);
                  const pos = placeBadge(x + 6, placeBottom ? y + h + 8 : y - badgeH - 6, badgeW, badgeH);
                  return (
                    <g key={`${item.type}-${idx}`}>
                      <rect
                        x={x}
                        y={y}
                        width={w}
                        height={h}
                        rx={6}
                        fill={palette.fill}
                        stroke={palette.stroke}
                        strokeWidth={strokeW}
                        strokeDasharray={`${strokeW * 3} ${strokeW * 2}`}
                      />
                      <rect x={pos.x} y={pos.y} width={badgeW} height={badgeH} rx={5} fill={palette.badgeBg} fillOpacity={0.94} />
                      <text
                        x={pos.x + 9}
                        y={pos.y + badgeH - 7}
                        fill="#FFFFFF"
                        fontSize={fontSize}
                        fontWeight={600}
                        fontFamily="Poppins, system-ui, sans-serif"
                      >
                        {labelText}
                      </text>
                    </g>
                  );
                }

                if (item.type === "hline") {
                  const y = (resolveYPct(item, 50) / 100) * H;
                  const x1 = (clampPct(item.x1, 10) / 100) * W;
                  const x2 = (clampPct(item.x2, 92) / 100) * W;
                  const pos = placeBadge(x2 - badgeW, y - badgeH - 5, badgeW, badgeH);
                  const movedFar = Math.abs(pos.y + badgeH - y) > 14;
                  return (
                    <g key={`${item.type}-${idx}`}>
                      <line
                        x1={x1}
                        y1={y}
                        x2={x2}
                        y2={y}
                        stroke={palette.stroke}
                        strokeWidth={strokeW}
                        strokeDasharray={`${strokeW * 3.5} ${strokeW * 2}`}
                      />
                      {movedFar && (
                        <line
                          x1={pos.x + badgeW * 0.5}
                          y1={pos.y + (pos.y < y ? badgeH : 0)}
                          x2={pos.x + badgeW * 0.5}
                          y2={y}
                          stroke={palette.stroke}
                          strokeWidth={1.2}
                          strokeDasharray="3 3"
                        />
                      )}
                      <rect x={pos.x} y={pos.y} width={badgeW} height={badgeH} rx={5} fill={palette.badgeBg} fillOpacity={0.94} />
                      <text
                        x={pos.x + 9}
                        y={pos.y + badgeH - 7}
                        fill="#FFFFFF"
                        fontSize={fontSize}
                        fontWeight={600}
                        fontFamily="Poppins, system-ui, sans-serif"
                      >
                        {labelText}
                      </text>
                    </g>
                  );
                }

                if (item.type === "trendline") {
                  const { y1Pct, y2Pct } = resolveTrendlineY(item);
                  const x1 = (clampPct(item.x1, 20) / 100) * W;
                  const y1 = (y1Pct / 100) * H;
                  const x2 = (clampPct(item.x2, 75) / 100) * W;
                  const y2 = (y2Pct / 100) * H;
                  const midX = (x1 + x2) / 2;
                  const midY = (y1 + y2) / 2;
                  const pos = placeBadge(midX - badgeW / 2, midY - badgeH - 8, badgeW, badgeH);
                  return (
                    <g key={`${item.type}-${idx}`}>
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={palette.stroke}
                        strokeWidth={strokeW * 1.25}
                        strokeLinecap="round"
                      />
                      <circle cx={x1} cy={y1} r={strokeW * 2} fill={palette.stroke} stroke="#FFFFFF" strokeWidth={1.5} />
                      <circle cx={x2} cy={y2} r={strokeW * 2} fill={palette.stroke} stroke="#FFFFFF" strokeWidth={1.5} />
                      <rect x={pos.x} y={pos.y} width={badgeW} height={badgeH} rx={5} fill={palette.badgeBg} fillOpacity={0.94} />
                      <text
                        x={pos.x + 9}
                        y={pos.y + badgeH - 7}
                        fill="#FFFFFF"
                        fontSize={fontSize}
                        fontWeight={600}
                        fontFamily="Poppins, system-ui, sans-serif"
                      >
                        {labelText}
                      </text>
                    </g>
                  );
                }

                const x = (clampPct(item.x, 50) / 100) * W;
                const y = (resolveYPct(item, 50) / 100) * H;
                const pos = placeBadge(x + 12, y - badgeH / 2, badgeW, badgeH);
                return (
                  <g key={`${item.type}-${idx}`}>
                    <circle cx={x} cy={y} r={strokeW * 4.5} fill={palette.fill} stroke={palette.stroke} strokeWidth={1.5} />
                    <circle cx={x} cy={y} r={strokeW * 2} fill={palette.badgeBg} stroke="#FFFFFF" strokeWidth={1.2} />
                    <rect x={pos.x} y={pos.y} width={badgeW} height={badgeH} rx={5} fill={palette.badgeBg} fillOpacity={0.94} />
                    <text
                      x={pos.x + 9}
                      y={pos.y + badgeH - 7}
                      fill="#FFFFFF"
                      fontSize={fontSize}
                      fontWeight={600}
                      fontFamily="Poppins, system-ui, sans-serif"
                    >
                      {labelText}
                    </text>
                  </g>
                );
              })}

              {verdictBox && (
                <g>
                  <rect x={verdictBox.bx} y={verdictBox.by} width={verdictBox.bw} height={verdictBox.bh} rx={10} fill="#16423C" fillOpacity={0.95} />
                  <text
                    x={verdictBox.bx + 16}
                    y={verdictBox.by + verdictBox.titleFont + 10}
                    fill="#FFFFFF"
                    fontSize={verdictBox.titleFont}
                    fontWeight={600}
                    fontFamily="Poppins, system-ui, sans-serif"
                  >
                    {verdictBox.titleStr}
                  </text>
                  {verdictBox.noteStr && (
                    <text
                      x={verdictBox.bx + 16}
                      y={verdictBox.by + verdictBox.titleFont + verdictBox.noteFont + 18}
                      fill="#D1EFE9"
                      fontSize={verdictBox.noteFont}
                      fontWeight={400}
                      fontFamily="Poppins, system-ui, sans-serif"
                    >
                      {verdictBox.noteStr}
                    </text>
                  )}
                </g>
              )}
            </svg>
          )}
        </div>
      </div>

      <div className="px-3 py-2 bg-[var(--sidebar)] border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-[var(--text-muted)]">
          Repères visuels indicatifs générés par Paco — vérifiez toujours vos niveaux exacts sur TradingView / MT5.
        </span>
        {annotations.opportunity && (
          <button
            type="button"
            disabled={savingOpp || savedOpp}
            onClick={() => void handleSaveToPipeline()}
            className={`inline-flex items-center gap-1.5 h-7 px-3 rounded-[8px] text-[11.5px] font-medium transition cursor-pointer ${
              savedOpp
                ? "bg-[var(--success-bg)] text-[var(--success)] border border-[var(--success-border)]"
                : "btn-jade"
            }`}
          >
            {savedOpp ? <Check className="size-3.5" /> : <BookmarkPlus className="size-3.5" />}
            {savedOpp
              ? `Ajoutée au Pipeline (${annotations.opportunity.pair})`
              : savingOpp
              ? "Enregistrement…"
              : `Marquer « À surveiller » · ${annotations.opportunity.pair} ${annotations.opportunity.timeframe}`}
          </button>
        )}
      </div>
    </div>
  );
}
