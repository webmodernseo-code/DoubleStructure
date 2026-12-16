# AGENTS.md — Guide Universel pour Agent IA (Double Structure)

Ce document permet à **n'importe quel agent IA** (Antigravity, Claude, ChatGPT, Cursor, Gemini, Codex, etc.) de reprendre immédiatement le suivi, l'analyse et la journalisation de la stratégie **Double Structure** de Jean-Prosper.

---

## 1. Profil Trader & Contexte Actuel
- **Style** : Swing Trading Forex (compte **démo 25 000 €**).
- **Marché** : Les **28 paires Forex** majeures et mineures (jamais de paires exotiques). *(Note : la base Notion `Actifs` conserve aussi `XAU/USD`, `OIL/CRU`, `GBP/EUR` et `JPY/USD` à la demande du trader, mais le scanner et la stratégie cœur portent sur les 28 paires Forex).*
- **Unités de temps** : **M30 à H4 maximum**, avec **priorité sur `M30`, `H1` et `H2`** (`H3` et `H4` uniquement si plus lisibles). **Aucun Multi-Time-Frame (MTF)** : ne jamais filtrer par la tendance de fond supérieure et ne jamais descendre d'UT pendant le trade management.
- **Horaires d'entrée** : Lundi à Vendredi, **8h00 à 21h00 (Europe/Paris, 21h exclue)**. **Mois de mars exclu** par la stratégie d'origine.
- **Courtier / Flux TradingView** : **TradingView Basique (Gratuit)** — voir contraintes strictes ci-dessous.

---

## 2. Contraintes TradingView Basique (Gratuit) — OBLIGATOIRES
Tout agent IA qui travaille sur TradingView pour ce projet doit respecter les limites du plan gratuit :
1. **Maximum 2 indicateurs actifs par graphique** :
   - **Slot 1** : `Double Structure — Assistant & Scanner 28 Paires` (`tradingview/double_structure_assistant.pine`), qui regroupe déjà **tout en 1 seul script** (EMA 100 + pivots Dow + chiffres ronds majeurs + checklist `M30/H1/H2` + scanner 28 paires + alertes).
   - **Slot 2** : libre pour `Economic Calendar Events` (par `jdehorty`) ou un indicateur temporaire — ne **pas** ajouter une EMA 100 séparée (elle est déjà incluse dans `DS Assistant`).
2. **Nombre d'alertes limité** : ne poser des alertes que sur les **1 à 3 paires en phase `Surveillance`** ou **`En cours`** (pas d'alertes inutiles sur des paires en `Construction`).
3. **1 graphique par onglet / pas de multi-layout premium** : analyser une paire et une UT à la fois (`M30`, `H1`, `H2`, puis `H4` si besoin).
4. **Ne jamais passer d'ordre ni sauvegarder une modification de layout** sans confirmation explicite du trader.

---

## 3. Règles Non-Négociables de la Stratégie (Résumé)
Voir le détail complet dans `strategy/DOUBLE_STRUCTURE_RULES.md` et `strategy/MONEY_MANAGEMENT.md`.

- **Structure 1** : vraie tendance selon la théorie de Dow (sommets/creux successifs avec retracements — pas une impulsion verticale).
- **Structure 2** (70 % de la validité) : consolidation ou figure de retournement bien développée en hauteur et en durée.
- **Fondations** :
  - *Structure détachée* : S2 casse la ligne de tendance de S1.
  - *Two in One* : S2 reste dans la trendline de S1 → **attendre obligatoirement la cassure de la trendline ET de la zone**.
- **Zone psychologique** : tracée sur **corps + mèches** (jamais mèches seules).
- **EMA 100** : Achat uniquement au-dessus, Vente uniquement en dessous ; **SL toujours de l'autre côté de l'EMA 100**.
- **Entrée** : clôture directionnelle franche et suffisamment éloignée de la zone (pas de doji, pas de réintégration) ou vrai pullback confirmé.
- **Ratio R:R** : **≥ 2,5 obligatoire** (TP = zone de départ de Structure 1 ; SL = derrière dernier creux/sommet Dow avec marge ; **jamais** rapprocher artificiellement le SL).
- **Annonces majeures** : pas d'entrée à proximité de NFP, CPI, PPI, FOMC, chômage, décisions de taux (BCE, Fed, BoE, BoJ, etc.).
- **Money Management (25 000 €)** :
  - Base : **1 % / trade (250 €)** · **2 % / jour (500 €)** · **4 % / semaine (1 000 €)** · **12 % / mois (3 000 €)** · Coupe-circuit **−50 % (12 500 €)**.
  - **Drawdown Management** : 3 pertes → `0,7 %` (175 €) · 6 pertes → `0,5 %` (125 €) · 9 pertes → `0,4 %` (100 €). Remontée : +1 palier tous les 2 gains consécutifs.
  - **Profit Management** : `+4 % → +1 %` · `+7 % → +4 %` · `+10 % → +7 %`.

---

## 4. Références Notion (Workspace `Prosper (perfection)`)
Voir `strategy/NOTION_SCHEMA.md` pour le schéma complet des colonnes.
- **Workspace ID** : `3a5c05ba-2e8e-4e9c-8c61-fd5b22d0d5ce`
- **Page principale (`Double Structure`)** : `2a574198-d56d-8176-b02f-d0c105bde350`
- **Base Journal (`DOUBLE STRUCTURE`)** : `collection://2a574198-d56d-8152-b845-000b4ee86e38`
- **Base Pipeline (`Pipeline des opportunités`)** : `collection://43774198-d56d-81d7-a794-000b81214629`
- **Base Actifs (`Actifs 🔑`)** : `collection://2a574198-d56d-81e3-afcf-000bec9759f8`

---

## 5. Comment un Agent IA doit répondre au Trader
Quand le trader demande un scan ou une analyse d'opportunités :
1. **Toujours donner des cas pratiques concrets** (jamais de généralités vagues) :
   - Paire, **Unité de temps retenue** (`M30`, `H1` ou `H2` en priorité), Sens (`Achat`/`Vente`), Fondation (`Détachée` / `Two in One`).
   - **Condition exacte de déclenchement** au format : *« SI une bougie [UT] clôture franchement au-dessus/sous [PRIX], entre 8h et 21h… → [ACTION] ; SINON avorter. »*
   - Niveaux chiffrés : **Zone psychologique**, **Entrée**, **SL**, **TP**, **Ratio R:R**, **EMA 100**, **Zones de management**, et **Annonces économiques de la semaine**.
2. **Ne retenir que les 3 meilleures opportunités** en `Surveillance` / `Construction`, et placer les setups non conformes (ex. R:R < 2,5) en `Rejeté` avec la raison exacte.
3. **Mettre à jour la base Notion `Pipeline des opportunités`** (ou `DOUBLE STRUCTURE` lors d'une exécution/clôture) en respectant la convention de saisie du ratio (`3.48`, `0`, `-0.5`, `-1`).
