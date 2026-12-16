"""
Double Structure — Worker Python MetaTrader 5 (MT5)
Scanne les 28 paires Forex sur M30, H1, H2 (prioritaires) et H4,
détecte les configurations Double Structure, lit les vrais spreads/swaps MT5,
et synchronise les opportunités + bougies OHLC vers le SaaS en ligne.
"""

import os
import time
from datetime import datetime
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

SAAS_API_URL = os.getenv("SAAS_API_URL", "http://localhost:3000").rstrip("/")
SCANNER_API_KEY = os.getenv("SCANNER_API_KEY", "ds-mt5-secret-change-me")
SYMBOL_SUFFIX = os.getenv("MT5_SYMBOL_SUFFIX", "")
DEFAULT_INTERVAL_HOURS = max(0.5, float(os.getenv("SCAN_INTERVAL_HOURS", "1.0")))
PARIS_TZ = pytz.timezone("Europe/Paris")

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


def is_valid_paris_window(now_paris: datetime) -> bool:
    if now_paris.month == 3:
        return False
    if now_paris.weekday() >= 5:  # Samedi / Dimanche (sauf briefing dimanche soir)
        return False
    return 8 <= now_paris.hour < 21


def analyze_dataframe(pair: str, tf_name: str, df: pd.DataFrame, swap_long: float, swap_short: float):
    if len(df) < 140:
        return None

    df = df.copy()
    df["ema100"] = df["close"].ewm(span=100, adjust=False).mean()
    tr = pd.concat(
        [
            df["high"] - df["low"],
            (df["high"] - df["close"].shift(1)).abs(),
            (df["low"] - df["close"].shift(1)).abs(),
        ],
        axis=1,
    ).max(axis=1)
    df["atr14"] = tr.rolling(14).mean()

    s2_len = 35
    s1_len = 65
    recent = df.iloc[-s2_len:]
    prior = df.iloc[-(s2_len + s1_len):-s2_len]

    below_ratio = (prior["close"] < prior["ema100"]).mean()
    above_ratio = (prior["close"] > prior["ema100"]).mean()

    had_downtrend = below_ratio >= 0.70
    had_uptrend = above_ratio >= 0.70
    if not had_downtrend and not had_uptrend:
        return None

    s2_high = float(recent["high"].max())
    s2_low = float(recent["low"].min())
    s2_range = s2_high - s2_low

    full_window = df.iloc[-(s2_len + s1_len):]
    s1_high = float(full_window["high"].max())
    s1_low = float(full_window["low"].min())
    s1_range = s1_high - s1_low
    if s1_range <= 0 or s2_range <= 0:
        return None

    compression = s2_range / s1_range
    if not (0.14 <= compression <= 0.60):
        return None

    last = df.iloc[-1]
    close_price = float(last["close"])
    ema_now = float(last["ema100"])
    ema_prev = float(df.iloc[-16]["ema100"])
    atr_now = max(float(last["atr14"]), 1e-5)

    ema_slope_norm = abs(ema_now - ema_prev) / atr_now
    if ema_slope_norm > 1.8:
        return None

    is_jpy = "JPY" in pair
    digits = 3 if is_jpy else 5
    margin = 0.05 if is_jpy else 0.0005

    if had_downtrend:
        direction = "Achat"
        entry = round(s2_high + margin * 0.4, digits)
        sl = round(min(s2_low, ema_now) - margin, digits)
        tp = round(s1_high, digits)
        risk_dist = max(entry - sl, atr_now)
        rr = round((tp - entry) / risk_dist, 2)
        dist_to_break = (s2_high - close_price) / s2_range
        ready = close_price >= ema_now and dist_to_break <= 0.30 and rr >= 2.5
        phase = "Surveillance" if ready else "Construction"
        swap_val = swap_long
        cond = (
            f"SI une bougie {tf_name} clôture franchement au-dessus de {entry} "
            f"(au-dessus de la zone et de l'EMA 100 à {round(ema_now, digits)}), entre 8h et 21h, sans doji → Achat."
        )
    else:
        direction = "Vente"
        entry = round(s2_low - margin * 0.4, digits)
        sl = round(max(s2_high, ema_now) + margin, digits)
        tp = round(s1_low, digits)
        risk_dist = max(sl - entry, atr_now)
        rr = round((entry - tp) / risk_dist, 2)
        dist_to_break = (close_price - s2_low) / s2_range
        ready = close_price <= ema_now and dist_to_break <= 0.30 and rr >= 2.5
        phase = "Surveillance" if ready else "Construction"
        swap_val = swap_short
        cond = (
            f"SI une bougie {tf_name} clôture franchement sous {entry} "
            f"(sous la zone et sous l'EMA 100 à {round(ema_now, digits)}), entre 8h et 21h, sans doji → Vente."
        )

    if rr < 2.0:
        return None

    swap_status = "Positif" if swap_val > 0 else ("Négatif" if swap_val < 0 else "Neutre")
    candles = [
        {
            "time": int(row["time"]),
            "open": float(row["open"]),
            "high": float(row["high"]),
            "low": float(row["low"]),
            "close": float(row["close"]),
        }
        for _, row in df.iloc[-80:].iterrows()
    ]

    return {
        "pair": pair,
        "phase": phase,
        "direction": direction,
        "timeframe": tf_name,
        "foundation": "Structure détachée",
        "structure_1": f"Tendance {'baissière' if direction == 'Achat' else 'haussière'} préalable ({round(s1_low, digits)} – {round(s1_high, digits)})",
        "structure_2": f"Consolidation ({round(s2_low, digits)} – {round(s2_high, digits)})",
        "s2_type": "Consolidation",
        "psych_zone": f"{round(s2_high if direction == 'Achat' else s2_low, digits)}",
        "trigger_condition": cond,
        "entry_price": entry,
        "stop_loss": sl,
        "take_profit": tp,
        "estimated_rr": rr,
        "ema_100": round(ema_now, digits),
        "ema_note": f"{tf_name} : {round(ema_now, digits)} (prix {'au-dessus' if close_price >= ema_now else 'en dessous'})",
        "management_zones": f"Milieu S1 : {round((entry + tp) / 2, digits)}",
        "swap_status": swap_status,
        "news_warning": "Vérifier calendrier économique (NFP, CPI, FOMC, taux) avant exécution.",
        "comment": f"Détecté automatiquement via MT5 ({tf_name}).",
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

    if not mt5.initialize():
        raise RuntimeError(f"Impossible de se connecter à MetaTrader 5 : {mt5.last_error()}")

    detected = []
    try:
        for pair in PAIRS_28:
            symbol = pair.replace("/", "") + SYMBOL_SUFFIX
            info = mt5.symbol_info(symbol)
            if info is None:
                continue
            if not info.visible:
                mt5.symbol_select(symbol, True)

            # Priorité M30, H1, H2 puis H4
            for tf_name in ["M30", "H1", "H2", "H4"]:
                rates = mt5.copy_rates_from_pos(symbol, TF_MAP[tf_name], 0, 160)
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
            timeout=30,
        )
        print("Briefing du dimanche soir déclenché.")


