# Worker Python MT5 — Double Structure Scanner

Ce worker tourne sur ton PC Windows à côté de **MetaTrader 5** (compte démo) et envoie automatiquement les opportunités détectées + les vraies bougies OHLC vers ton SaaS en ligne.

## Installation (Windows)
```powershell
cd "C:\Projet web\Double structure\saas\services\mt5-scanner"
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
```

Renseigne dans `.env` :
- `SAAS_API_URL` : l'URL Vercel de ton SaaS
- `SCANNER_API_KEY` : la même clé que dans les variables d'environnement Vercel

## Lancement
1. Ouvre **MetaTrader 5** connecté sur ton compte démo.
2. Lance :
```powershell
python scanner.py
```

Le worker lit automatiquement ton intervalle de scan `X` (en heures, `≥ 0,5h`) depuis les Paramètres de ton SaaS, scanne les 28 paires sur `M30 / H1 / H2 / H4` entre `8h` et `21h` Paris, et déclenche le **briefing du dimanche soir** via Resend.
