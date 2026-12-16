"""Read only the current demo account. Never log in, select symbols or trade."""
import json
import os
from pathlib import Path
import time


def snapshot(mt5, path, portable=False):
    if not mt5.initialize(str(path), timeout=6000, portable=portable):
        return {"state": "unavailable"}
    try:
        terminal = mt5.terminal_info()
        account = mt5.account_info()
        if not terminal or not terminal.connected or not account:
            return {"state": "offline"}
        if account.trade_mode != mt5.ACCOUNT_TRADE_MODE_DEMO or account.server != "MetaQuotes-Demo":
            return {"state": "wrong_account"}
        positions = mt5.positions_get()
        current = mt5.account_info()
        if (positions is None or not current or current.login != account.login
                or current.server != account.server or current.trade_mode != account.trade_mode):
            return {"state": "offline"}
        return {"state": "connected", "at": int(time.time() * 1000),
                "balance": current.balance, "equity": current.equity,
                "currency": current.currency, "positions": len(positions)}
    finally:
        mt5.shutdown()


if __name__ == "__main__":
    import MetaTrader5 as api
    portable = os.environ.get("DS_PORTABLE") == "1"
    path = (Path(r"Z:\work\terminal64.exe") if portable else
            Path(os.environ["APPDATA"]) / "MetaTrader 5" / "terminal64.exe")
    print(json.dumps(snapshot(api, path, portable), allow_nan=False))
