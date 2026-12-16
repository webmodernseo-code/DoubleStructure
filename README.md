# Double Structure — Système de Swing Trading Forex (Notion + TradingView Basique + IA)

Dépôt complet et portable pour piloter la stratégie **Double Structure** (Swing Trading Forex, compte démo **25 000 €**, temporalités **M30 / H1 / H2** prioritaires jusqu'à **H4**) avec **TradingView Basique (Gratuit)**, **Notion** et **n'importe quel agent IA**.

---

## Architecture du dépôt

| Fichier | Rôle |
| --- | --- |
| [`AGENTS.md`](AGENTS.md) | Manuel universel pour tout agent IA (contexte, contraintes TradingView gratuit, IDs Notion, format de réponse attendu). |
| [`strategy/DOUBLE_STRUCTURE_RULES.md`](strategy/DOUBLE_STRUCTURE_RULES.md) | Règles complètes de la stratégie Double Structure + liste exhaustive de tout ce qu'il faut éviter. |
| [`strategy/MONEY_MANAGEMENT.md`](strategy/MONEY_MANAGEMENT.md) | Money Management 25 000 €, Drawdown Management, Profit Management, calcul de lot et calcul du ratio R:R. |
| [`strategy/NOTION_SCHEMA.md`](strategy/NOTION_SCHEMA.md) | Structure exacte de l'espace Notion (`Double Structure`, `Pipeline des opportunités`, `DOUBLE STRUCTURE`, `Actifs`). |
| [`tradingview/double_structure_assistant.pine`](tradingview/double_structure_assistant.pine) | Indicateur & Scanner 28 paires Forex tout-en-un (Pine Script v6), conçu pour tenir dans **1 seul slot** sur TradingView Basique. |
| [`tradingview/TRADINGVIEW_BASIC_GUIDE.md`](tradingview/TRADINGVIEW_BASIC_GUIDE.md) | Guide d'installation et d'utilisation optimisé pour le plan **TradingView Gratuit (2 indicateurs max)**. |
| [`prompts/WEEKLY_SCAN_PROMPT.md`](prompts/WEEKLY_SCAN_PROMPT.md) | Prompt prêt à copier-coller dans n'importe quel agent IA pour lancer le scan hebdomadaire et remplir le pipeline Notion. |
| [`prompts/LOG_TRADE_PROMPT.md`](prompts/LOG_TRADE_PROMPT.md) | Prompt prêt à copier-coller pour enregistrer un trade dans Notion et recalculer le Drawdown / Profit Management. |

---

## Démarrage rapide (avec n'importe quel agent IA)
1. Donne accès à ce dépôt (ou copie `AGENTS.md`) à ton agent IA.
2. Si l'agent a accès à **Notion (MCP)** et au **navigateur (TradingView)**, utilise les prompts dans [`prompts/`](prompts/).
3. Sur **TradingView Basique**, installe [`tradingview/double_structure_assistant.pine`](tradingview/double_structure_assistant.pine) dans le Pine Editor (1 seul slot d'indicateur utilisé : il contient déjà l'EMA 100, les pivots Dow, les chiffres ronds, la checklist et le scanner 28 paires).
