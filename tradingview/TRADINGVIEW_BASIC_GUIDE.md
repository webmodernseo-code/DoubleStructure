# Guide TradingView Basique (Gratuit) — Double Structure

Ce guide est spécialement adapté aux limites du **plan TradingView Basique (Gratuit)** afin de tirer 100 % de la stratégie sans payer d'abonnement.

---

## 1. Gérer la limite de 2 indicateurs par graphique
Sur TradingView Gratuit, tu ne peux afficher que **2 indicateurs simultanément** :
- **Indicateur 1 (obligatoire)** : `Double Structure — Assistant & Scanner 28 Paires` (`tradingview/double_structure_assistant.pine`).
  - Il inclut déjà l'**EMA 100** (inutile donc d'ajouter un 2e indicateur EMA séparé !).
  - Il affiche les **pivots Dow**, les **chiffres ronds majeurs**, la **checklist en bas à droite** (avec priorité `M30 / H1 / H2`) et le **scanner des 28 paires Forex** en haut à droite.
- **Indicateur 2 (libre)** : recommande d'y placer **`Economic Calendar Events`** (par `jdehorty`) pour voir directement les annonces NFP / CPI / FOMC / BCE / BoJ sur le graphique, ou de le laisser libre pour un contrôle ponctuel.

---

## 2. Installation / Mise à jour du script
1. Ouvre un graphique Forex sur TradingView (ex. `OANDA:EURUSD` ou `CAPITALCOM:EURUSD`) en **H1**, **M30** ou **H2**.
2. Ouvre l'onglet **Pine Editor** en bas de l'écran.
3. Copie l'intégralité du fichier `tradingview/double_structure_assistant.pine`, colle-le dans l'éditeur, clique sur **Enregistrer** puis **Ajouter au graphique**.
4. Dans les paramètres de l'indicateur (roue crantée) :
   - **Préfixe courtier** : laisse `OANDA:` (très complet sur les 28 paires) ou mets `CAPITALCOM:` si tu veux coller à ton courtier démo.
   - **Unité de temps du scanner** : laisse vide pour scanner sur l'UT du graphique actif (passe simplement de `M30` → `H1` → `H2` pour scanner les 3 UT prioritaires en 15 secondes !).

---

## 3. Organiser ta Watchlist & tes Alertes gratuites
1. Organise ta watchlist en **4 sections** :
   - `1. Construction`
   - `2. Surveillance`
   - `3. En cours`
   - `4. Clôture`
2. Comme le plan gratuit limite le nombre d'alertes actives, **ne pose tes alertes que sur les 1 à 3 paires en `Surveillance` (niveau de cassure) et sur tes trades `En cours` (prochaine zone de management)**.
3. Dès qu'un trade se clôture : enregistre-le dans Notion (`DOUBLE STRUCTURE`), supprime l'alerte libérée et replace la paire dans sa liste d'origine.
