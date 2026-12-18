"use client";

import { FormEvent, useEffect, useState } from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";

export default function LoginPage() {
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (
      process.env.NODE_ENV === "development" &&
      ["localhost", "127.0.0.1"].includes(window.location.hostname) &&
      process.env.NEXT_PUBLIC_LOCAL_DEV_PASSWORD
    ) {
      setPassword(process.env.NEXT_PUBLIC_LOCAL_DEV_PASSWORD);
    }
  }, []);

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
    <main className="relative min-h-screen w-full overflow-hidden bg-[#0A0E0D] text-[#F5F5F5] flex flex-col justify-between px-5 py-6 sm:px-10 sm:py-8">
      {/* Atmospheric Deep-Pine spotlights (divinexpress.fr #16423C / #2B6B61 / #0D2723) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 62% 46% at 12% 0%, rgba(43, 107, 97, 0.30), transparent 72%), radial-gradient(ellipse 40% 34% at 50% 0%, rgba(61, 131, 120, 0.12), transparent 70%), radial-gradient(ellipse 50% 40% at 88% 100%, rgba(22, 66, 60, 0.22), transparent 70%)",
        }}
      />

      {/* Centered floating dark glass card with prominent centered logo above */}
      <section className="relative z-10 my-auto flex w-full flex-col items-center justify-center py-8 gap-6">
        <div className="flex flex-col items-center gap-2.5 text-center">
          <BrandLogo className="size-16 drop-shadow-[0_10px_28px_rgba(0,127,95,0.4)]" />
          <span className="text-[19px] font-semibold tracking-[-0.03em] text-[#F4F7F5]">
            Double Structure
          </span>
        </div>

        <form
          onSubmit={submit}
          className="w-full max-w-[400px] rounded-[20px] border border-[#22302B]/80 bg-[#0F1311]/92 p-7 sm:p-9 shadow-[0_24px_60px_-15px_rgba(0,0,0,0.8),inset_0_1px_0_rgba(255,255,255,0.05)] backdrop-blur-md space-y-6"
        >
          <div className="space-y-1.5 text-center">
            <h1 className="text-[22px] font-bold tracking-[-0.03em] text-[#F4F7F5] leading-tight">
              Bon retour
            </h1>
            <p className="text-[13px] leading-relaxed text-[#8C9993]">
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
                className="w-full h-11 rounded-[11px] border border-[#222C28] bg-[#141A17] px-3.5 pr-11 text-[13.5px] text-[#F4F7F5] placeholder:text-[#65736D] focus:outline-none focus:border-[#007F5F] focus:ring-2 focus:ring-[#007F5F]/25 transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex size-8 items-center justify-center rounded-lg text-[#75857E] hover:text-white transition cursor-pointer"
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
            className="w-full h-11 rounded-[10px] border border-[#3D8378]/50 bg-gradient-to-br from-[#2B6B61] to-[#16423C] text-[14px] font-medium text-white shadow-[0_10px_25px_-5px_rgba(22,66,60,0.55),inset_0_1px_0_rgba(255,255,255,0.18)] hover:from-[#3D8378] hover:to-[#2B6B61] active:scale-[0.99] transition disabled:opacity-60 cursor-pointer"
          >
            {busy ? "Connexion…" : "Se connecter"}
          </button>

          <div className="pt-2 border-t border-[#1D2723] flex items-center justify-center gap-1.5 text-[11.5px] text-[#75857E]">
            <Lock className="size-3.5 shrink-0" />
            <span>Session chiffrée · Ordres exclusivement manuels</span>
          </div>
        </form>
      </section>

      <footer className="relative z-10 text-center text-[11.5px] text-[#52605A]">
        Double Structure · Terminal Swing Forex
      </footer>
    </main>
  );
}