def process_mt5_order_queue():
    """Exécute sur le compte démo MT5 les ordres envoyés depuis le SaaS (apparaissent instantanément sur MT5 mobile)."""
    if mt5 is None:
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
    except Exception:
        return

    if not mt5.initialize():
        return

    try:
        for order in orders:
            symbol = order["pair"].replace("/", "") + SYMBOL_SUFFIX
            info = mt5.symbol_info(symbol)
            if info is None:
                requests.patch(
                    f"{SAAS_API_URL}/api/mt5/orders",
                    json={"id": order["id"], "status": "failed", "error_message": f"Symbole {symbol} introuvable sur MT5"},
                    headers={"x-scanner-key": SCANNER_API_KEY},
                    timeout=15,
                )
                continue
            if not info.visible:
                mt5.symbol_select(symbol, True)

            tick = mt5.symbol_info_tick(symbol)
            is_buy = order["direction"] == "Achat"
            price = tick.ask if is_buy else tick.bid
            order_type = mt5.ORDER_TYPE_BUY if is_buy else mt5.ORDER_TYPE_SELL

            req = {
                "action": mt5.TRADE_ACTION_DEAL,
                "symbol": symbol,
                "volume": float(order["lot_size"]),
                "type": order_type,
                "price": price,
                "deviation": 20,
                "magic": 202612,
                "comment": "DoubleStructure SaaS",
                "type_time": mt5.ORDER_TIME_GTC,
                "type_filling": mt5.ORDER_FILLING_IOC,
            }
            if order.get("stop_loss"):
                req["sl"] = float(order["stop_loss"])
            if order.get("take_profit"):
                req["tp"] = float(order["take_profit"])

            result = mt5.order_send(req)
            if result is not None and result.retcode == mt5.TRADE_RETCODE_DONE:
                print(f"[MT5] Ordre exécuté : {symbol} {order['direction']} {order['lot_size']} lot (Ticket #{result.order})")
                requests.patch(
                    f"{SAAS_API_URL}/api/mt5/orders",
                    json={"id": order["id"], "status": "executed", "mt5_ticket": int(result.order)},
                    headers={"x-scanner-key": SCANNER_API_KEY},
                    timeout=15,
                )
            else:
                err_msg = str(result.comment if result else mt5.last_error())
                print(f"[MT5] Échec ordre {symbol} : {err_msg}")
                requests.patch(
                    f"{SAAS_API_URL}/api/mt5/orders",
                    json={"id": order["id"], "status": "failed", "error_message": err_msg},
                    headers={"x-scanner-key": SCANNER_API_KEY},
                    timeout=15,
                )
    finally:
        mt5.shutdown()


if __name__ == "__main__":
    print(f"Worker MT5 Double Structure démarré (intervalle : {DEFAULT_INTERVAL_HOURS}h -> {SAAS_API_URL})")
    last_scan_ts = 0.0
    while True:
        try:
            # 1) Vérifie la file d'ordres MT5 toutes les 10s (sync quasi instantanée vers MT5 mobile)
            process_mt5_order_queue()

            # 2) Lance le scan 28 paires toutes les X heures
            interval_h = DEFAULT_INTERVAL_HOURS
            try:
                cfg = requests.get(f"{SAAS_API_URL}/api/dashboard", timeout=15).json()
                interval_h = max(0.5, float(cfg["settings"]["scan_interval_hours"]))
            except Exception:
                pass

            if time.time() - last_scan_ts >= interval_h * 3600:
                run_scan_once(force=False)
                last_scan_ts = time.time()

            time.sleep(10)
        except Exception as exc:
            print(f"Erreur worker MT5 : {exc}")
            time.sleep(30)
