# SaaS Double Structure

Application web + worker **MetaTrader 5 (MT5)** automatisant la stratégie **Double Structure** (remplace la saisie manuelle Notion et contourne les limites de TradingView Basique).

## Objectif V1 (Simple & Efficace)
- **Worker Python MT5** : scanne les **28 paires Forex** sur **`M30 / H1 / H2`** (prioritaires) et `H4` entre `8h` et `21h` Paris, lit les vrais spreads/swaps et vérifie le calendrier économique.
- **Alertes Telegram** : envoie uniquement les setups concrets prêts à décider avec la condition exacte (`SI… alors…`), le SL, le TP, le ratio ≥ `2,5` et le **lot MT5 exact** calculé selon le palier Drawdown actif.
- **Dashboard Web** : Pilote `25 000 €` (Drawdown & Profit Management automatiques), Pipeline des opportunités, Journal de trades et Statistiques automatiques.

Lire [`ARCHITECTURE.md`](ARCHITECTURE.md) pour la spécification complète (V1 → V2 Semi-auto 1-clic → V3 Robot auto sécurisé).
