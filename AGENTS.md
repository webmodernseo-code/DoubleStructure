# AGENTS.md — Guide Universel pour Agent IA (Double Structure : Fondation + SaaS)

Ce document permet à **n'importe quel agent IA** (Antigravity, Claude, ChatGPT, Cursor, Gemini, Codex, etc.) de reprendre immédiatement :
1. **`fondation/`** — La stratégie Swing Trading Forex **Double Structure**, le journal Notion, le script TradingView Basique et les scans hebdomadaires.
2. **`saas/`** — Le projet **SaaS Double Structure (MT5 + Alertes Telegram + Dashboard Web)** qui automatise le tout (V1 Alertes + Journal → V2 Semi-auto 1-clic MT5 → V3 Robot auto sécurisé).

---

## 1. Profil Trader & Contexte Actuel
- **Style** : Swing Trading Forex (compte **démo 25 000 €** sur **MetaTrader 5 — MT5**).
- **Marché** : Les **28 paires Forex** majeures et mineures (jamais de paires exotiques). *(Note : la base Notion `Actifs` conserve aussi `XAU/USD`, `OIL/CRU`, `GBP/EUR` et `JPY/USD` à la demande du trader).*
- **Unités de temps** : **M30 à H4 maximum**, avec **priorité sur `M30`, `H1` et `H2`** (`H3` et `H4` uniquement si plus lisibles). **Aucun Multi-Time-Frame (MTF)**.
- **Horaires d'entrée** : Lundi à Vendredi, **8h00 à 21h00 (Europe/Paris, 21h exclue)**. **Mois de mars exclu** par la méthode d'origine.
- **TradingView** : **Plan Basique (Gratuit)** — **2 indicateurs max** par graphique et alertes limitées.

---

## 2. Contraintes TradingView Basique (Gratuit) — OBLIGATOIRES
1. **Maximum 2 indicateurs actifs par graphique** :
   - **Slot 1** : `Double Structure — Assistant & Scanner 28 Paires` (`fondation/tradingview/double_structure_assistant.pine`), qui inclut déjà l'EMA 100 + pivots Dow + chiffres ronds + checklist `M30/H1/H2` + scanner 28 paires.
   - **Slot 2** : libre (ex. `Economic Calendar Events` de `jdehorty`) — ne jamais ajouter une EMA 100 séparée.
2. **Alertes limitées** : réserver les alertes aux 1–3 paires en `Surveillance` ou `En cours`.
3. **Ne jamais passer d'ordre ni modifier le layout** sans confirmation explicite du trader.

---

## 3. Règles Non-Négociables de la Stratégie
Détails complets dans `fondation/strategy/DOUBLE_STRUCTURE_RULES.md` et `fondation/strategy/MONEY_MANAGEMENT.md` :
- **Structure 1** : vraie tendance Dow (pas une impulsion verticale).
- **Structure 2** (70 % de la validité) : consolidation ou retournement développé en hauteur et durée.
- **Fondations** : *Structure détachée* ou *Two in One* (en *Two in One*, cassure obligatoire de la ligne de tendance + zone psychologique).
- **Zone psychologique** : corps + mèches (jamais mèches seules).
- **EMA 100** : achat au-dessus, vente en dessous ; SL toujours de l'autre côté de l'EMA 100.
- **Ratio R:R** : **≥ 2,5 obligatoire** (TP = début Structure 1, SL = derrière dernier pivot Dow avec marge).
- **Money Management (25 000 €)** : `1 % / trade (250 €)` · `2 % / jour (500 €)` · `4 % / semaine (1 000 €)` · `12 % / mois (3 000 €)` · Coupe-circuit `−50 % (12 500 €)`.
  - **Drawdown Management** : 3 pertes → `0,7 %` (175 €) · 6 pertes → `0,5 %` (125 €) · 9 pertes → `0,4 %` (100 €). Remontée : +1 palier tous les 2 gains consécutifs.
  - **Profit Management** : `+4 % → +1 %` · `+7 % → +4 %` · `+10 % → +7 %`.

---

## 4. Références Notion (Workspace `Prosper (perfection)`)
Schéma complet dans `fondation/strategy/NOTION_SCHEMA.md`.
- **Workspace ID** : `3a5c05ba-2e8e-4e9c-8c61-fd5b22d0d5ce`
- **Page principale (`Double Structure`)** : `2a574198-d56d-8176-b02f-d0c105bde350`
- **Base Journal (`DOUBLE STRUCTURE`)** : `collection://2a574198-d56d-8152-b845-000b4ee86e38`
- **Base Pipeline (`Pipeline des opportunités`)** : `collection://43774198-d56d-81d7-a794-000b81214629`
- **Base Actifs (`Actifs 🔑`)** : `collection://2a574198-d56d-81e3-afcf-000bec9759f8`

---

## 5. Feuille de route SaaS (`saas/ARCHITECTURE.md`)
- **V1** : Worker Python **MT5** (scan 28 FX toutes les `X` h ≥ `0,5h` sur `M30/H1/H2/H4` + spreads/swaps réels + calendrier éco) + **Alertes Gmail** (briefing dimanche soir + suivi jusqu'à **2 opportunités prises max/semaine**) + **Dashboard Web en ligne (Vercel + Neon)** (Pilote 25 000 €, Pipeline, Journal, Stats).
- **V2** : Exécution semi-automatique 1-clic vers **MT5 démo**.
- **V3** : Robot 100 % automatique avec kill-switch matériel (uniquement après 100+ trades validés en démo).

## 6. Reprise urgente — comptes MT5 multiples

Le trader demande plusieurs connexions MT5 gérées depuis le tableau : ajouter/tester des comptes, choisir un compte de référence pour les scans, puis choisir et confirmer un compte cible pour chaque ordre. **Les ordres restent exclusivement manuels** : aucun compte ajouté ou scan ne doit ouvrir une position automatiquement.

Le brief d'implémentation, les garde-fous techniques et l'état d'avancement sont dans [`saas/MT5_MULTI_ACCOUNT_HANDOFF.md`](saas/MT5_MULTI_ACCOUNT_HANDOFF.md). Le prochain agent doit le lire avant de modifier le worker ou l'API d'ordres. Aucun mot de passe MT5 ne doit être recopié dans ce fichier, dans Git ou dans les logs.
