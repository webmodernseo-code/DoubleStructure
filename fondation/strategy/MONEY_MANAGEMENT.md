# Money Management — Compte Démo 25 000 € (Swing Trading)

---

## 1. Plafonds de risque (Base 25 000 €)

| Limite | Pourcentage | Montant (25 000 €) | Règle d'action |
| --- | ---: | ---: | --- |
| **Par position** | `1,0 %` | `250 €` | Risque fixe calculé selon le SL en pips (jamais de lot fixe) |
| **Quotidien** | `2,0 %` | `500 €` | Arrêt des nouvelles entrées jusqu'au lendemain |
| **Hebdomadaire** | `4,0 %` | `1 000 €` | Arrêt des nouvelles entrées jusqu'au lundi suivant |
| **Mensuel** | `12,0 %` | `3 000 €` | Arrêt du mois + revue complète du journal |
| **Coupe-circuit absolu** | `−50,0 %` | `12 500 €` | Arrêt total, retrait du capital (en réel), remise en question de la méthode |

> **Exposition cumulée** : chaque position ouverte non sécurisée à Break-Even (BE) consomme `1 %` de ton budget de risque disponible. Dès qu'une position est sécurisée à BE, ce `1 %` est libéré.

---

## 2. Drawdown Management (en cas de série perdante)

| Série de pertes consécutives | Nouveau risque / trade | Montant (25 000 €) |
| --- | ---: | ---: |
| Normal (0 à 2 pertes) | `1,0 %` | `250 €` |
| **3 pertes consécutives** | `0,7 %` | `175 €` |
| **6 pertes consécutives** | `0,5 %` | `125 €` |
| **9 pertes consécutives** | `0,4 %` *(plancher absolu)* | `100 €` |

- **Remontée** : **+1 palier tous les 2 trades gagnants consécutifs** (`0,4 % → 0,5 % → 0,7 % → 1,0 %`).
- **Interdit** : ne jamais descendre en dessous de `0,4 %` (sinon la remontée devient trop lente).

---

## 3. Profit Management (mensuel — protéger ses gains)

| Sommet de profit atteint sur le mois | Plancher d'arrêt du mois | Gain mensuel sécurisé (25 000 €) |
| --- | ---: | ---: |
| **+4 %** (`+1 000 €`) | Retour à **+1 %** | `+250 €` |
| **+7 %** (`+1 750 €`) | Retour à **+4 %** | `+1 000 €` |
| **+10 %** (`+2 500 €`) | Retour à **+7 %** | `+1 750 €` |

*(Toujours 3 R de marge sous le sommet mensuel ; si le plancher est touché, arrêt du trading jusqu'au 1er du mois suivant.)*

---

## 4. Calcul de la taille de lot & Saisie du Ratio dans Notion

### Taille de lot
Toujours utiliser un calculateur de lot avec :
- Capital : `25 000 €`
- Risque : palier actuel (`1 %`, `0,7 %`, `0,5 %` ou `0,4 %`)
- Distance SL en pips (mesurée sur TradingView)
- Paire tradée

### Calcul du Ratio (`Profit : Ratio Gains / Pertes`)
$$\text{Ratio (R)} = \frac{\text{Gain ou Perte (en € ou en pips)}}{\text{Risque initial (en € ou en pips)}}$$

| Issue du trade | `Profit : Ratio Gains / Pertes` | `Pourcentage du capital Gagné` *(base 1 %)* | `Pourcentage du capital Gagné` *(palier 0,7 %)* |
| --- | ---: | ---: | ---: |
| `Observation` / `En cours` | *(vide)* | *(vide)* | *(vide)* |
| **Take Profit** (ex. ratio 3,48) | `3.48` | `3.48%` | `2.44%` |
| **Gain sécurisé** avant TP | `1.2` | `1.2%` | `0.84%` |
| **Break-Even (BE)** | `0` | `0%` | `0%` |
| **SL réduit de moitié** | `-0.5` | `-0.5%` | `-0.35%` |
| **Stop Loss plein** | `-1` | `-1%` | `-0.7%` |

> **Important** : toujours mettre le signe `-` pour une perte (`-1`, `-0.5`), car les 9 tableaux statistiques Notion font la **somme** des valeurs.
