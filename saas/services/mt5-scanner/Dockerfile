FROM ubuntu:24.04

ENV DEBIAN_FRONTEND=noninteractive \
    HOME=/home/worker \
    WINEPREFIX=/home/worker/.wine \
    WINEARCH=win64 \
    WINEDEBUG=-all \
    WINEDLLOVERRIDES="mscoree,mshtml=" \
    PYTHON_VERSION=3.13.17 \
    PYTHONUNBUFFERED=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

RUN dpkg --add-architecture i386 \
    && apt-get update \
    && apt-get install -y --no-install-recommends \
       ca-certificates curl gnupg python3 python3-pip xvfb xauth xdotool \
       fonts-liberation cabextract \
    && mkdir -pm755 /etc/apt/keyrings \
    && curl -fsSL https://dl.winehq.org/wine-builds/winehq.key -o /etc/apt/keyrings/winehq-archive.key \
    && curl -fsSL https://dl.winehq.org/wine-builds/ubuntu/dists/noble/winehq-noble.sources -o /etc/apt/sources.list.d/winehq-noble.sources \
    && apt-get update \
    && apt-get install -y --no-install-recommends winehq-devel libgnutls30t64 \
    && rm -rf /opt/wine-devel/lib/wine/*/*.a /opt/wine-devel/share/man /usr/share/doc /usr/share/man /var/lib/apt/lists/* \
    && useradd --create-home --uid 10001 --shell /usr/sbin/nologin worker \
    && mkdir -p /opt/mt5-wheels /opt/worker \
    && chown -R worker:worker /home/worker /opt/mt5-wheels /opt/worker

WORKDIR /opt/worker
COPY saas/services/mt5-scanner/requirements.txt ./requirements.txt
RUN python3 -m pip download --only-binary=:all: \
      --platform win_amd64 --python-version 3.13 --implementation cp --abi cp313 \
      --dest /opt/mt5-wheels -r requirements.txt

USER worker

RUN set -eux; \
    rm -rf "$WINEPREFIX"; \
    curl --fail --location --retry 3 \
      "https://www.python.org/ftp/python/${PYTHON_VERSION}/python-${PYTHON_VERSION}-amd64.exe" \
      --output /tmp/python-installer.exe; \
    curl --fail --location --retry 3 \
      "https://download.mql5.com/cdn/web/metaquotes.software.corp/mt5/mt5setup.exe" \
      --output /tmp/mt5setup.exe; \
    WINEDLLOVERRIDES="mscoree,mshtml=" xvfb-run -a wineboot --init; \
    timeout 20 wineserver -w || wineserver -k || true; \
    xvfb-run -a winecfg /v win10; \
    timeout 20 wineserver -w || wineserver -k || true; \
    echo '5da012101ba2e17113a9a1cd901e9ce1441086f2b7ecb5de06ec94163899a190  /tmp/python-installer.exe' | sha256sum --check -; \
    xvfb-run -a wine /tmp/python-installer.exe /quiet InstallAllUsers=0 PrependPath=0 Include_launcher=0 Include_test=0 TargetDir='C:\Python313'; \
    Xvfb :99 -screen 0 1024x768x24 & \
    xvfb_pid=$!; \
    sleep 2; \
    DISPLAY=:99 WINEDEBUG=err+all wine /tmp/mt5setup.exe /auto > /tmp/mt5setup.log 2>&1 & \
    mt5_pid=$!; \
    mt5_exe="$WINEPREFIX/drive_c/Program Files/MetaTrader 5/terminal64.exe"; \
    i=0; \
    while [ "$i" -lt 36 ]; do \
      if [ -s "$mt5_exe" ]; then \
        sleep 15; \
        break; \
      fi; \
      if [ "$i" -eq 2 ] || [ "$i" -eq 5 ] || [ "$i" -eq 8 ]; then \
        DISPLAY=:99 xdotool key Return 2>/dev/null || true; \
      fi; \
      if ! kill -0 "$mt5_pid" 2>/dev/null; then \
        break; \
      fi; \
      sleep 5; \
      i=$((i + 1)); \
    done; \
    wineserver -k || true; \
    wait "$mt5_pid" 2>/dev/null || true; \
    kill "$xvfb_pid" 2>/dev/null || true; \
    test -f "$WINEPREFIX/drive_c/Python313/python.exe"; \
    if [ ! -s "$mt5_exe" ]; then \
      echo "=== mt5setup.log ==="; \
      tail -n 80 /tmp/mt5setup.log || true; \
      find "$WINEPREFIX/drive_c" -maxdepth 4 \( -iname '*terminal*' -o -iname '*metatrader*' \) 2>/dev/null || true; \
      exit 1; \
    fi; \
    rm -f /tmp/mt5setup.log; \
    xvfb-run -a wine 'C:\Python313\python.exe' -m pip install --no-cache-dir --no-index --find-links 'Z:\opt\mt5-wheels' -r 'Z:\opt\worker\requirements.txt'; \
    rm -rf /tmp/python-installer.exe /tmp/mt5setup.exe /opt/mt5-wheels/* \
      "$WINEPREFIX/drive_c/users/worker/AppData/Local/Package Cache" \
      "$WINEPREFIX/drive_c/ProgramData/Package Cache" \
      "$WINEPREFIX/drive_c/windows/Installer" \
      "$WINEPREFIX/drive_c/windows/temp/"*; \
    timeout 20 wineboot --shutdown || wineserver -k || true

COPY --chown=worker:worker saas/services/mt5-scanner/scanner.py ./scanner.py
COPY --chown=worker:worker saas/services/mt5-scanner/entrypoint.sh ./entrypoint.sh
RUN chmod 0555 ./entrypoint.sh

ENTRYPOINT ["/opt/worker/entrypoint.sh"]
