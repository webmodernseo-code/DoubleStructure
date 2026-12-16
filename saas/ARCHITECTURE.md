# Architecture — SaaS Double Structure (MT5 + Gmail + Journal Automatique)

## Etat opérationnel au 16 décembre 2026

- Le tableau Next.js est déployé via GitHub et Coolify sur le VPS Ubuntu ; Neon est configuré et son schéma SaaS est présent. Le pipeline et le journal sont vides.
- Le domaine `doublestructure.webmodernseo.co` présente un certificat TLS auto-signé dans les vérifications du worker. Les clients Python le rejettent ; la connexion worker-SaaS n'est donc pas validée.
- Le worker Python MT5 n'est pas déployé sur ce VPS Ubuntu. Le worker actuel requiert Windows et un terminal MT5 actif ; l'essai Ubuntu/Wine reste expérimental.
- La file d'ordres semi-automatique existe côté SaaS, mais aucun ordre n'atteindra MT5 tant que le certificat public et le worker compatible ne sont pas opérationnels. Les données de trading ne sont pas encore synchronisées depuis MT5.

Vision produit : **un SaaS en ligne (Coolify + Neon) simple, épuré et discipliné qui applique exactement tout ce qui est en place dans Notion — en automatique** — avec suivi hebdomadaire guidé par **Gmail** jusqu'à la prise de **2 opportunités concrètes maximum par semaine** sur **MetaTrader 5 (MT5)**.

---

## 1. Principe directeur (Simple, En ligne & Anti-Overtrading)

| Version | Objectif | Niveau d'automatisation |
| :--- | :--- | :--- |
| **V1 (En cours)** | **Scanner MT5 (toutes les X h, X ≥ 0,5h) + Alertes Gmail + Pilote 25 000 € + Suivi max 2 trades/semaine + Journal Web en ligne** | Le SaaS analyse, envoie le briefing du dimanche soir par Gmail, suit les setups jusqu'à validation de **2 trades/semaine max**, puis bascule en focus Trade Management. Le trader exécute sur MT5 et clique « J'ai pris ce trade ». |
| **V2 (Semi-auto)** | **Exécution 1-clic vers MT5 + suivi Trade Management** | Le trader valide l'alerte en 1 clic → le SaaS envoie l'ordre (SL/TP/Lot) sur MT5 démo et journalise tout automatiquement. |
| **V3 (Robot auto)** | **Exécution 100 % automatique avec garde-fous stricts** | Activé uniquement après 100+ trades validés en démo et backtest robuste (kill-switch matériel `2 % / 4 % / 12 % / −50 %`). |

### Règle cœur V1 : Quota hebdomadaire de 2 opportunités concrètes
- **Dimanche soir** : email **Gmail** de briefing avec les meilleures opportunités concrètes de la semaine (`M30 / H1 / H2` prioritaires, max `H4`) + calendrier économique majeur.
- **Lundi → Vendredi (`8h–21h` Paris, toutes les `X` heures avec `X ≥ 0,5h`)** : le SaaS suit les setups actifs et envoie des alertes **Gmail** ciblées jusqu'à ce que le trader ait **validé et pris 2 positions dans la semaine (`2/2`)**.
- **Une fois `2/2` atteint** : arrêt automatique des alertes de nouvelles opportunités jusqu'au dimanche soir suivant — le SaaS passe en **mode Focus Trade Management** sur les positions ouvertes.

---

## 2. Pourquoi MetaTrader 5 (MT5) est un avantage énorme
Avec **MT5** et le package Python officiel **`MetaTrader5`** :
- **Données marché 100 % gratuites et réelles** : bougies `M30`, `H1`, `H2`, `H4` des 28 paires directement depuis ton courtier démo (aucun abonnement API payant, aucun quota TradingView Gratuit).
- **Spreads et Swaps réels** : le SaaS lit directement le spread en cours et les swaps acheteur/vendeur de ton courtier (filtre automatique pour la priorité entre setups concurrents).
- **Même pont pour V1, V2 et V3** : le connecteur MT5 lit les cours en V1, exécute en 1 clic en V2, et peut automatiser en V3.

---

## 3. Architecture Technique (Monorepo `saas/`)

```text
saas/
├── ARCHITECTURE.md            # Ce document
├── README.md                  # Guide de démarrage rapide
├── apps/
│   └── web/                   # Next.js (App Router) + Tailwind CSS (design sobre Apple/Stripe)
│       ├── Pilote 25 000 €    # Plafonds 1%/2%/4%/12%, Drawdown & Profit Management automatiques
│       ├── Pipeline           # Top opportunités (Surveillance / Construction / Rejeté) avec conditions SI… alors…
│       ├── Journal            # Historique des trades, captures, checklist 12 points
│       └── Statistiques       # Rollups automatiques par paire, UT, jour, heure, structure, entrée
│
└── services/
    ├── mt5-scanner/           # Worker Python (MetaTrader5 + pandas)
    │   ├── Flux 28 FX         # Lecture M30, H1, H2 (prioritaires) + H4 toutes les X heures (X ≥ 0,5h, 8h–21h Paris)
    │   ├── Moteur DS          # Détection Structure 1 (Dow), Structure 2, EMA 100, Ratio ≥ 2,5
    │   ├── Filtre News        # Calendrier économique (NFP, CPI, PPI, FOMC, BCE, BoE, BoJ, chômage)
    │   └── Calculateur Lot    # Calcul exact du lot MT5 selon le SL en pips et le palier Drawdown actif
    │
    ├── alerts/                # Notifications Gmail (SMTP App Password) — Briefing dimanche + suivi jusqu'à 2 trades/semaine
    │   └── Format fiche       # Paire, UT, Sens, Condition, Entrée, SL, TP, Ratio, Lot conseillé, News
    │
    └── execution-bot/         # (V2/V3) Exécution MT5 sécurisée + Trade Management + Kill-Switch
```

