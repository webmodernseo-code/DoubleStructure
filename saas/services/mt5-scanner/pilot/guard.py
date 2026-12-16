"""One offline MT5 trial. Run on the Linux host, never in the app container."""
import fcntl
import os
from pathlib import Path
import subprocess
import time

ROOT = Path(__file__).resolve().parent


def memory():
    for line in Path("/proc/meminfo").read_text().splitlines():
        if line.startswith("MemAvailable:"):
            return int(line.split()[1]) // 1024
    raise RuntimeError("MemAvailable unavailable")


def docker(*args):
    return subprocess.check_output(["docker", *args], text=True, timeout=15).strip()


def main():
    with (ROOT / "pilot.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        if memory() < 1900 or os.getloadavg()[0] >= 1.2:
            raise SystemExit("Deferred: host busy")
        cid = docker(
            "run", "-d", "--name", "ds-offline", "--network=none", "--init",
            "--memory=1g", "--memory-swap=1g", "--cpus=0.5", "--cpu-shares=128",
            "--pids-limit=160", "--cap-drop=ALL", "--security-opt=no-new-privileges",
            "--log-opt=max-size=3m", "--log-opt=max-file=2", "--read-only",
            "--tmpfs=/tmp:rw,size=64m,mode=1777", "--user", f"{os.getuid()}:{os.getgid()}",
            "-v", f"{ROOT}/runtime:/work", "-w", "/work", "-e", "HOME=/work",
            "-e", "WINEPREFIX=/work/prefix", "-e", "WINEDEBUG=-all",
            "-e", "OPENBLAS_NUM_THREADS=1", "-e", "OMP_NUM_THREADS=1",
            "-e", "WINEDLLOVERRIDES=mscoree,mshtml=",
            "ds-wine:stable", "timeout", "-k", "5", "210", "xvfb-run", "-a",
            "/opt/wine-stable/bin/wine", "python/python.exe", "probe.py"
        )
        try:
            start = time.monotonic()
            minimum = memory()
            while docker("inspect", "-f", "{{.State.Running}}", cid) == "true":
                minimum = min(minimum, memory())
                if minimum < 900 or os.getloadavg()[0] > 2.5 or time.monotonic() - start > 220:
                    raise SystemExit("Stopped: resource or time limit")
                time.sleep(2)
            print("Minimum available host RAM (MiB):", minimum)
            print(docker("logs", "--tail", "20", cid))
            raise SystemExit(int(docker("inspect", "-f", "{{.State.ExitCode}}", cid)))
        finally:
            docker("stop", "-t", "3", cid)
            docker("rm", cid)


if __name__ == "__main__":
    main()
