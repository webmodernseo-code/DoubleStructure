"use client";

import { useState } from "react";
import { LayoutGrid, Maximize2 } from "lucide-react";
import { PacoBadgeIcon } from "./PremiumIcons";

interface PlaybookRule {
  label: string;
  detail: string;
}

interface PlaybookSheet {
  id: string;
  shortLabel: string;
  title: string;
  subtitle: string;
  image: string;
  pacoQuestion: string;
  rules: PlaybookRule[];
}

const PLAYBOOK_SHEETS: PlaybookSheet[] = [
  {
    id: "criteres",
    shortLabel: "1. Critères & Dow",
    title: "Critères techniques — Exemple Achat (3 pivots Dow)",
    subtitle: "Structure 1 en vraie tendance Dow, Structure 2 développée, EMA 100 aplatie et R:R ≥ 2,5.",
    image: "/playbook/criteres-achat.jpg",
    pacoQuestion:
      "Peux-tu me réexpliquer comment bien distinguer une vraie Structure 1 en Dow d'une simple impulsion verticale ?",
    rules: [
      {
        label: "Structure 1 (Tendance Dow)",
        detail:
          "3 pivots Dow prioritaires (2 pivots autorisés par défaut à confirmer à l'œil) — jamais d'impulsion verticale.",
      },
      {
        label: "Structure 2 (70 % de la validité)",
        detail: "Consolidation développée en hauteur et durée, avec l'EMA 100 qui s'aplatit à l'intérieur.",
      },
      {
        label: "Zone psychologique",
        detail: "Bande fine incluant corps et mèches — jamais tracée uniquement sur des mèches.",
      },
      {
        label: "SL, TP et Ratio R:R",
        detail: "SL strictement de l'autre côté de l'EMA 100, TP au début de Structure 1 et ratio R:R ≥ 2,5 obligatoire.",
      },
    ],
  },
  {
    id: "fondations",
    shortLabel: "2. Fondations (2 en 1)",
    title: "Les 2 Fondations — Structure détachée vs Two in One",
    subtitle: "Comparatif en scénario Vente : 52 % des profits sur détachée, 48 % sur Two in One.",
    image: "/playbook/fondations-vente.jpg",
    pacoQuestion:
      "Quelle est la différence pratique entre une Structure détachée et une Two in One au moment d'entrer en position ?",
    rules: [
      {
        label: "Structure détachée (52 %)",
        detail: "Structure 2 casse d'abord la ligne de tendance de Structure 1 et se développe clairement en dehors.",
      },
      {
        label: "Two in One / 2 en 1 (48 %)",
        detail:
          "Structure 2 se forme à l'intérieur de la trendline : double cassure obligatoire (ligne de tendance + zone psychologique).",
      },
      {
        label: "Priorité entre setups",
        detail: "1) Consolidation > Retournement · 2) Cassure directe > Pullback · 3) Swap favorable.",
      },
      {
        label: "Protection en vente",
        detail: "SL toujours placé au-dessus des sommets de Structure 2 et au-dessus de l'EMA 100, avec marge de sécurité.",
      },
    ],
  },
  {
    id: "entrees",
    shortLabel: "3. Entrées vs Pièges",
    title: "Entrées valides vs Pièges à éviter",
    subtitle: "Cassure directe (60 %) et pullback confirmé (40 %) face aux faux signaux interdits.",
    image: "/playbook/entrees-pieges.svg",
    pacoQuestion:
      "Comment savoir si une bougie de cassure est assez franche pour entrer, sans tomber dans le piège du doji ou de la réintégration ?",
    rules: [
      {
        label: "Cassure directe (60 %, prioritaire)",
        detail:
          "Bougie pleine qui clôture nettement au-delà de la zone et de l'EMA 100 (minuteur 2–3 min avant clôture).",
      },
      {
        label: "Pullback confirmé (40 %)",
        detail: "Retest propre sur le bord de la zone sans réintégration profonde, suivi d'une bougie de rejet franche.",
      },
      {
        label: "Pièges interdits",
        detail:
          "Doji de cassure, réintégration de la zone, impulsion verticale sans pivots Dow, ou rejet déjà validé sur la 1re zone.",
      },
      {
        label: "Fenêtre horaire stricte",
        detail:
          "Lundi à Vendredi 8h00–21h00 (Paris), hors mois de mars et hors annonces majeures (NFP, CPI, PPI, FOMC, taux).",
      },
    ],
  },
  {
    id: "management",
    shortLabel: "4. Trade & Risque",
    title: "Trade Management & Money Management (25 000 €)",
    subtitle: "Gestion du SL sans jamais descendre d'UT, paliers Drawdown et Profit Management mensuel.",
    image: "/playbook/management-risque.jpg",
    pacoQuestion:
      "Peux-tu me rappeler la règle exacte pour déplacer mon SL pendant un trade ouvert sans me faire sortir trop tôt ?",
    rules: [
      {
        label: "Gestion du SL",
        detail:
          "Déplacement uniquement sur justification technique (nouveau pivot Dow ou zone validée) avec marge — zéro clôture partielle, jamais de MTF.",
      },
      {
        label: "Drawdown Management",
        detail: "0–2 pertes → 1,0 % (250 €) · 3 pertes → 0,7 % (175 €) · 6 pertes → 0,5 % (125 €) · 9 pertes → 0,4 % (100 €).",
      },
      {
        label: "Remontée de palier",
        detail: "+1 palier de risque tous les 2 trades gagnants consécutifs jusqu'au retour à 1,0 %.",
      },
      {
        label: "Profit Management mensuel",
        detail:
          "+4 % → plancher +1 % · +7 % → +4 % · +10 % → +7 % · Plafonds 2 %/j · 4 %/sem · 12 %/mois · Coupe-circuit −50 %.",
      },
    ],
  },
  {
    id: "palier-rr",
    shortLabel: "5. Palier vs R:R",
    title: "Palier Actif (Risque 1 R) vs Ratio R:R (≥ 2,5)",
    subtitle: "Pourquoi 1 % risqué au SL (250 €) combiné à un TP ≥ 2,5 R (+625 €) rend la stratégie rentable dès 33 % de réussite.",
    image: "/playbook/palier-vs-rr.svg",
    pacoQuestion:
      "Peux-tu me donner un exemple concret de calcul de taille de lot avec mon palier actif et un R:R de 2,5 ?",
    rules: [
      {
        label: "Palier actif = 1 R (SL)",
        detail: "Fixe votre perte maximale par trade (1 % = 250 € sur 25 000 €), ajusté automatiquement en drawdown.",
      },
      {
        label: "Ratio R:R ≥ 2,5 (TP)",
        detail: "Pour 1 € risqué, on vise au moins 2,50 € de gain : sur un palier de 250 €, le TP cible +625 € minimum.",
      },
      {
        label: "Taille de lot adaptative",
        detail: "Que le SL soit à 25 pips ou 50 pips, le lot s'adapte pour garder exactement le même risque en euros.",
      },
      {
        label: "Rentable dès 1 gain / 3",
        detail: "Sur 3 trades (2 pertes −500 € + 1 gain +625 €), le bilan net reste positif à +125 € (+0,5 %).",
      },
    ],
  },
];

