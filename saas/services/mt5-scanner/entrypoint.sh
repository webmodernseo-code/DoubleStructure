#!/bin/sh
set -eu

export WINEDEBUG="${WINEDEBUG:--all}"
export OPENBLAS_NUM_THREADS="${OPENBLAS_NUM_THREADS:-1}"
export OMP_NUM_THREADS="${OMP_NUM_THREADS:-1}"
export MT5_TERMINAL_PATH="${MT5_TERMINAL_PATH:-C:\Program Files\MetaTrader 5\terminal64.exe}"

printf '%s\n' "$$" > /tmp/worker.pid
exec xvfb-run -a wine 'C:\Python313\python.exe' -u 'Z:\opt\worker\scanner.py'
