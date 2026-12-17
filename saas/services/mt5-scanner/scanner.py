"""
Double Structure — Worker Python MetaTrader 5 (MT5)
Scanne les 28 paires Forex sur M30, H1, H2 (prioritaires) et H4,
détecte les configurations Double Structure, lit les vrais spreads/swaps MT5,
et synchronise les opportunités + bougies OHLC vers le SaaS en ligne.
"""

import os
import time
from datetime import datetime
from urllib.parse import urlsplit
import pytz
import requests
import pandas as pd
import numpy as np
from dotenv import load_dotenv

try:
    import MetaTrader5 as mt5
except ImportError:
    mt5 = None

load_dotenv()

SAAS_API_URL = os.getenv("SAAS_API_URL", "https://doublestructure.webmodernseo.co").rstrip("/")
SCANNER_API_KEY = os.getenv("SCANNER_API_KEY", "ds-mt5-secret-change-me")
SYMBOL_SUFFIX = os.getenv("MT5_SYMBOL_SUFFIX", "")
MT5_TERMINAL_PATH = os.getenv("MT5_TERMINAL_PATH", "").strip()
MT5_ORDERS_ENABLED = os.getenv("MT5_ORDERS_ENABLED", "false").strip().lower() in {"1", "true", "yes"}
DEFAULT_INTERVAL_HOURS = max(0.5, float(os.getenv("SCAN_INTERVAL_HOURS", "1.0")))
PARIS_TZ = pytz.timezone("Europe/Paris")
_CONFIG_CACHE = None
_CONFIG_CACHE_AT = 0.0

PAIRS_28 = [
    "EUR/USD", "GBP/USD", "AUD/USD", "NZD/USD", "USD/CAD", "USD/CHF", "USD/JPY",
    "EUR/GBP", "EUR/JPY", "EUR/CHF", "EUR/CAD", "EUR/AUD", "EUR/NZD",
    "GBP/JPY", "GBP/CHF", "GBP/CAD", "GBP/AUD", "GBP/NZD",
    "AUD/JPY", "AUD/CHF", "AUD/CAD", "AUD/NZD",
    "NZD/JPY", "NZD/CHF", "NZD/CAD",
    "CAD/JPY", "CAD/CHF", "CHF/JPY",
]

TF_MAP = {}
if mt5 is not None:
    TF_MAP = {
        "M30": mt5.TIMEFRAME_M30,
        "H1": mt5.TIMEFRAME_H1,
        "H2": mt5.TIMEFRAME_H2,
        "H4": mt5.TIMEFRAME_H4,
    }


def validate_worker_connection():
    endpoint = urlsplit(SAAS_API_URL)
    local_http = endpoint.scheme == "http" and endpoint.hostname in {"localhost", "127.0.0.1", "::1"}
    if endpoint.scheme != "https" and not local_http:
        raise RuntimeError("SAAS_API_URL doit utiliser HTTPS (HTTP est permis uniquement en local).")
    if not endpoint.hostname:
        raise RuntimeError("SAAS_API_URL invalide")
    if not SCANNER_API_KEY or SCANNER_API_KEY in {
        "ds-mt5-secret-change-me", "change-this-secret-token", "generate-a-long-random-secret"
    }:
        raise RuntimeError("SCANNER_API_KEY manquante ou valeur exemple non remplacée")


def get_mt5_account_credentials(account_id: int):
    response = requests.get(
        f"{SAAS_API_URL}/api/mt5/accounts/credentials",
        params={"id": int(account_id)},
        headers={"x-scanner-key": SCANNER_API_KEY}, timeout=15,
    )
    response.raise_for_status()
    return response.json()["account"]


def initialize_mt5(account):
    if mt5 is None:
        raise RuntimeError("Le package MetaTrader5 n'est pas installé dans l'environnement du worker.")
    if not account or not str(account.get("login", "")).isdigit() or not account.get("password") or not account.get("server"):
        raise RuntimeError("Les identifiants MT5 de ce compte sont incomplets.")
    args = {"timeout": 90000}
    if MT5_TERMINAL_PATH:
        args["path"] = MT5_TERMINAL_PATH
    args.update({
        "login": int(account["login"]),
        "password": account["password"],
        "server": account["server"],
        "portable": True,
    })
    return mt5.initialize(**args)


