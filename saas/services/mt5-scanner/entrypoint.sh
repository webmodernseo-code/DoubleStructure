#!/bin/sh
set -eu

export WINEDEBUG="${WINEDEBUG:--all}"
export OPENBLAS_NUM_THREADS="${OPENBLAS_NUM_THREADS:-1}"
export OMP_NUM_THREADS="${OMP_NUM_THREADS:-1}"
export MT5_TERMINAL_PATH="${MT5_TERMINAL_PATH:-C:\Program Files\MetaTrader 5\terminal64.exe}"

# Active Algo Trading dans MetaTrader 5 (mode portable) pour autoriser mt5.order_send()
MT5_CONFIG_DIR="${WINEPREFIX:-/home/worker/.wine}/drive_c/Program Files/MetaTrader 5/Config"
MT5_COMMON_INI="${MT5_CONFIG_DIR}/common.ini"
mkdir -p "$MT5_CONFIG_DIR"
if [ ! -f "$MT5_COMMON_INI" ] || ! grep -qi "^Enabled=1" "$MT5_COMMON_INI" 2>/dev/null; then
  printf '\n[Experts]\nEnabled=1\nAllowLiveTrading=1\nAllowDllImport=0\n' >> "$MT5_COMMON_INI"
fi

printf '%s\n' "$$" > /tmp/worker.pid
exec xvfb-run -a wine 'C:\Python313\python.exe' -u 'Z:\opt\worker\scanner.py'
