# Double Structure — Fondation + SaaS (MT5 · Notion · TradingView Basique · IA)

Monorepo complet réunissant les **2 piliers** du système de Swing Trading Forex **Double Structure** (compte démo **25 000 €** sur **MT5**, temporalités **`M30 / H1 / H2`** prioritaires jusqu'à **`H4`**) :

1. **`fondation/`** — La méthode complète, le schéma Notion, l'indicateur Pine Script v6 (optimisé pour **TradingView Basique**) et les prompts IA.
2. **`saas/`** — L'architecture du **SaaS Double Structure (MT5 + Alertes Telegram + Dashboard Web)** pour automatiser le scan, les alertes, le journal et le Money/Drawdown Management (V1 → V2 Semi-auto 1-clic → V3 Robot auto).

---

## Structure du dépôt

| Dossier / Fichier | Rôle |
| --- | --- |
| [`AGENTS.md`](AGENTS.md) | Manuel universel pour tout agent IA (Antigravity, Claude, ChatGPT, Cursor, Gemini, Codex). |
| [`fondation/strategy/DOUBLE_STRUCTURE_RULES.md`](fondation/strategy/DOUBLE_STRUCTURE_RULES.md) | Règles complètes Double Structure + liste exhaustive des interdits. |
| [`fondation/strategy/MONEY_MANAGEMENT.md`](fondation/strategy/MONEY_MANAGEMENT.md) | Money Management 25 000 €, Drawdown Management, Profit Management, calcul de lot & ratio. |
| [`fondation/strategy/NOTION_SCHEMA.md`](fondation/strategy/NOTION_SCHEMA.md) | Identifiants et colonnes exactes des bases Notion (`Pipeline`, `DOUBLE STRUCTURE`, `Actifs`). |
| [`fondation/tradingview/double_structure_assistant.pine`](fondation/tradingview/double_structure_assistant.pine) | Indicateur & Scanner 28 FX tout-en-un (Pine Script v6, 1 seul slot TradingView Basique). |
| [`fondation/tradingview/TRADINGVIEW_BASIC_GUIDE.md`](fondation/tradingview/TRADINGVIEW_BASIC_GUIDE.md) | Guide d'utilisation optimisé pour TradingView Gratuit (2 indicateurs max). |
| [`fondation/prompts/`](fondation/prompts/) | Prompts prêts à copier-coller (`WEEKLY_SCAN_PROMPT.md`, `LOG_TRADE_PROMPT.md`). |
| [`fondation/scans/`](fondation/scans/) | Archives des scans hebdomadaires. |
| [`saas/ARCHITECTURE.md`](saas/ARCHITECTURE.md) | Spécification complète du SaaS MT5 (V1 Alertes + Journal → V2 Semi-auto → V3 Robot auto). |
| [`saas/README.md`](saas/README.md) | Présentation rapide du SaaS et démarrage V1. |