def verify_worker_dependencies():
    validate_worker_connection()
    response = requests.get(
        f"{SAAS_API_URL}/api/scanner/config",
        headers={"x-scanner-key": SCANNER_API_KEY}, timeout=15,
    )
    if response.status_code == 401:
        raise RuntimeError("La clé SCANNER_API_KEY ne correspond pas à celle de Coolify (HTTP 401).")
    response.raise_for_status()
    print(f"SaaS accessible ; worker prêt (exécution manuelle activée : {MT5_ORDERS_ENABLED}).")


def is_valid_paris_window(now_paris: datetime) -> bool:
    if now_paris.month == 3:
        return False
    if now_paris.weekday() >= 5:  # Samedi / Dimanche (sauf briefing dimanche soir)
        return False
    return 8 <= now_paris.hour < 21


def get_worker_config(force: bool = False):
    global _CONFIG_CACHE, _CONFIG_CACHE_AT
    validate_worker_connection()
    if not force and _CONFIG_CACHE is not None and time.monotonic() - _CONFIG_CACHE_AT < 60:
        return _CONFIG_CACHE
    response = requests.get(
        f"{SAAS_API_URL}/api/scanner/config",
        headers={"x-scanner-key": SCANNER_API_KEY}, timeout=15,
    )
    response.raise_for_status()
    _CONFIG_CACHE = response.json()
    _CONFIG_CACHE_AT = time.monotonic()
    return _CONFIG_CACHE


def is_matching_mt5_account(account, expected) -> bool:
    return bool(account and expected and str(account.login) == str(expected.get("login"))
                and account.server == expected.get("server"))


def account_mode_name(account):
    if account.trade_mode == mt5.ACCOUNT_TRADE_MODE_DEMO:
        return "demo"
    if account.trade_mode == mt5.ACCOUNT_TRADE_MODE_CONTEST:
        return "contest"
    if account.trade_mode == mt5.ACCOUNT_TRADE_MODE_REAL:
        return "real"
    return None


def process_mt5_account_checks():
    if mt5 is None:
        return
    try:
        response = requests.get(
            f"{SAAS_API_URL}/api/mt5/accounts/worker",
            headers={"x-scanner-key": SCANNER_API_KEY}, timeout=15,
        )
        response.raise_for_status()
        accounts = response.json().get("accounts", [])
    except Exception:
        return

    for expected in accounts:
        result = {"account_id": int(expected["id"]), "status": "failed"}
        try:
            if not initialize_mt5(expected):
                raise RuntimeError("Connexion MT5 refusée.")
            account = mt5.account_info()
            if not is_matching_mt5_account(account, expected):
                raise RuntimeError("Le login ou le serveur MT5 ne correspond pas au compte demandé.")
            result.update({
                "status": "connected",
                "account_mode": account_mode_name(account),
                "currency": account.currency,
                "balance": float(account.balance),
            })
        except Exception:
            result["status"] = "failed"
        finally:
            if mt5 is not None:
                mt5.shutdown()
        try:
            requests.patch(
                f"{SAAS_API_URL}/api/mt5/accounts/worker",
                json=result, headers={"x-scanner-key": SCANNER_API_KEY}, timeout=15,
            ).raise_for_status()
        except requests.RequestException:
            pass


