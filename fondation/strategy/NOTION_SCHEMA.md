# Schéma Notion — Espace `Double Structure`

Référence exacte des identifiants et colonnes Notion pour permettre à n'importe quel agent IA équipé du serveur MCP Notion de lire et mettre à jour le journal sans erreur.

---

## 1. Identifiants principaux
- **Workspace** : `Prosper (perfection)` — ID : `3a5c05ba-2e8e-4e9c-8c61-fd5b22d0d5ce`
- **Page racine (`Double Structure`)** : `2a574198-d56d-8176-b02f-d0c105bde350`
- **Template de trade (`TRADE`)** : `2a574198-d56d-81b3-9c58-c47ff5f1b189`

---

## 2. Base `Pipeline des opportunités` (préparation & décision)
- **Database ID** : `43774198-d56d-8166-a331-fbbb1c39a29b`
- **Data Source URL** : `collection://43774198-d56d-81d7-a794-000b81214629`

| Colonne | Type | Valeurs / Usage |
| --- | --- | --- |
| `Paire` | Title | Ex. `USD/CAD` |
| `Phase` | Status | `Construction`, `Surveillance`, `En cours`, `Clôturé`, `Rejeté` |
| `Sens` | Select | `Achat`, `Vente` |
| `Unité de temps` | Select | `M30`, `H1`, `H2`, `H4` *(M30/H1/H2 prioritaires)* |
| `Fondation` | Select | `Structure détachée`, `Two in One` |
| `Structure 1` | Text | Dates, prix début → fin, pivots Dow |
| `Structure 2` | Text | Type (consolidation, double top/bottom, ETE…), dates, haut/bas |
| `Zone psychologique` | Text | Bande de prix + nombre d'impacts |
| `Condition de déclenchement` | Text | Format exact : `SI [bougie UT clôture sous/au-dessus X] → [action] ; SINON avorter.` |
| `Entrée (prix)` | Number | Prix théorique de déclenchement |
| `Stop loss` | Number | Niveau SL Dow + marge (derrière EMA 100) |
| `Take profit` | Number | Zone de départ de Structure 1 |
| `Ratio estimé` | Number | R:R estimé (minimum `2.5`) |
| `EMA 100` | Text | Niveau EMA 100 et côté du prix |
| `Indicateurs` | Text | Notes techniques (en tenant compte du plan TradingView gratuit) |
| `Zones de management` | Text | Zones intermédiaires & chiffres ronds |
| `Commentaire` | Text | Annonces économiques, corrélations, verdict |
| `Alerte posée` | Checkbox | `__YES__` / `__NO__` |
| `Date d'analyse` | Date | `date:Date d'analyse:start` (`YYYY-MM-DD`) |

---

## 3. Base `DOUBLE STRUCTURE` (journal d'exécution)
- **Database ID** : `2a574198-d56d-812a-ac47-d80e7913014b`
- **Data Source URL** : `collection://2a574198-d56d-8152-b845-000b4ee86e38`

| Colonne | Type | Détails |
| --- | --- | --- |
| `Actif financier` | Title | Nom du trade (ex. `USD/CAD · Vente M30`) |
| `Actif` | Relation | Vers `collection://2a574198-d56d-81e3-afcf-000bec9759f8` (`Actifs 🔑`) |
| `Unité de temps` | Relation | Vers `collection://2a574198-d56d-819f-9bc6-000b39e86543` |
| ` Structure 📊 ` | Relation | Vers `collection://2a574198-d56d-81fd-a810-000b516e51ab` *(attention aux espaces dans le nom)* |
| `Structure 2 📊 ` | Relation | Vers `collection://2a574198-d56d-8157-819b-000b1aae8e0d` |
| `Construction 👽` | Relation | Vers `collection://2a574198-d56d-818a-a95e-000bc540f72d` |
| `Ordre ☑️` | Relation | Vers `collection://2a574198-d56d-8149-80c9-000be71b9599` |
| `Jours Semaine` / `Mois` / `Heure ` | Relations | Bases statistiques liées |
| `Type d'entrée` | Select | `Cassure directe`, `Pullback` |
| `Risque engagé` | Select | `1% (250 €)`, `0.7% (175 €)`, `0.5% (125 €)`, `0.4% (100 €)` |
| `Respect du plan` | Select | `Conforme`, `Hors plan` |
| `Swap` | Select | `Positif`, `Neutre`, `Négatif` |
| `Résultat` | Status | `Observation`, `En cours`, `Take profit`, `Gains`, `Stop loss` |
| `Profit : Ratio Gains / Pertes` | Number | Résultat en R (`3.48`, `0`, `-0.5`, `-1`) — agrégé en **somme** |
| `Pourcentage du capital Gagné` | Number (%) | Impact réel sur le compte — agrégé en **somme** |
| `Date` | Date | `date:Date:start` |
