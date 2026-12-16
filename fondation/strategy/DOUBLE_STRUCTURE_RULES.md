# Stratégie Double Structure — Règles Complètes & Interdits

Référentiel opérationnel de la stratégie **Double Structure** en Swing Trading Forex (compte démo 25 000 €).

---

## 1. Cadre de la stratégie

| Paramètre | Règle |
| --- | --- |
| **Marché** | 28 paires Forex majeures et mineures (pas de paires exotiques) |
| **Temporalités** | **M30, H1, H2 en priorité** — jusqu'à **H4 maximum** (jamais M15, jamais D1) |
| **Multi-Time-Frame (MTF)** | **Interdit** (ne pas filtrer par tendance de fond, ne pas descendre d'UT en gestion) |
| **Indicateur unique** | **EMA 100** (achat au-dessus, vente en dessous) |
| **Horaires d'entrée** | Lundi à Vendredi, **8h00 à 21h00** (Europe/Paris, 21h exclue) |
| **Mois exclus** | **Mars** (exclu par la méthode d'origine) |
| **Ratio R:R minimum** | **≥ 2,5** obligatoire |
| **Clôtures partielles** | **Non** (non testées dans la méthode) |

---

## 2. Identification technique

### Structure 1 — Tendance réelle (Théorie de Dow)
- Succession claire de sommets et creux de plus en plus bas (tendance baissière → recherche d'achat) ou de plus en plus hauts (tendance haussière → recherche de vente), avec de vrais retracements.
- **Test anti-impulsion** : si le mouvement est vertical et que tu n'arrives pas à tracer de zones psychologiques intermédiaires, ce n'est pas une Structure 1 valide.

### Structure 2 — Consolidation ou retournement (70 % de la validité)
- Pause, consolidation horizontale ou figure de retournement (Double Top/Bottom, ETE / ETE inversée) suffisamment développée **en hauteur et en durée** par rapport à Structure 1 (souvent plusieurs jours en swing).
- Visuellement, l'**EMA 100 s'aplatit à l'intérieur de Structure 2** juste avant la cassure.

### Les 2 fondations
1. **Structure détachée** *(52 % des profits)* : Structure 2 casse la ligne de tendance de Structure 1 et évolue en dehors.
2. **Structure Two in One (2 en 1)** *(48 % des profits)* : Structure 2 se forme à l'intérieur de la ligne de tendance de Structure 1 → **obligatoire d'attendre la cassure de la ligne de tendance ET de la zone psychologique**.

### Zone psychologique
- Tracée en bande fine incluant **corps + mèches** (ou corps seuls s'il n'y a pas de mèches). **Jamais uniquement sur des mèches.**

---

## 3. Exécution (Checklist 12 points)
1. Paire Forex majeure ou mineure (jamais exotique), hors mars.
2. UT entre M30 et H4 (**M30 / H1 / H2 prioritaires**), bougies clairement lisibles.
3. Horaire `8h00–21h00` Paris, aucune annonce majeure imminente (**NFP, CPI, PPI, FOMC, taux d'intérêt, chômage**).
4. Structure 1 : vraie tendance selon Dow (pas une impulsion).
5. Structure 2 : consolidation / retournement bien développé.
6. Zone psychologique pertinente (corps + mèches, impacts multiples).
7. Si *Two in One* : ligne de tendance de Structure 1 cassée.
8. **Clôture franche** (60 % des profits, prioritaire) suffisamment éloignée de la zone — pas de doji, pas de réintégration — ou **vrai pullback confirmé** (40 %). Utiliser un **minuteur 2–3 min avant clôture** pour éviter l'impulsivité.
9. Prix du bon côté de l'**EMA 100** ; **SL de l'autre côté de l'EMA 100**, derrière le dernier creux/sommet Dow (ou extrême du pullback) avec marge de sécurité.
10. **TP** placé sur la **zone** de départ de Structure 1 ; **Ratio R:R ≥ 2,5** sans rapprocher artificiellement le SL.
11. Aucun rejet déjà validé sur la 1re zone psychologique intermédiaire.
12. Taille de lot calculée au pip près selon le palier de risque actuel.

### Priorité en cas de setups concurrents (ou paires corrélées)
1. **Consolidation** > Figure de retournement
2. **Cassure directe** > Pullback
3. **Swap favorable** (attention : triple swap le mercredi soir)

---

## 4. Trade Management
- Tracer uniquement les **zones psychologiques intermédiaires les plus pertinentes** (hauts/bas de structure, chiffres ronds respectés) + **Objectif théorique** de Structure 2 (report de hauteur) + poser les **alertes**.
- **Déplacement du SL** : uniquement sur justification technique (nouveau pivot Dow ou zone psychologique validée) avec marge. Ne jamais coller le SL à une zone défendue par le camp adverse.
- **Figure de retournement sur zone intermédiaire** : projeter son objectif théorique → sécuriser uniquement si cet objectif menace le SL ou une grande partie du gain latent ; sinon ignorer.
- **Annonce économique sur trade ouvert** : sécuriser sur un niveau technique propre si possible, sinon **ne rien faire**.
- **Ne jamais descendre d'unité de temps** pour gérer le trade.

---

## 5. Tout ce qu'il faut ÉVITER (Interdits absolus)
- Trader des **paires exotiques**, entrer entre **21h et 8h**, ou entrer en **mars**.
- Entrer avant une annonce majeure (NFP, CPI, PPI, FOMC, taux, chômage) ou arriver en retard sur la clôture (coût de spread ~0,3 R/trade).
- Confondre une **impulsion verticale** avec une tendance Dow.
- Prendre une **Structure 2 trop courte/petite** ou tracer une zone uniquement sur des mèches.
- En *Two in One*, entrer avant la cassure de la ligne de tendance.
- Faire du **MTF** ou descendre d'UT pendant le trade management.
- Entrer avant clôture, sur un **doji**, trop proche de la zone, ou après une **réintégration** de la zone.
- Entrer si le prix a déjà rebondi sur la 1re zone psychologique intermédiaire.
- Ignorer l'**EMA 100** (entrée ou SL du mauvais côté).
- Accepter un ratio **< 2,5** ou réduire artificiellement le SL.
- Faire des **clôtures partielles**.
- Utiliser un **lot fixe**, varier le risque au feeling, ignorer le **Profit Management** ou descendre sous **0,4 %** en Drawdown Management.
- Passer en réel ou Prop Firm avant d'être rentable en démo avec 100 % de respect du plan.
