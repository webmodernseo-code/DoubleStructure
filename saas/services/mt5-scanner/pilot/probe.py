"""Offline trial only. No account login, external requests or order submission."""
import sys
print("Python", sys.version, flush=True)
import MetaTrader5 as mt5
print("MetaTrader5", mt5.__version__, flush=True)
import scanner
print("Scanner loaded", len(scanner.PAIRS_28), flush=True)
import time
start = time.monotonic()
count = 0
for pair in scanner.PAIRS_28:
    for tf in ("M30", "H1", "H2", "H4"):
        prices = scanner.np.linspace(1.1, 1.15, 160)
        frame = scanner.pd.DataFrame(dict(
            time=scanner.np.arange(160), open=prices, high=prices + .001,
            low=prices - .001, close=prices,
        ))
        scanner.analyze_dataframe(pair, tf, frame, 0, 0)
        count += 1
print("Synthetic series:", count, "seconds:", time.monotonic() - start, flush=True)
if not mt5.initialize(r"Z:\work\terminal64.exe", portable=True, timeout=90000):
    raise SystemExit(str(mt5.last_error()))
try:
    print("IPC OK", mt5.version(), flush=True)
finally:
    mt5.shutdown()