def analyze_dataframe(pair: str, tf_name: str, df: pd.DataFrame, swap_long: float, swap_short: float):
    bars_per_day = {"M30": 48, "H1": 24, "H2": 12, "H4": 6}.get(tf_name)
    if not bars_per_day:
        return None

    # Keep several days for Structure 2 and roughly ten trading days for Structure 1.
    s2_len = 3 * bars_per_day
    s1_len = 10 * bars_per_day
    if len(df) < s2_len + s1_len + 100:
        return None

    df = df.copy().reset_index(drop=True)
    df["ema100"] = df["close"].ewm(span=100, adjust=False).mean()
    tr = pd.concat([
        df["high"] - df["low"],
        (df["high"] - df["close"].shift(1)).abs(),
        (df["low"] - df["close"].shift(1)).abs(),
    ], axis=1).max(axis=1)
    df["atr14"] = tr.rolling(14).mean()

    s1_start = len(df) - s2_len - s1_len
    s1 = df.iloc[s1_start:len(df) - s2_len]
    s2 = df.iloc[-s2_len:]
    s1_high = float(s1["high"].max())
    s1_low = float(s1["low"].min())
    s2_high = float(s2["high"].max())
    s2_low = float(s2["low"].min())
    s1_range = s1_high - s1_low
    s2_range = s2_high - s2_low
    if min(s1_range, s2_range) <= 0:
        return None
    compression = s2_range / s1_range
    if not 0.14 <= compression <= 0.60:
        return None

    # Require a Dow sequence of at least three confirmed swing highs and lows.
    width = 3
    pivot_highs = []
    pivot_lows = []
    highs = s1["high"].to_numpy()
    lows = s1["low"].to_numpy()
    for i in range(width, len(s1) - width):
        if all(highs[i] > highs[i - n] for n in range(1, width + 1)) and all(highs[i] >= highs[i + n] for n in range(1, width + 1)):
            pivot_highs.append(float(highs[i]))
        if all(lows[i] < lows[i - n] for n in range(1, width + 1)) and all(lows[i] <= lows[i + n] for n in range(1, width + 1)):
            pivot_lows.append(float(lows[i]))
    if len(pivot_highs) < 3 or len(pivot_lows) < 3:
        return None
    last_highs = pivot_highs[-3:]
    last_lows = pivot_lows[-3:]
    downtrend = all(a > b for a, b in zip(last_highs, last_highs[1:])) and all(a > b for a, b in zip(last_lows, last_lows[1:]))
    uptrend = all(a < b for a, b in zip(last_highs, last_highs[1:])) and all(a < b for a, b in zip(last_lows, last_lows[1:]))
    if not downtrend and not uptrend:
        return None

    last = df.iloc[-1]
    close_price = float(last["close"])
    ema_now = float(last["ema100"])
    atr_now = float(last["atr14"])
    if not np.isfinite(atr_now) or atr_now <= 0 or not s2_low <= ema_now <= s2_high:
        return None
    ema_s2_start = float(df.iloc[-s2_len]["ema100"])
    # EMA must flatten within Structure 2 rather than trend sharply through it.
    if abs(ema_now - ema_s2_start) / atr_now > 0.8:
        return None

    # Require repeated tests of both boundaries; highs/lows include candle bodies and wicks.
    tolerance = max(s2_range * 0.08, atr_now * 0.10)
    high_touches = int((s2["high"] >= s2_high - tolerance).sum())
    low_touches = int((s2["low"] <= s2_low + tolerance).sum())
    if high_touches < 2 or low_touches < 2:
        return None

    is_jpy = "JPY" in pair
    digits = 3 if is_jpy else 5
    pip_size = 0.01 if is_jpy else 0.0001
    margin = max(pip_size, atr_now * 0.05)
    if downtrend:
        direction = "Achat"
        entry = round(s2_high + margin, digits)
        sl = round(min(s2_low, ema_now) - margin, digits)
        tp = round(s1_high, digits)
        swap_val = swap_long
        trigger = f"Attendre une clôture franche au-dessus de {entry} et de l'EMA 100, sans doji ni réintégration; confirmer la cassure de ligne de tendance manuellement."
        structure_1 = f"Pivots Dow baissiers confirmés ({round(s1_low, digits)} – {round(s1_high, digits)})"
    else:
        direction = "Vente"
        entry = round(s2_low - margin, digits)
        sl = round(max(s2_high, ema_now) + margin, digits)
        tp = round(s1_low, digits)
        swap_val = swap_short
        trigger = f"Attendre une clôture franche sous {entry} et sous l'EMA 100, sans doji ni réintégration; confirmer la cassure de ligne de tendance manuellement."
        structure_1 = f"Pivots Dow haussiers confirmés ({round(s1_low, digits)} – {round(s1_high, digits)})"

    risk_distance = entry - sl if direction == "Achat" else sl - entry
    reward_distance = tp - entry if direction == "Achat" else entry - tp
    if risk_distance <= 0 or reward_distance <= 0:
        return None
    rr = round(reward_distance / risk_distance, 2)
    if rr < 2.5:
        return None

    swap_status = "Positif" if swap_val > 0 else ("Négatif" if swap_val < 0 else "Neutre")
    candles = [{
        "time": int(row["time"]), "open": float(row["open"]), "high": float(row["high"]),
        "low": float(row["low"]), "close": float(row["close"]),
    } for _, row in df.iloc[-160:].iterrows()]
    return {
        "pair": pair,
        "phase": "Construction",
        "direction": direction,
        "timeframe": tf_name,
        "foundation": "À confirmer manuellement",
        "structure_1": structure_1,
        "structure_2": f"Consolidation {s2_len // bars_per_day} jours ({round(s2_low, digits)} – {round(s2_high, digits)})",
        "s2_type": "Consolidation",
        "psych_zone": f"Bande corps + mèches : {round(s2_low, digits)} – {round(s2_high, digits)}",
        "trigger_condition": trigger,
        "entry_price": entry,
        "stop_loss": sl,
        "take_profit": tp,
        "estimated_rr": rr,
        "ema_100": round(ema_now, digits),
        "ema_note": f"{tf_name} : {round(ema_now, digits)} (EMA aplatie dans Structure 2)",
        "management_zones": f"Milieu S1 : {round((entry + tp) / 2, digits)}",
        "swap_status": swap_status,
        "news_warning": "Calendrier économique non intégré : vérifier NFP, CPI, PPI, banques centrales et chômage avant toute décision.",
        "comment": "Pré-analyse MT5 à vérifier visuellement. La fondation et la cassure de trendline restent à confirmer par le trader.",
        "candles_json": candles,
    }


