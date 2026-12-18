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
            eq = getattr(account, "equity", None)
            mf = getattr(account, "margin_free", None)
            mu = getattr(account, "margin", None)
            pr = getattr(account, "profit", None)
            result.update({
                "status": "connected",
                "account_mode": account_mode_name(account),
                "currency": account.currency,
                "balance": float(account.balance),
                "equity": float(eq) if eq is not None else float(account.balance),
                "margin_free": float(mf) if mf is not None else float(account.balance),
                "margin_used": float(mu) if mu is not None else 0.0,
                "floating_profit": float(pr) if pr is not None else 0.0,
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

    if len(df) < bars_per_day + 10 * bars_per_day + 100:
        return None

    df = df.copy().reset_index(drop=True)
    df["ema100"] = df["close"].ewm(span=100, adjust=False).mean()
    tr = pd.concat([
        df["high"] - df["low"],
        (df["high"] - df["close"].shift(1)).abs(),
        (df["low"] - df["close"].shift(1)).abs(),
    ], axis=1).max(axis=1)
    df["atr14"] = tr.rolling(14).mean()

    last = df.iloc[-1]
    ema_now = float(last["ema100"])
    atr_now = float(last["atr14"])
    if not np.isfinite(atr_now) or atr_now <= 0:
        return None

    is_jpy = "JPY" in pair
    digits = 3 if is_jpy else 5
    pip_size = 0.01 if is_jpy else 0.0001
    margin = max(pip_size, atr_now * 0.05)

    # Evaluate S2 windows from multi-week swing consolidations (15d, 10d, 6d) down to short/early (3d, 2d, 1d)
    # Prioritize mature "Surveillance" setups over early "Construction" setups.
    best_candidate = None
    best_rank = (-1, -1, -1.0)  # (phase_rank, pivot_tier, rr)

    for s2_days in (15, 10, 6, 3, 2, 1):
        s2_len = s2_days * bars_per_day
        s1_days = min(max(10, s2_days * 2), 32)
        s1_len = s1_days * bars_per_day
        if len(df) < s2_len + s1_len + 100:
            continue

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
            continue
        compression = s2_range / s1_range
        if not 0.10 <= compression <= 0.65:
            continue

        # Require a Dow sequence: prioritize 3 confirmed swing highs/lows, fallback to 2 by default.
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
        if len(pivot_highs) < 2 or len(pivot_lows) < 2:
            continue

        downtrend_3 = (
            len(pivot_highs) >= 3 and len(pivot_lows) >= 3
            and all(a > b for a, b in zip(pivot_highs[-3:], pivot_highs[-2:]))
            and all(a > b for a, b in zip(pivot_lows[-3:], pivot_lows[-2:]))
        )
        uptrend_3 = (
            len(pivot_highs) >= 3 and len(pivot_lows) >= 3
            and all(a < b for a, b in zip(pivot_highs[-3:], pivot_highs[-2:]))
            and all(a < b for a, b in zip(pivot_lows[-3:], pivot_lows[-2:]))
        )
        downtrend_2 = pivot_highs[-2] > pivot_highs[-1] and pivot_lows[-2] > pivot_lows[-1]
        uptrend_2 = pivot_highs[-2] < pivot_highs[-1] and pivot_lows[-2] < pivot_lows[-1]

        if downtrend_3:
            downtrend, pivot_tier = True, 3
        elif uptrend_3:
            downtrend, pivot_tier = False, 3
        elif downtrend_2:
            downtrend, pivot_tier = True, 2
        elif uptrend_2:
            downtrend, pivot_tier = False, 2
        else:
            continue

        # EMA 100 must be inside or touching Structure 2 range
        if not (s2_low - atr_now * 0.25) <= ema_now <= (s2_high + atr_now * 0.25):
            continue
        ema_s2_start = float(df.iloc[-s2_len]["ema100"])
        ema_slope = abs(ema_now - ema_s2_start) / atr_now
        if ema_slope > 2.2:
            continue

        tolerance = max(s2_range * 0.08, atr_now * 0.12)
        high_touches = int((s2["high"] >= s2_high - tolerance).sum())
        low_touches = int((s2["low"] <= s2_low + tolerance).sum())
        if high_touches < 1 or low_touches < 1:
            continue

        is_mature = (
            s2_days >= 2
            and 0.14 <= compression <= 0.60
            and s2_low <= ema_now <= s2_high
            and ema_slope <= 1.1
            and high_touches >= 2
            and low_touches >= 2
        )
        phase = "Surveillance" if is_mature else "Construction"
        phase_rank = 2 if is_mature else 1

        pivot_tag = "3 pivots · prioritaire" if pivot_tier == 3 else "2 pivots · par défaut (à confirmer à l'œil)"
        if downtrend:
            direction = "Achat"
            entry = round(s2_high + margin, digits)
            sl = round(min(s2_low, ema_now) - margin, digits)
            tp = round(s1_high, digits)
            swap_val = swap_long
            trigger = (
                f"Attendre une clôture franche au-dessus de {entry} et de l'EMA 100, sans doji ni réintégration; confirmer la cassure de ligne de tendance manuellement."
                if is_mature
                else f"Structure 2 en formation ({s2_days}j) — à surveiller : attendre l'aplatissement complet de l'EMA 100 puis une clôture franche au-dessus de {entry}."
            )
            structure_1 = f"Pivots Dow baissiers ({pivot_tag} · {round(s1_low, digits)} – {round(s1_high, digits)})"
        else:
            direction = "Vente"
            entry = round(s2_low - margin, digits)
            sl = round(max(s2_high, ema_now) + margin, digits)
            tp = round(s1_low, digits)
            swap_val = swap_short
            trigger = (
                f"Attendre une clôture franche sous {entry} et sous l'EMA 100, sans doji ni réintégration; confirmer la cassure de ligne de tendance manuellement."
                if is_mature
                else f"Structure 2 en formation ({s2_days}j) — à surveiller : attendre l'aplatissement complet de l'EMA 100 puis une clôture franche sous {entry}."
            )
            structure_1 = f"Pivots Dow haussiers ({pivot_tag} · {round(s1_low, digits)} – {round(s1_high, digits)})"

        risk_distance = entry - sl if direction == "Achat" else sl - entry
        reward_distance = tp - entry if direction == "Achat" else entry - tp
        if risk_distance <= 0 or reward_distance <= 0:
            continue
        rr = round(reward_distance / risk_distance, 2)
        if rr < 2.5:
            continue

        rank = (phase_rank, pivot_tier, rr)
        if rank > best_rank:
            best_rank = rank
            swap_status = "Positif" if swap_val > 0 else ("Négatif" if swap_val < 0 else "Neutre")
            candles = [{
                "time": int(row["time"]), "open": float(row["open"]), "high": float(row["high"]),
                "low": float(row["low"]), "close": float(row["close"]),
            } for _, row in df.iloc[-160:].iterrows()]
            best_candidate = {
                "pair": pair,
                "phase": phase,
                "direction": direction,
                "timeframe": tf_name,
                "foundation": "Structure détachée",
                "structure_1": structure_1,
                "structure_2": (
                    f"Consolidation {s2_days} jours ({round(s2_low, digits)} – {round(s2_high, digits)})"
                    if is_mature
                    else f"En formation · {s2_days} jour(s) ({round(s2_low, digits)} – {round(s2_high, digits)})"
                ),
                "s2_type": "Consolidation",
                "psych_zone": f"Bande corps + mèches : {round(s2_low, digits)} – {round(s2_high, digits)}",
                "trigger_condition": trigger,
                "entry_price": entry,
                "stop_loss": sl,
                "take_profit": tp,
                "estimated_rr": rr,
                "ema_100": round(ema_now, digits),
                "ema_note": (
                    f"{tf_name} : {round(ema_now, digits)} (EMA aplatie dans Structure 2)"
                    if is_mature
                    else f"{tf_name} : {round(ema_now, digits)} (EMA en cours d'aplatissement — à surveiller)"
                ),
                "management_zones": f"Milieu S1 : {round((entry + tp) / 2, digits)}",
                "swap_status": swap_status,
                "news_warning": "Calendrier économique non intégré : vérifier NFP, CPI, PPI, banques centrales et chômage avant toute décision.",
                "comment": (
                    "Setup mature détecté par MT5 : vérifier visuellement la fondation et la cassure de trendline avant toute décision."
                    if is_mature
                    else "Opportunité potentielle en construction détectée par MT5 : à placer sous surveillance jusqu'au développement complet de Structure 2."
                ),
                "candles_json": candles,
            }

    return best_candidate


def run_scan_once(force: bool = False):
    if mt5 is None:
        raise RuntimeError("Le package MetaTrader5 n'est pas installé. Exécutez : pip install -r requirements.txt")

    now_paris = datetime.now(PARIS_TZ)
    is_sunday_evening = now_paris.weekday() == 6 and 18 <= now_paris.hour <= 22

    if not force and not is_valid_paris_window(now_paris) and not is_sunday_evening:
        print(f"[{now_paris.strftime('%H:%M')}] Hors fenêtre 8h–21h Paris — scan ignoré.")
        return

    config = get_worker_config(force=True)
    if not force and not is_sunday_evening and not config.get("can_take_new_trade", True):
        print(f"[{now_paris.strftime('%H:%M')}] Envoi d'opportunités en pause ({config.get('risk_block_reason') or 'Quota/risque atteint'}) — scan ignoré.")
        return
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

            # Priorité M30, H1, H2 puis H4 (3 pivots prioritaire sur 2 pivots par défaut)
            best_for_pair = None
            for tf_name in ["M30", "H1", "H2", "H4"]:
                rates = mt5.copy_rates_from_pos(symbol, TF_MAP[tf_name], 0, 1500)
                if rates is None or len(rates) < 140:
                    continue
                df = pd.DataFrame(rates)
                res = analyze_dataframe(pair, tf_name, df, info.swap_long, info.swap_short)
                if res is not None:
                    if "3 pivots" in res["structure_1"]:
                        best_for_pair = res
                        break  # 3 pivots sur l'UT la plus prioritaire : on garde immédiatement
                    if best_for_pair is None:
                        best_for_pair = res  # Garde le 2 pivots par défaut si aucun 3 pivots n'est trouvé
            if best_for_pair is not None:
                detected.append(best_for_pair)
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
            print(f"[MT5 QUEUE] GET /api/mt5/orders -> HTTP {resp.status_code}", flush=True)
            return
        orders = resp.json().get("orders", [])
        if not orders:
            return
        print(f"[MT5 QUEUE] {len(orders)} ordre(s) en attente détecté(s).", flush=True)
        worker_config = get_worker_config(force=True)
    except Exception as exc:
        print(f"[MT5 QUEUE] Erreur lecture file : {exc}", flush=True)
        return

    try:
        for candidate in orders:
            expected = get_mt5_account_credentials(int(candidate["mt5_account_id"]))
            if not initialize_mt5(expected):
                print(f"[MT5 QUEUE] initialize_mt5 refusé pour ordre #{candidate['id']}.", flush=True)
                continue
            account = mt5.account_info()
            if not is_matching_mt5_account(account, expected):
                print(f"[MT5 QUEUE] Compte MT5 actif différent pour ordre #{candidate['id']}.", flush=True)
                continue
            def transition(status, **fields):
                return requests.patch(
                    f"{SAAS_API_URL}/api/mt5/orders",
                    json={"id": int(candidate["id"]), "status": status, **fields},
                    headers={"x-scanner-key": SCANNER_API_KEY}, timeout=15,
                )
            claim = transition("processing")
            if claim.status_code != 200:
                print(f"[MT5 QUEUE] Claim ordre #{candidate['id']} -> HTTP {claim.status_code} ({claim.text[:160]})", flush=True)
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
                rc = getattr(checked, "retcode", None)
                cm = getattr(checked, "comment", "")
                print(f"[MT5 QUEUE] order_check refusé ({symbol}) retcode={rc} comment={cm}", flush=True)
                transition("failed", error_message=f"La vérification préalable MT5 a refusé l'ordre ({cm or rc}).")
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
                rc = getattr(result, "retcode", None)
                cm = getattr(result, "comment", "")
                print(f"[MT5] Ordre refusé par le serveur MT5 ({symbol}) retcode={rc} comment={cm}.", flush=True)
                requests.patch(
                    f"{SAAS_API_URL}/api/mt5/orders",
                    json={"id": int(order["id"]), "status": "failed", "error_message": f"MT5 a refusé l'ordre ({cm or rc}). Vérifie les conditions du courtier."},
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


def process_price_alerts():
    """Vérifie les alertes de prix programmées par le trader sur les cotations live MT5.
    Envoie uniquement une notification (email + dashboard) — n'ouvre jamais d'ordre."""
    try:
        resp = requests.get(
            f"{SAAS_API_URL}/api/alerts?status=active",
            headers={"x-scanner-key": SCANNER_API_KEY},
            timeout=15,
        )
        if resp.status_code != 200:
            return
        alerts = resp.json().get("alerts", [])
        if not alerts:
            return
    except Exception:
        return

    try:
        cfg = get_worker_config()
        scan_acc_id = int(cfg.get("scan_account_id") or 0)
        expected = get_mt5_account_credentials(scan_acc_id) if scan_acc_id > 0 else None
        if not initialize_mt5(expected):
            return
        for alert in alerts:
            pair = str(alert.get("pair") or "").upper()
            cond = str(alert.get("condition_type") or "above")
            target = float(alert.get("target_price") or 0)
            target_high = float(alert["target_price_high"]) if alert.get("target_price_high") is not None else target
            if not pair or target <= 0:
                continue

            auto_exec = bool(alert.get("auto_execute"))
            wait_close = bool(alert.get("wait_candle_close", True)) if auto_exec else False
            tf_name = str(alert.get("timeframe") or "H1").upper()

            # For armed auto-execution alerts, enforce strict Double Structure trading hours (8h-21h Paris, Mon-Fri, not March)
            if auto_exec:
                now_paris = datetime.now(PARIS_TZ)
                if now_paris.weekday() >= 5 or now_paris.month == 3 or not (8 <= now_paris.hour < 21):
                    continue

            symbol = resolve_symbol(pair)
            if not symbol:
                continue
            mt5.symbol_select(symbol, True)

            price_to_check = 0.0
            if wait_close and tf_name in TF_MAP:
                # Check last CLOSED candle (index 1) + anti-doji filter (body >= 22% of candle range)
                closed_rates = mt5.copy_rates_from_pos(symbol, TF_MAP[tf_name], 1, 1)
                if closed_rates is None or len(closed_rates) == 0:
                    continue
                candle = closed_rates[0]
                c_open = float(candle["open"])
                c_close = float(candle["close"])
                c_high = float(candle["high"])
                c_low = float(candle["low"])
                c_range = c_high - c_low
                if c_range <= 0 or (abs(c_close - c_open) / c_range) < 0.22:
                    continue  # Reject doji / indecision candle
                price_to_check = c_close
            else:
                tick = mt5.symbol_info_tick(symbol)
                if tick is None:
                    continue
                bid = float(getattr(tick, "bid", 0) or 0)
                ask = float(getattr(tick, "ask", 0) or 0)
                price_to_check = (bid + ask) / 2.0 if bid > 0 and ask > 0 else (bid or ask)

            if price_to_check <= 0:
                continue

            pip_tol = 0.03 if "JPY" in pair else 0.0003  # 3 pips tolerance for zone/BE/SL/TP touch
            triggered = False
            if cond == "above":
                triggered = price_to_check >= target
            elif cond == "below":
                triggered = price_to_check <= target
            elif cond == "zone":
                low_b = min(target, target_high)
                high_b = max(target, target_high)
                triggered = low_b <= price_to_check <= high_b
            elif cond in ("breakeven", "sl_watch", "tp_watch"):
                triggered = abs(price_to_check - target) <= pip_tol

            if triggered:
                digits = 3 if "JPY" in pair else 5
                requests.patch(
                    f"{SAAS_API_URL}/api/alerts",
                    json={
                        "id": int(alert["id"]),
                        "status": "triggered",
                        "triggered_price": round(price_to_check, digits),
                    },
                    headers={"x-scanner-key": SCANNER_API_KEY},
                    timeout=15,
                )
                mode_tag = " [AUTO MT5 DÉMO]" if auto_exec else ""
                print(f"[ALERTE PRIX{mode_tag}] {pair} ({cond} {target}) déclenchée à {round(price_to_check, digits)}.")
    except Exception:
        pass
    finally:
        mt5.shutdown()


def sync_connected_mt5_accounts_metrics():
    """Synchronise Solde, Équité (Moyens), Marge libre et Profit flottant de chaque compte MT5 connecté."""
    if mt5 is None:
        return
    try:
        response = requests.get(
            f"{SAAS_API_URL}/api/mt5/accounts/worker?mode=connected",
            headers={"x-scanner-key": SCANNER_API_KEY},
            timeout=15,
        )
        response.raise_for_status()
        accounts = response.json().get("accounts", [])
    except Exception:
        return

    for expected in accounts:
        try:
            if not initialize_mt5(expected):
                continue
            account = mt5.account_info()
            if not is_matching_mt5_account(account, expected):
                continue
            payload = {
                "account_id": int(expected["id"]),
                "sync_metrics": True,
                "account_mode": account_mode_name(account),
                "currency": account.currency,
                "balance": round(float(account.balance), 2),
                "equity": round(float(getattr(account, "equity", account.balance)), 2),
                "margin_free": round(float(getattr(account, "margin_free", account.balance)), 2),
                "margin_used": round(float(getattr(account, "margin", 0.0)), 2),
                "floating_profit": round(float(getattr(account, "profit", 0.0)), 2),
            }
            requests.patch(
                f"{SAAS_API_URL}/api/mt5/accounts/worker",
                json=payload,
                headers={"x-scanner-key": SCANNER_API_KEY},
                timeout=15,
            )
        except Exception:
            pass
        finally:
            if mt5 is not None:
                mt5.shutdown()


if __name__ == "__main__":
    verify_worker_dependencies()
    print(f"Worker MT5 Double Structure démarré (intervalle : {DEFAULT_INTERVAL_HOURS}h -> {SAAS_API_URL})")
    print(f"Exécution des ordres MT5 : {'ACTIVÉE' if MT5_ORDERS_ENABLED else 'DÉSACTIVÉE (mode scan uniquement)'}")
    last_scan_ts = 0.0
    last_sync_ts = 0.0
    last_alerts_ts = 0.0
    last_metrics_ts = 0.0
    while True:
        try:
            process_mt5_account_checks()
            # 1) Vérifie la file d'ordres MT5 toutes les 10s (ouverture, modif SL/TP, clôture)
            process_mt5_order_queue()

            # 1b) Synchronise Solde / Moyens (Équité) / Marge libre des comptes connectés toutes les 30s
            if time.time() - last_metrics_ts >= 30:
                sync_connected_mt5_accounts_metrics()
                last_metrics_ts = time.time()

            # 2) Vérifie les alertes de prix programmées toutes les 20s (notification uniquement)
            if time.time() - last_alerts_ts >= 20:
                process_price_alerts()
                last_alerts_ts = time.time()

            # 3) Synchronise les TP/SL touchés sur MT5 toutes les 60s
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
