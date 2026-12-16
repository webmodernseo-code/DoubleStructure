"use client";

import { FormEvent, useState } from "react";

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
        <div>
          <p className="text-[12px] uppercase tracking-[0.18em] text-[var(--text-muted)]">Double Structure</p>
          <h1 className="mt-2 text-[24px] font-semibold">Connexion</h1>
          <p className="mt-2 text-[13px] text-[var(--text-secondary)]">Entre le mot de passe du tableau de bord.</p>
        </div>
        <input autoFocus type="password" autoComplete="current-password" required
          value={password} onChange={(event) => setPassword(event.target.value)}
          className="w-full h-11 rounded-lg border border-[var(--border-control)] bg-[var(--surface)] px-3 text-sm"
          placeholder="Mot de passe" />
        {error && <p role="alert" className="text-sm text-red-500">{error}</p>}
        <button disabled={busy} className="btn-jade w-full h-11 rounded-lg font-medium disabled:opacity-60">
          {busy ? "Connexion…" : "Ouvrir mon tableau de bord"}
        </button>
      </form>
    </main>
  );
}