def run_scan_once(force: bool = False):
    if mt5 is None:
        raise RuntimeError("Le package MetaTrader5 n'est pas installé. Exécutez : pip install -r requirements.txt")

    now_paris = datetime.now(PARIS_TZ)
    is_sunday_evening = now_paris.weekday() == 6 and 18 <= now_paris.hour <= 22

    if not force and not is_valid_paris_window(now_paris) and not is_sunday_evening:
        print(f"[{now_paris.strftime('%H:%M')}] Hors fenêtre 8h–21h Paris — scan ignoré.")
        return

    config = get_worker_config(force=True)
    scan_account_id = config.get("scan_account_id")
    if not scan_account_id:
        print("Aucun compte MT5 connecté et choisi pour les scans ; scan ignoré.")
        return
    expected = get_mt5_account_credentials(int(scan_account_id))
    if not initialize_mt5(expected):
        raise RuntimeError("Impossible de connecter le compte MT5 choisi pour les scans.")

    detected = []
    symbols_scanned = 0
    try:
        account = mt5.account_info()
        if not is_matching_mt5_account(account, expected):
            raise RuntimeError("Compte MT5 refusÃ© : seul le compte dÃ©mo configurÃ© est autorisÃ©")
        for pair in PAIRS_28:
            symbol = pair.replace("/", "") + SYMBOL_SUFFIX
            info = mt5.symbol_info(symbol)
            if info is None:
                continue
            if not info.visible:
                mt5.symbol_select(symbol, True)
            symbols_scanned += 1

            # Priorité M30, H1, H2 puis H4
            for tf_name in ["M30", "H1", "H2", "H4"]:
                rates = mt5.copy_rates_from_pos(symbol, TF_MAP[tf_name], 0, 800)
                if rates is None or len(rates) < 140:
                    continue
                df = pd.DataFrame(rates)
                res = analyze_dataframe(pair, tf_name, df, info.swap_long, info.swap_short)
                if res is not None:
                    detected.append(res)
                    break  # Garde l'UT prioritaire la plus lisible pour cette paire
    finally:
        mt5.shutdown()

    print(f"[{now_paris.strftime('%H:%M')}] Scan MT5 terminé : {len(detected)} opportunité(s) détectée(s).")
    try:
        heartbeat = requests.post(
            f"{SAAS_API_URL}/api/scanner/heartbeat",
            json={"pairs_scanned": symbols_scanned, "candidate_count": len(detected)},
            headers={"x-scanner-key": SCANNER_API_KEY}, timeout=15,
        )
        print(f"Statut du scan SaaS : HTTP {heartbeat.status_code}")
    except requests.RequestException as exc:
        print(f"Statut du scan non transmis : {exc}")

    if detected:
        resp = requests.post(
            f"{SAAS_API_URL}/api/opportunities",
            json={"opportunities": detected},
            headers={"x-scanner-key": SCANNER_API_KEY},
            timeout=30,
        )
        print(f"Synchronisation SaaS : HTTP {resp.status_code}")

    if is_sunday_evening:
        requests.post(
            f"{SAAS_API_URL}/api/alerts/send",
            json={"type": "sunday_briefing"},
            headers={"x-scanner-key": SCANNER_API_KEY},
            timeout=30,
        )
        print("Briefing du dimanche soir déclenché.")