interface PlaybookViewProps {
  onZoom: (img: { title: string; src: string }) => void;
  onAskPaco: (question: string, contextLabel: string) => void;
}

export function PlaybookView({ onZoom, onAskPaco }: PlaybookViewProps) {
  const [selectedId, setSelectedId] = useState<string>("all");
  const activeSheet = PLAYBOOK_SHEETS.find((s) => s.id === selectedId) ?? PLAYBOOK_SHEETS[0];

  return (
    <div className="space-y-5">
      {/* Selector bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-1">
          <button
            type="button"
            onClick={() => setSelectedId("all")}
            className={`h-8 px-3.5 rounded-[8px] text-[12.5px] font-medium inline-flex items-center gap-1.5 transition cursor-pointer ${
              selectedId === "all"
                ? "pill-active shadow-2xs"
                : "text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
            }`}
          >
            <LayoutGrid className="size-3.5" />
            Tous ({PLAYBOOK_SHEETS.length})
          </button>
          {PLAYBOOK_SHEETS.map((sheet) => {
            const active = selectedId === sheet.id;
            return (
              <button
                key={sheet.id}
                type="button"
                onClick={() => setSelectedId(sheet.id)}
                className={`h-8 px-3.5 rounded-[8px] text-[12.5px] font-medium transition cursor-pointer ${
                  active
                    ? "pill-active shadow-2xs"
                    : "text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
                }`}
              >
                {sheet.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Default: clean 2-3 column grid */}
      {selectedId === "all" ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-5">
          {PLAYBOOK_SHEETS.map((sheet) => (
            <article key={sheet.id} className="ac-card overflow-hidden flex flex-col">
              <div className="px-5 pt-4 pb-3 flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-[14px] font-semibold text-[var(--foreground)]">{sheet.title}</h2>
                  <p className="text-[12px] text-[var(--text-secondary)] mt-0.5">{sheet.subtitle}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onZoom({ title: sheet.title, src: sheet.image })}
                  title="Afficher en plein écran"
                  className="btn-surface inline-flex size-8 shrink-0 items-center justify-center cursor-pointer"
                >
                  <Maximize2 className="size-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => onZoom({ title: sheet.title, src: sheet.image })}
                className="mx-5 overflow-hidden rounded-[12px] border border-[var(--border)] bg-white cursor-zoom-in flex items-center justify-center p-2 transition hover:border-[var(--brand-primary)]/50"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={sheet.image}
                  alt={sheet.title}
                  loading="eager"
                  decoding="sync"
                  className="w-full h-auto max-h-[240px] object-contain"
                />
              </button>

              <div className="px-5 pt-3.5 pb-4 flex-1 flex flex-col justify-between gap-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {sheet.rules.map((rule, idx) => (
                    <div
                      key={rule.label}
                      className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-2.5"
                    >
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <span className="inline-flex size-4 shrink-0 items-center justify-center rounded-full bg-[var(--brand-soft)] text-[var(--brand-text)] text-[10px] font-semibold">
                          {idx + 1}
                        </span>
                        <h3 className="text-[12px] font-semibold text-[var(--foreground)] truncate">{rule.label}</h3>
                      </div>
                      <p className="text-[11.5px] text-[var(--text-secondary)] leading-snug">{rule.detail}</p>
                    </div>
                  ))}
                </div>

                <div className="pt-2.5 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedId(sheet.id)}
                    className="text-[12px] font-medium text-[var(--brand-text)] hover:underline cursor-pointer"
                  >
                    Voir en grand →
                  </button>
                  <button
                    type="button"
                    onClick={() => onAskPaco(sheet.pacoQuestion, `Méthode · ${sheet.shortLabel}`)}
                    className="btn-surface inline-flex items-center gap-1.5 h-8 px-3 text-[12px] font-medium cursor-pointer"
                  >
                    <PacoBadgeIcon active />
                    Demander à Paco
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        /* Focused single-sheet split view */
        <article className="ac-card overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold text-[var(--foreground)]">{activeSheet.title}</h2>
              <p className="text-[12.5px] text-[var(--text-secondary)] mt-0.5">{activeSheet.subtitle}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onZoom({ title: activeSheet.title, src: activeSheet.image })}
                className="btn-surface inline-flex items-center gap-1.5 h-8 px-3 text-[12px] font-medium cursor-pointer"
              >
                <Maximize2 className="size-3.5" />
                Plein écran
              </button>
              <button
                type="button"
                onClick={() => onAskPaco(activeSheet.pacoQuestion, `Méthode · ${activeSheet.shortLabel}`)}
                className="btn-primary inline-flex items-center gap-1.5 h-8 px-3.5 text-[12px] font-medium cursor-pointer"
              >
                <PacoBadgeIcon active />
                Demander à Paco
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 p-5 items-start">
            <div className="xl:col-span-7">
              <button
                type="button"
                onClick={() => onZoom({ title: activeSheet.title, src: activeSheet.image })}
                className="w-full overflow-hidden rounded-[12px] border border-[var(--border)] bg-white p-2.5 cursor-zoom-in transition hover:border-[var(--brand-primary)]/50"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={activeSheet.image}
                  alt={activeSheet.title}
                  loading="eager"
                  decoding="sync"
                  className="w-full h-auto max-h-[440px] object-contain mx-auto"
                />
              </button>
              <p className="text-[11.5px] text-[var(--text-muted)] mt-2">
                Cliquez sur le schéma pour l&apos;ouvrir en plein écran.
              </p>
            </div>

            <div className="xl:col-span-5 space-y-2.5">
              {activeSheet.rules.map((rule, idx) => (
                <div
                  key={rule.label}
                  className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-3.5"
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-[var(--brand-soft)] text-[var(--brand-text)] text-[11px] font-semibold">
                      {idx + 1}
                    </span>
                    <h3 className="text-[13px] font-semibold text-[var(--foreground)]">{rule.label}</h3>
                  </div>
                  <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed pl-7">{rule.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </article>
      )}
    </div>
  );
}
