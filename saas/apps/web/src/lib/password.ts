import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const encoder = new TextEncoder();

export function hashDashboardPassword(plain: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(plain, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

export function verifyDashboardPassword(
  submitted: string,
  storedHash: string | null | undefined,
  envPassword: string | undefined
): boolean {
  if (!submitted) return false;

  if (typeof storedHash === "string" && storedHash.startsWith("scrypt:")) {
    const parts = storedHash.split(":");
    if (parts.length !== 3) return false;
    const [, salt, expectedHex] = parts;
    if (!salt || !expectedHex) return false;
    try {
      const actualBuf = scryptSync(submitted, salt, 64);
      const expectedBuf = Buffer.from(expectedHex, "hex");
      return actualBuf.length === expectedBuf.length && timingSafeEqual(actualBuf, expectedBuf);
    } catch {
      return false;
    }
  }

  if (!envPassword) return false;
  const expectedBytes = encoder.encode(envPassword);
  const actualBytes = encoder.encode(submitted);
  return expectedBytes.length === actualBytes.length && timingSafeEqual(expectedBytes, actualBytes);
}