def process_mt5_order_queue():
    """Exécute uniquement les demandes confirmées manuellement dans le SaaS."""
    if mt5 is None or not MT5_ORDERS_ENABLED:
        return
    try:
        resp = requests.get(
            f"{SAAS_API_URL}/api/mt5/orders",
            headers={"x-scanner-key": SCANNER_API_KEY},
            timeout=15,
        )
        if resp.status_code != 200:
            return
        orders = resp.json().get("orders", [])
        if not orders:
            return
        worker_config = get_worker_config(force=True)
    except Exception:
        return

    try:
        for candidate in orders:
            expected = get_mt5_account_credentials(int(candidate["mt5_account_id"]))
            if not initialize_mt5(expected):
                continue
            account = mt5.account_info()
            if not is_matching_mt5_account(account, expected):
                continue
            def transition(status, **fields):
                return requests.patch(
                    f"{SAAS_API_URL}/api/mt5/orders",
                    json={"id": int(candidate["id"]), "status": status, **fields},
                    headers={"x-scanner-key": SCANNER_API_KEY}, timeout=15,
                )
            claim = transition("processing")
            if claim.status_code != 200:
                continue
            order = claim.json()["order"]
            if int(order.get("mt5_account_id") or 0) != int(expected["id"]):
                transition("failed", error_message="Le compte choisi ne correspond plus à la demande.")
                continue

            action_type = order.get("action_type") or "open"

            # --- ACTION: MODIFY SL/TP ON AN EXISTING OPEN POSITION ---
            if action_type == "modify_sltp":
                target_ticket = int(order.get("target_ticket") or 0)
                if target_ticket <= 0:
                    transition("failed", error_message="Ticket MT5 manquant pour la modification.")
                    continue
                positions = mt5.positions_get(ticket=target_ticket)
                if not positions:
                    transition("failed", error_message=f"Position MT5 #{target_ticket} introuvable ou déjà clôturée.")
                    continue
                pos = positions[0]
                current = mt5.account_info()
                if not is_matching_mt5_account(current, expected):
                    transition("failed", error_message="Le compte MT5 actif a changé depuis la vérification.")
                    continue
                req = {
                    "action": mt5.TRADE_ACTION_SLTP,
                    "position": target_ticket,
                    "symbol": pos.symbol,
                    "sl": float(order["stop_loss"]),
                    "tp": float(order["take_profit"]),
                }
                result = mt5.order_send(req)
                no_changes = getattr(mt5, "TRADE_RETCODE_NO_CHANGES", 10025)
                if result is not None and result.retcode in (mt5.TRADE_RETCODE_DONE, mt5.TRADE_RETCODE_DONE_PARTIAL, no_changes):
                    print(f"[MT5] SL/TP modifié sur #{target_ticket} ({pos.symbol}).")
                    transition("executed", mt5_ticket=target_ticket)
                else:
                    transition("failed", error_message="MT5 a refusé la modification SL/TP (vérifie la distance minimale du courtier).")
                continue

            # --- ACTION: CLOSE AN EXISTING OPEN POSITION ---
            if action_type == "close":
                target_ticket = int(order.get("target_ticket") or 0)
                if target_ticket <= 0:
                    transition("failed", error_message="Ticket MT5 manquant pour la clôture.")
                    continue
                positions = mt5.positions_get(ticket=target_ticket)
                if not positions:
                    transition("failed", error_message=f"Position MT5 #{target_ticket} introuvable ou déjà clôturée.")
                    continue
                pos = positions[0]
                info = mt5.symbol_info(pos.symbol)
                tick = mt5.symbol_info_tick(pos.symbol)
                if not info or not tick:
                    transition("failed", error_message="Cotation indisponible pour clôturer la position.")
                    continue
                is_pos_buy = pos.type == getattr(mt5, "POSITION_TYPE_BUY", 0)
                close_type = mt5.ORDER_TYPE_SELL if is_pos_buy else mt5.ORDER_TYPE_BUY
                close_price = tick.bid if is_pos_buy else tick.ask
                current = mt5.account_info()
                if not is_matching_mt5_account(current, expected):
                    transition("failed", error_message="Le compte MT5 actif a changé depuis la vérification.")
                    continue
                req = {
                    "action": mt5.TRADE_ACTION_DEAL,
                    "position": target_ticket,
                    "symbol": pos.symbol,
                    "volume": float(pos.volume),
                    "type": close_type,
                    "price": close_price,
                    "deviation": 20,
                    "magic": 202612,
                    "comment": "DoubleStructure cloture",
                    "type_time": mt5.ORDER_TIME_GTC,
                    "type_filling": (
                        mt5.ORDER_FILLING_IOC if info.filling_mode & mt5.SYMBOL_FILLING_IOC
                        else mt5.ORDER_FILLING_FOK if info.filling_mode & mt5.SYMBOL_FILLING_FOK
                        else mt5.ORDER_FILLING_RETURN
                    ),
                }
                result = mt5.order_send(req)
                if result is not None and result.retcode in (mt5.TRADE_RETCODE_DONE, mt5.TRADE_RETCODE_DONE_PARTIAL):
                    deals = mt5.history_deals_get(position=target_ticket) or []
                    if deals:
                        real_profit = sum(float(getattr(d, "profit", 0) or 0) + float(getattr(d, "swap", 0) or 0) + float(getattr(d, "commission", 0) or 0) for d in deals)
                    else:
                        real_profit = float(getattr(pos, "profit", 0) or 0) + float(getattr(pos, "swap", 0) or 0)
                    print(f"[MT5] Position #{target_ticket} clôturée ({pos.symbol}) : {round(real_profit, 2)} EUR.")
                    transition("executed", mt5_ticket=target_ticket, closed_profit_eur=round(real_profit, 2))
                else:
                    transition("failed", error_message="MT5 a refusé la clôture de la position.")
                continue

            if not is_valid_paris_window(datetime.now(PARIS_TZ)):
                transition("failed", error_message="Hors horaires autorisés ou mois exclu")
                continue
            if not worker_config.get("can_take_new_trade"):
                transition("failed", error_message=worker_config.get("risk_block_reason") or "Nouveaux trades bloqués")
                continue
            if account.currency != "EUR" or float(account.balance or 0) <= 0:
                transition("failed", error_message="Compte en EUR avec solde valide requis pour contrôler le risque.")
                continue
            if order["pair"] not in PAIRS_28 or order["direction"] not in ("Achat", "Vente"):
                transition("failed", error_message="Paire ou sens invalide")
                continue
            symbol = order["pair"].replace("/", "") + SYMBOL_SUFFIX
            info = mt5.symbol_info(symbol)
            if info is None:
                requests.patch(
                    f"{SAAS_API_URL}/api/mt5/orders",
                    json={"id": int(order["id"]), "status": "failed", "error_message": f"Symbole {symbol} introuvable sur MT5"},
                    headers={"x-scanner-key": SCANNER_API_KEY},
                    timeout=15,
                )
                continue
            if not info.visible:
                mt5.symbol_select(symbol, True)

            tick = mt5.symbol_info_tick(symbol)
            if not tick:
                transition("failed", error_message="Cotation indisponible")
                continue
            is_buy = order["direction"] == "Achat"
            price = tick.ask if is_buy else tick.bid
            order_type = mt5.ORDER_TYPE_BUY if is_buy else mt5.ORDER_TYPE_SELL

            req = {
                "action": mt5.TRADE_ACTION_DEAL,
                "symbol": symbol,
                "volume": float(order["lot_size"]),
                "type": order_type,
                "price": price,
                "sl": float(order["stop_loss"]),
                "tp": float(order["take_profit"]),
                "deviation": 20,
                "magic": 202612,
                "comment": "DoubleStructure manuel",
                "type_time": mt5.ORDER_TIME_GTC,
                "type_filling": (
                    mt5.ORDER_FILLING_IOC if info.filling_mode & mt5.SYMBOL_FILLING_IOC
                    else mt5.ORDER_FILLING_FOK if info.filling_mode & mt5.SYMBOL_FILLING_FOK
                    else mt5.ORDER_FILLING_RETURN
                ),
            }

            sign = 1 if is_buy else -1
            risk = sign * (price - req.get("sl", price))
            reward = sign * (req.get("tp", price) - price)
            if risk <= 0 or reward + 1e-12 < 2.5 * risk:
                transition("failed", error_message="SL ou ratio invalide")
                continue
            cash_risk = mt5.order_calc_profit(order_type, symbol, float(order["lot_size"]), price, float(req["sl"]))
            risk_cap = min(
                float(order.get("risk_cap_eur") or worker_config["current_risk_amount_eur"]),
                float(account.balance) * float(worker_config["current_risk_pct"]) / 100,
            )
            if cash_risk is None or cash_risk >= 0 or abs(cash_risk) > risk_cap + 0.01:
                transition("failed", error_message="Risque estimé MT5 supérieur au palier autorisé")
                continue
            volume = float(order["lot_size"])
            volume_step = float(info.volume_step or 0)
            if volume < float(info.volume_min) or volume > float(info.volume_max) or volume_step <= 0:
                transition("failed", error_message="Taille de lot hors limites du courtier")
                continue
            if abs(volume / volume_step - round(volume / volume_step)) > 1e-7:
                transition("failed", error_message="Taille de lot incompatible avec le pas du courtier")
                continue
            margin = mt5.order_calc_margin(order_type, symbol, volume, price)
            if margin is None or margin > float(account.margin_free):
                transition("failed", error_message="Marge libre insuffisante")
                continue
            checked = mt5.order_check(req)
            if checked is None or checked.retcode != 0:
                transition("failed", error_message="La vérification préalable MT5 a refusé l'ordre.")
                continue
            current = mt5.account_info()
            if not is_matching_mt5_account(current, expected):
                transition("failed", error_message="Le compte MT5 actif a changé depuis la vérification.")
                continue
            result = mt5.order_send(req)
            if result is not None and result.retcode in (mt5.TRADE_RETCODE_DONE, mt5.TRADE_RETCODE_DONE_PARTIAL):
                ticket = int(result.order or result.deal or 0)
                if ticket <= 0:
                    transition("failed", error_message="MT5 n'a pas renvoyé de ticket vérifiable.")
                    continue
                print(f"[MT5] Ordre manuel exécuté : {symbol} {order['direction']} (ticket {ticket}).")
                requests.patch(
                    f"{SAAS_API_URL}/api/mt5/orders",
                    json={"id": int(order["id"]), "status": "executed", "mt5_ticket": ticket},
                    headers={"x-scanner-key": SCANNER_API_KEY},
                    timeout=15,
                )
            else:
                print(f"[MT5] Ordre refusé par le serveur MT5 ({symbol}).")
                requests.patch(
                    f"{SAAS_API_URL}/api/mt5/orders",
                    json={"id": int(order["id"]), "status": "failed", "error_message": "MT5 a refusé l'ordre. Vérifie les conditions du courtier."},
                    headers={"x-scanner-key": SCANNER_API_KEY},
                    timeout=15,
                )
    finally:
        mt5.shutdown()


