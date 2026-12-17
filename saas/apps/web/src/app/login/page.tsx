"use client";

import { FormEvent, useState } from "react";
import { Eye, EyeOff, Lock } from "lucide-react";

export default function LoginPage() {
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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
        throw new Error(result.error || "Mot de passe incorrect");
      }
      location.assign("/");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Connexion impossible");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="relative min-h-screen w-full overflow-hidden bg-[#0C0D10] text-[#F2F4F7] flex flex-col justify-between px-5 py-6 sm:px-10 sm:py-8">
      {/* Subtle atmospheric top-left & center spotlights */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 58% 42% at 14% 0%, rgba(56, 102, 188, 0.22), transparent 72%), radial-gradient(ellipse 36% 32% at 50% 0%, rgba(255, 255, 255, 0.06), transparent 70%)",
        }}
      />

      {/* Top-left brand mark */}
      <header className="relative z-10 flex items-center">
        <div className="inline-flex items-center gap-2.5">
          <span className="inline-flex size-8 items-center justify-center rounded-[9px] border border-white/10 bg-white/[0.04] text-white">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M4 17l5-5 4 4 7-9" />
              <path d="M15 7h5v5" />
            </svg>
          </span>
          <span className="text-[15px] font-semibold tracking-[-0.025em] text-white">
            Double Structure
          </span>
        </div>
      </header>

      {/* Centered floating dark glass card */}
      <section className="relative z-10 my-auto flex w-full items-center justify-center py-8">
        <form
          onSubmit={submit}
          className="w-full max-w-[400px] rounded-[20px] border border-white/[0.08] bg-[#14151A]/90 p-7 sm:p-9 shadow-[0_24px_60px_-15px_rgba(0,0,0,0.75)] backdrop-blur-md space-y-6"
        >
          <div className="space-y-2">
            <h1 className="text-[24px] font-bold tracking-[-0.03em] text-white leading-tight">
              Bon retour
            </h1>
            <p className="text-[13px] leading-relaxed text-[#8E95A2]">
              Accède à ton terminal privé pour piloter ton risque, ton pipeline MT5 et Paco.
            </p>
          </div>

          <div className="space-y-3">
            <div className="relative">
              <label htmlFor="ds-login-password" className="sr-only">
                Mot de passe
              </label>
              <input
                id="ds-login-password"
                autoFocus
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Mot de passe du terminal"
                className="w-full h-11 rounded-[11px] border border-white/[0.08] bg-[#1B1D24] px-3.5 pr-11 text-[13.5px] text-white placeholder:text-[#6B7280] focus:outline-none focus:border-[#3B76F6]/80 focus:ring-2 focus:ring-[#3B76F6]/20 transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex size-8 items-center justify-center rounded-lg text-[#7B8290] hover:text-white transition cursor-pointer"
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>

            {error && (
              <p role="alert" className="text-[12.5px] text-[#F87171]">
                {error}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full h-11 rounded-[11px] bg-gradient-to-b from-[#3B76F6] to-[#2459DF] text-[14px] font-semibold text-white shadow-[0_8px_24px_-6px_rgba(45,104,243,0.6),inset_0_1px_0_rgba(255,255,255,0.24)] hover:brightness-110 active:scale-[0.99] transition disabled:opacity-60 cursor-pointer"
          >
            {busy ? "Connexion…" : "Se connecter"}
          </button>

          <div className="pt-2 border-t border-white/[0.06] flex items-center justify-center gap-1.5 text-[11.5px] text-[#7B8290]">
            <Lock className="size-3.5 shrink-0" />
            <span>Session chiffrée · Ordres exclusivement manuels</span>
          </div>
        </form>
      </section>

      <footer className="relative z-10 text-center text-[11.5px] text-[#555B66]">
        Double Structure · Terminal Swing Forex
      </footer>
    </main>
  );
}
