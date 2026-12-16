export const CHECKLIST_12_ITEMS = [
  "Paire Forex majeure ou mineure (jamais exotique) — hors mois de mars",
  "Unité de temps M30 / H1 / H2 prioritaire (max H4), bougies clairement lisibles",
  "Horaire 8h00–21h00 Paris et aucune annonce majeure imminente (NFP, CPI, PPI, FOMC, taux, chômage)",
  "Structure 1 : vraie tendance selon Dow (sommets/creux + retracements, pas une impulsion)",
  "Structure 2 : consolidation ou retournement bien développé en hauteur et en durée",
  "Zone psychologique tracée sur corps + mèches (jamais mèches seules)",
  "Si Two in One : ligne de tendance de Structure 1 également cassée",
  "Clôture franche et éloignée de la zone (pas de doji, pas de réintégration) ou vrai pullback confirmé",
  "Prix au-dessus de l'EMA 100 (achat) ou en dessous (vente) ; SL de l'autre côté de l'EMA 100 avec marge",
  "TP placé sur la zone de départ de Structure 1 — ratio R:R ≥ 2,5 sans forcer le SL",
  "Aucun rejet déjà validé sur la 1re zone psychologique intermédiaire",
  "Taille de lot MT5 calculée selon les pips de SL et le palier Drawdown actif",
] as const;

export const FOREX_28_PAIRS = [
  "EUR/USD", "GBP/USD", "AUD/USD", "NZD/USD", "USD/CAD", "USD/CHF", "USD/JPY",
  "EUR/GBP", "EUR/JPY", "EUR/CHF", "EUR/CAD", "EUR/AUD", "EUR/NZD",
  "GBP/JPY", "GBP/CHF", "GBP/CAD", "GBP/AUD", "GBP/NZD",
  "AUD/JPY", "AUD/CHF", "AUD/CAD", "AUD/NZD",
  "NZD/JPY", "NZD/CHF", "NZD/CAD",
  "CAD/JPY", "CAD/CHF", "CHF/JPY",
] as const;

export const TIMEFRAMES = ["M30", "H1", "H2", "M45", "M90", "H3", "H4"] as const;
export const PRIORITY_TIMEFRAMES = ["M30", "H1", "H2"] as const;

export const S2_TYPES = [
  "Consolidation",
  "Double Top",
  "Double Bottom",
  "Épaule Tête Épaule",
  "Épaule Tête Épaule inversée",
  "Drapeau ascendant",
  "Drapeau descendant",
  "Triangle symétrique",
] as const;