def sync_closed_mt5_positions():
    """Détecte les positions MT5 clôturées (TP/SL touché) et remonte le vrai résultat dans le Journal."""
    if mt5 is None:
        return
    try:
        resp = requests.get(
            f"{SAAS_API_URL}/api/mt5/orders",
            params={"open_positions": "1"},
            headers={"x-scanner-key": SCANNER_API_KEY},
            timeout=15,
        )
        if resp.status_code != 200:
            return
        open_trades = resp.json().get("trades", [])
        if not open_trades:
            return
    except Exception:
        return

    by_account = {}
    for t in open_trades:
        acc_id = int(t.get("mt5_account_id") or 0)
        if acc_id > 0 and t.get("mt5_ticket"):
            by_account.setdefault(acc_id, []).append(t)

    for acc_id, acc_trades in by_account.items():
        try:
            expected = get_mt5_account_credentials(acc_id)
            if not initialize_mt5(expected):
                continue
            account = mt5.account_info()
            if not is_matching_mt5_account(account, expected):
                continue
            for t in acc_trades:
                ticket = int(t["mt5_ticket"])
                live_pos = mt5.positions_get(ticket=ticket)
                if live_pos:
                    continue
                deals = mt5.history_deals_get(position=ticket) or []
                has_close = any(int(getattr(d, "entry", -1)) == getattr(mt5, "DEAL_ENTRY_OUT", 1) for d in deals)
                if not has_close:
                    continue
                total_profit = sum(
                    float(getattr(d, "profit", 0) or 0)
                    + float(getattr(d, "swap", 0) or 0)
                    + float(getattr(d, "commission", 0) or 0)
                    for d in deals
                )
                requests.patch(
                    f"{SAAS_API_URL}/api/mt5/orders",
                    json={
                        "action_type": "sync_close",
                        "trade_id": int(t["id"]),
                        "closed_profit_eur": round(total_profit, 2),
                    },
                    headers={"x-scanner-key": SCANNER_API_KEY},
                    timeout=15,
                )
                print(f"[MT5] Clôture détectée sur #{ticket} -> synchro Journal ({round(total_profit, 2)} EUR).")
        except Exception:
            pass
        finally:
            mt5.shutdown()


