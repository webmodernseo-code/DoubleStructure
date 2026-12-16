import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
const run = promisify(execFile);
let pending: Promise<object> | undefined;

async function readDemo() {
  const { stdout: processes } = await run(path.join(process.env.SystemRoot!, "System32/tasklist.exe"),
    ["/FI", "IMAGENAME eq terminal64.exe", "/NH"], { windowsHide: true, timeout: 3500 });
  if (!/terminal64\.exe/i.test(processes)) return { state: "offline" };
  const dir = path.resolve(process.cwd(), "../../services/mt5-scanner");
  const { stdout } = await run(path.join(dir, ".venv/Scripts/python.exe"),
    ["-I", path.join(dir, "read_account.py")],
    { timeout: 12500, windowsHide: true, maxBuffer: 4096,
      env: { NODE_ENV: process.env.NODE_ENV, APPDATA: process.env.APPDATA, SystemRoot: process.env.SystemRoot,
        USERPROFILE: process.env.USERPROFILE, LOCALAPPDATA: process.env.LOCALAPPDATA,
        TEMP: process.env.TEMP, TMP: process.env.TMP, PATH: process.env.PATH } });
  return JSON.parse(stdout);
}

export async function GET(req: NextRequest) {
  if (process.platform !== "win32" || process.env.DS_LOCAL_MT5 !== "1" ||
      !/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(req.headers.get("host") ?? "") ||
      req.headers.get("x-ds-local") !== "1") {
    return NextResponse.json({ state: "disabled" }, { status: 403 });
  }
  pending ??= readDemo().catch(() => ({ state: "unavailable" }))
    .finally(() => { pending = undefined; });
  return NextResponse.json(await pending, { headers: { "Cache-Control": "no-store" } });
}