### Stack recommandée (léger, moderne, gratuit pour démarrer)
- **Frontend & API** : **Next.js** (TypeScript, Tailwind CSS) déployé sur **Coolify**.
- **Base de données** : **PostgreSQL (Neon)** — stocke `accounts`, `opportunities` (Pipeline), `trades` (Journal), `alerts`, `risk_state` (palier Drawdown / sommet Profit mensuel).
- **Worker MT5 (Python)** : tourne localement sur le PC Windows à côté de MT5 (ou sur un petit VPS Windows MT5) et pousse les opportunités + prix + statut du compte vers l'API du SaaS.
- **Alertes** : **Gmail (SMTP + Mot de passe d'application)** — 100 % gratuit, natif sur mobile et desktop, zéro application tierce.

---

## 4. Modèle de données minimal (Postgres)

1. **`accounts`** : `id`, `name` (`Démo MT5 25 000 €`), `initial_balance` (`25000`), `current_balance`, `base_risk_pct` (`1.0`), `dd_tier_pct` (`1.0 | 0.7 | 0.5 | 0.4`), `loss_streak`, `win_streak`, `monthly_peak_pct`, `monthly_locked` (`bool`).
2. **`opportunities` (Pipeline)** : `id`, `pair`, `timeframe` (`M30 | H1 | H2 | H4`), `direction` (`BUY | SELL`), `phase` (`CONSTRUCTION | SURVEILLANCE | ACTIVE | CLOSED | REJECTED`), `foundation` (`DETACHED | TWO_IN_ONE`), `s1_summary`, `s2_summary`, `psych_zone`, `trigger_condition`, `entry_price`, `sl_price`, `tp_price`, `estimated_rr`, `ema100_value`, `swap_favorability`, `management_zones`, `news_warning`, `recommended_lot`, `updated_at`.
3. **`trades` (Journal)** : `id`, `opportunity_id`, `pair`, `timeframe`, `direction`, `entry_type` (`BREAKOUT | PULLBACK`), `foundation`, `s2_type`, `risk_pct`, `lot_size`, `entry_price`, `sl_price`, `tp_price`, `exit_price`, `result_r` (`FLOAT`, ex. `2.65`, `0`, `-0.5`, `-1`), `result_pct`, `status` (`OPEN | TP | GAIN | BE | SL`), `plan_respected` (`bool`), `swap_cost`, `opened_at`, `closed_at`, `notes`.

---

## 5. Exemple d'email Gmail V1 (alerte opportunité)

> **Objet** : `[DS · VENTE] USD/CAD M30 — Ratio 2.60 R · Lot 0.52 (Quota semaine : 0/2)`
>
> **Paire** : `USD/CAD` · **UT** : `M30` *(Prioritaire)* · **Fondation** : Structure détachée
> **Condition** : Clôture franche M30 **< `1.4390`** (sous zone `1.4400–1.4408` + EMA 100 `1.4408`)
> **Niveaux** : Entrée `1.4390` · SL `1.4458` (`68 pips`) · TP `1.4235` · **Ratio : `2.60 R`**
> **Money Management** : Palier `1 % (250 €)` → **Lot MT5 conseillé : `0.52`**
> **Zones de management** : `1.4350` → `1.4330` → `1.4300`
> **Vigilance** : Annonce USD Ventes au détail à 14h30 · Swap vendeur : Neutre

---

## 6. Garde-fous obligatoires avant V3 (Robot 100 % auto)
1. **Kill-switch matériel** : blocage automatique des nouveaux ordres si perte jour ≥ `2 %`, semaine ≥ `4 %`, mois ≥ `12 %`, ou capital ≤ `50 %` (`12 500 €`).
2. **Filtre Profit Management** : arrêt automatique du mois si le profit mensuel retombe au plancher (`+4%→+1%`, `+7%→+4%`, `+10%→+7%`).
3. **Filtre Spread & Rollover** : blocage si le spread dépasse le seuil normal de la paire ou hors fenêtre `8h00–21h00` Paris (et mois de mars).
4. **Filtre Corrélation** : maximum 1 position ouverte simultanée par devise majeure exposée (ou budget cumulé non-BE ≤ plafond).
5. **Validation démo obligatoire** : minimum 100 trades enregistrés en V1/V2 démo avant toute activation du mode V3.