if __name__ == "__main__":
    verify_worker_dependencies()
    print(f"Worker MT5 Double Structure démarré (intervalle : {DEFAULT_INTERVAL_HOURS}h -> {SAAS_API_URL})")
    print(f"Exécution des ordres MT5 : {'ACTIVÉE' if MT5_ORDERS_ENABLED else 'DÉSACTIVÉE (mode scan uniquement)'}")
    last_scan_ts = 0.0
    last_sync_ts = 0.0
    while True:
        try:
            process_mt5_account_checks()
            # 1) Vérifie la file d'ordres MT5 toutes les 10s (ouverture, modif SL/TP, clôture)
            process_mt5_order_queue()

            # 2) Synchronise les TP/SL touchés sur MT5 toutes les 60s
            if time.time() - last_sync_ts >= 60:
                sync_closed_mt5_positions()
                last_sync_ts = time.time()

            # 2) Lance le scan 28 paires toutes les X heures
            interval_h = DEFAULT_INTERVAL_HOURS
            try:
                cfg = get_worker_config()
                interval_h = max(0.5, float(cfg["scan_interval_hours"]))
            except Exception:
                pass

            if time.time() - last_scan_ts >= interval_h * 3600:
                run_scan_once(force=False)
                last_scan_ts = time.time()

            time.sleep(10)
        except Exception as exc:
            print(f"Erreur worker MT5 : {exc}")
            time.sleep(30)
