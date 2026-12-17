import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

function encryptionKey(): Buffer {
  const raw = process.env.MT5_CREDENTIALS_KEY?.trim() ?? "";
  if (!/^[a-fA-F0-9]{64}$/.test(raw)) {
    throw new Error("MT5_CREDENTIALS_KEY doit être une clé secrète hexadécimale de 64 caractères.");
  }
  return Buffer.from(raw, "hex");
}

export function encryptMt5Password(password: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(password, "utf8"), cipher.final()]);
  return {
    ciphertext: ciphertext.toString("base64"),
    iv: iv.toString("base64"),
    tag: cipher.getAuthTag().toString("base64"),
  };
}

export function decryptMt5Password(account: {
  password_ciphertext: string;
  password_iv: string;
  password_tag: string;
}): string {
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(account.password_iv, "base64"));
  decipher.setAuthTag(Buffer.from(account.password_tag, "base64"));
  return Buffer.concat([
    decipher.update(Buffer.from(account.password_ciphertext, "base64")),
    decipher.final(),
  ]).toString("utf8");
}
