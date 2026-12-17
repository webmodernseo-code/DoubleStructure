"use client";

import { FormEvent, useState } from "react";
import { Lock } from "lucide-react";

export default function LoginPage() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || "Connexion impossible");
      }
      location.assign("/");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Connexion impossible");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-[var(--background)] px-5">
      <form onSubmit={submit} className="ac-card w-full max-w-sm p-7 space-y-5">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-[11.5px] font-mono text-[var(--text-muted)]">
            <span className="size-1.5 rounded-full bg-[var(--brand-primary)]" />
            <span>Double Structure · Terminal</span>
          </div>
          <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-[var(--foreground)]">Connexion</h1>
          <p className="text-[13px] text-[var(--text-secondary)]">Entre le mot de passe du tableau de bord.</p>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="ds-login-password" className="block text-[12px] font-medium text-[var(--text-secondary)]">
            Mot de passe
          </label>
          <input
            id="ds-login-password"
            autoFocus
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="w-full h-11 rounded-[9px] border border-[var(--border-control)] bg-[var(--input-bg)] px-3.5 text-[13.5px] text-[var(--foreground)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--foreground)] transition"
            placeholder="Saisir le mot de passe"
          />
        </div>
        {error && (
          <p role="alert" className="text-[12.5px] text-[var(--danger)]">
            {error}
          </p>
        )}
        <button disabled={busy} className="btn-jade w-full h-11 rounded-[9px] text-[13.5px] font-semibold disabled:opacity-60 cursor-pointer">
          {busy ? "Connexion…" : "Ouvrir le terminal"}
        </button>
        <div className="flex items-center justify-center gap-1.5 pt-1 text-[11.5px] text-[var(--text-muted)]">
          <Lock className="size-3.5" />
          <span>Session chiffrée · Ordres exclusivement manuels</span>
        </div>
      </form>
    </main>
  );
}
