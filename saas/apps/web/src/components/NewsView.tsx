"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Calendar, ExternalLink, Globe, RefreshCw } from "lucide-react";
import type { EcoEventItem, NewsArticleItem } from "@/app/api/news/route";
import { PacoBadgeIcon } from "./PremiumIcons";

interface NewsViewProps {
  activePairs: string[];
  onAskPaco: (question: string, contextLabel: string) => void;
}

const CURRENCIES = ["Toutes", "USD", "EUR", "GBP", "JPY", "CAD", "AUD", "NZD", "CHF"] as const;

export function NewsView({ activePairs, onAskPaco }: NewsViewProps) {
  const [subTab, setSubTab] = useState<"calendar" | "news">("calendar");
  const [events, setEvents] = useState<EcoEventItem[]>([]);
  const [articles, setArticles] = useState<NewsArticleItem[]>([]);
  const [cachedAt, setCachedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [currencyFilter, setCurrencyFilter] = useState<string>("Toutes");
  const [criticalOnly, setCriticalOnly] = useState<boolean>(false);
  const [newsCategory, setNewsCategory] = useState<"Toutes" | "Macro & Forex" | "Géopolitique">("Toutes");
  const [lang, setLang] = useState<"fr" | "en">("fr");

  const loadNews = async (forceRefresh = false) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(forceRefresh ? "/api/news?refresh=1" : "/api/news", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Impossible de charger les annonces");
      setEvents(json.events || []);
      setArticles(json.articles || []);
      setCachedAt(json.cachedAt || null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur de chargement");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadNews();
  }, []);

  const activeCurrencies = useMemo(() => {
    const set = new Set<string>();
    for (const p of activePairs) {
      const [base, quote] = p.toUpperCase().split("/");
      if (base) set.add(base);
      if (quote) set.add(quote);
    }
    return set;
  }, [activePairs]);

  const upcomingRisks = useMemo(() => {
    const now = Date.now();
    const horizon = now + 24 * 3600 * 1000;
    return events.filter((ev) => {
      const ts = new Date(ev.date).getTime();
      return ev.isDsCritical && ts >= now - 30 * 60 * 1000 && ts <= horizon && activeCurrencies.has(ev.currency);
    });
  }, [events, activeCurrencies]);

  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      if (currencyFilter !== "Toutes" && ev.currency !== currencyFilter) return false;
      if (criticalOnly && !ev.isDsCritical) return false;
      return true;
    });
  }, [events, currencyFilter, criticalOnly]);

  const filteredArticles = useMemo(() => {
    return articles.filter((a) => {
      if (newsCategory !== "Toutes" && a.category !== newsCategory) return false;
      return true;
    });
  }, [articles, newsCategory]);

  const formatParis = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return new Intl.DateTimeFormat("fr-FR", {
      timeZone: "Europe/Paris",
      weekday: "short",
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(d);
  };

  return (
    <div className="space-y-5">
      {/* Top sub-tabs + refresh */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="inline-flex rounded-[11px] border border-[var(--border)] bg-[var(--surface)] p-1 text-[12.5px]">
          <button
            type="button"
            onClick={() => setSubTab("calendar")}
            className={`inline-flex items-center gap-1.5 h-8 px-3.5 rounded-[8px] font-medium transition cursor-pointer ${
              subTab === "calendar"
                ? "pill-active shadow-2xs"
                : "text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
            }`}
          >
            <Calendar className="size-3.5" />
            Calendrier économique ({events.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab("news")}
            className={`inline-flex items-center gap-1.5 h-8 px-3.5 rounded-[8px] font-medium transition cursor-pointer ${
              subTab === "news"
                ? "pill-active shadow-2xs"
                : "text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
            }`}
          >
            <Globe className="size-3.5" />
            Actualités éco &amp; géopolitique ({articles.length})
          </button>
        </div>

        <div className="flex items-center gap-2 text-[12px] text-[var(--text-muted)]">
          <div
            role="group"
            aria-label="Langue des titres"
            className="inline-flex items-center gap-0.5 rounded-[9px] border border-[var(--border)] bg-[var(--surface)] p-0.5 text-[11.5px] shrink-0"
          >
            <button
              type="button"
              onClick={() => setLang("fr")}
              className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-[7px] font-medium whitespace-nowrap transition cursor-pointer ${
                lang === "fr" ? "pill-active" : "text-[var(--text-secondary)] hover:text-[var(--foreground)]"
              }`}
            >
              <svg
                viewBox="0 0 21 15"
                width="15"
                height="11"
                style={{ width: 15, height: 11, borderRadius: 2, flexShrink: 0 }}
                aria-hidden="true"
              >
                <rect width="7" height="15" fill="#002395" />
                <rect x="7" width="7" height="15" fill="#FFFFFF" />
                <rect x="14" width="7" height="15" fill="#ED2939" />
              </svg>
              <span>FR</span>
            </button>
            <button
              type="button"
              onClick={() => setLang("en")}
              className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-[7px] font-medium whitespace-nowrap transition cursor-pointer ${
                lang === "en" ? "pill-active" : "text-[var(--text-secondary)] hover:text-[var(--foreground)]"
              }`}
            >
              <svg
                viewBox="0 0 21 15"
                width="15"
                height="11"
                style={{ width: 15, height: 11, borderRadius: 2, flexShrink: 0 }}
                aria-hidden="true"
              >
                <rect width="21" height="15" fill="#012169" />
                <path d="M0 0L21 15M21 0L0 15" stroke="#FFFFFF" strokeWidth="2.8" />
                <path d="M0 0L21 15M21 0L0 15" stroke="#C8102E" strokeWidth="1.4" />
                <path d="M10.5 0V15M0 7.5H21" stroke="#FFFFFF" strokeWidth="4.4" />
                <path d="M10.5 0V15M0 7.5H21" stroke="#C8102E" strokeWidth="2.4" />
              </svg>
              <span>EN</span>
            </button>
          </div>
          {cachedAt && (
            <span className="hidden sm:inline font-mono text-[11px]">
              MAJ {new Date(cachedAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
            </span>
          )}
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadNews(true)}
            className="btn-surface inline-flex items-center gap-1.5 h-8 px-3 text-[12px] font-medium cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
            Actualiser
          </button>
        </div>
      </div>

      {/* Warning banner if high-impact news affects active Pipeline/Journal pairs in next 24h */}
      {upcomingRisks.length > 0 && (
        <div className="rounded-[12px] border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-[12.5px] text-[var(--danger)]">
            <AlertTriangle className="size-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">
                {upcomingRisks.length} annonce(s) majeure(s) dans les 24h sur vos devises actives
              </p>
              <p className="text-[12px] opacity-90 mt-0.5">
                {upcomingRisks
                  .slice(0, 3)
                  .map((e) => `${e.currency} · ${e.title} (${formatParis(e.date)})`)
                  .join(" · ")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              onAskPaco(
                `Ces annonces majeures arrivent dans les 24h : ${upcomingRisks
                  .slice(0, 4)
                  .map((e) => `${e.currency} ${e.title} à ${formatParis(e.date)}`)
                  .join(", ")}. Comment dois-je gérer mes opportunités et trades en cours selon ma stratégie Double Structure ?`,
                "Annonces majeures · 24h"
              )
            }
            className="btn-surface inline-flex items-center gap-1.5 h-8 px-3 text-[12px] font-medium cursor-pointer"
          >
            <PacoBadgeIcon active />
            Demander à Paco
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-[10px] border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-[12.5px] text-[var(--danger)]">
          {error}
        </div>
      )}

      {subTab === "calendar" ? (
        <div className="space-y-4">
          {/* Filters */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1">
              {CURRENCIES.map((cur) => (
                <button
                  key={cur}
                  type="button"
                  onClick={() => setCurrencyFilter(cur)}
                  className={`h-7 px-2.5 rounded-[8px] text-[12px] font-medium border transition cursor-pointer ${
                    currencyFilter === cur
                      ? "pill-active border-transparent"
                      : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
                  }`}
                >
                  {cur}
                </button>
              ))}
            </div>

            <label className="inline-flex items-center gap-2 text-[12.5px] text-[var(--text-secondary)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={criticalOnly}
                onChange={(e) => setCriticalOnly(e.target.checked)}
                className="rounded accent-[var(--brand-primary)]"
              />
              Annonces critiques Double Structure uniquement (NFP, CPI, FOMC, taux…)
            </label>
          </div>

          {/* Calendar Table */}
          <div className="ac-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--sidebar)]">
                    <th className="py-2.5 px-4">Date (Paris)</th>
                    <th className="py-2.5 px-3">Devise</th>
                    <th className="py-2.5 px-3">Impact</th>
                    <th className="py-2.5 px-4">Annonce économique</th>
                    <th className="py-2.5 px-3 text-right">Prévu / Préc.</th>
                    <th className="py-2.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {loading && filteredEvents.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-[13px] text-[var(--text-muted)]">
                        Chargement du calendrier économique Forex…
                      </td>
                    </tr>
                  ) : filteredEvents.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-[13px] text-[var(--text-muted)]">
                        Aucune annonce trouvée pour ce filtre.
                      </td>
                    </tr>
                  ) : (
                    filteredEvents.slice(0, 60).map((ev) => {
                      const isPast = new Date(ev.date).getTime() < Date.now();
                      return (
                        <tr
                          key={ev.id}
                          className={`transition hover:bg-[var(--surface-hover)] ${isPast ? "opacity-60" : ""}`}
                        >
                          <td className="py-2.5 px-4 font-mono text-[12px] text-[var(--text-secondary)] whitespace-nowrap">
                            {formatParis(ev.date)}
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-[6px] font-mono text-[11.5px] font-semibold ${
                                activeCurrencies.has(ev.currency)
                                  ? "bg-[var(--brand-soft)] text-[var(--brand-text)]"
                                  : "bg-[var(--surface-inset)] text-[var(--foreground)]"
                              }`}
                            >
                              {ev.currency}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                                ev.impact === "High"
                                  ? "bg-[var(--danger-bg)] text-[var(--danger)] border-[var(--danger-border)]"
                                  : ev.impact === "Medium"
                                  ? "bg-[var(--warning-bg)] text-[var(--warning)] border-[var(--warning-border)]"
                                  : "bg-[var(--surface-inset)] text-[var(--text-muted)] border-[var(--border)]"
                              }`}
                            >
                              {ev.impact === "High" ? "Fort" : ev.impact === "Medium" ? "Moyen" : ev.impact === "Holiday" ? "Férié" : "Faible"}
                            </span>
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-medium text-[var(--foreground)]">
                                {lang === "fr" ? ev.titleFr || ev.title : ev.title}
                              </span>
                              {ev.isDsCritical && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[var(--danger-bg)] text-[var(--danger)] border border-[var(--danger-border)]">
                                  Éviter entrée DS
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-[12px] text-[var(--text-secondary)] whitespace-nowrap">
                            {ev.forecast || "—"} / {ev.previous || "—"}
                          </td>
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() =>
                                onAskPaco(
                                  `Explique-moi l'impact potentiel de l'annonce "${ev.title}" (${ev.currency}, impact ${ev.impact}, prévu ${ev.forecast || "N/A"} vs précédent ${ev.previous || "N/A"}) prévue le ${formatParis(ev.date)} sur les paires Forex de ma stratégie Double Structure.`,
                                  `Annonce · ${ev.currency}`
                                )
                              }
                              className="btn-surface inline-flex items-center gap-1 h-7 px-2.5 text-[11.5px] font-medium cursor-pointer"
                            >
                              <PacoBadgeIcon active />
                              Paco
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* Geopolitical & Macro FX News sub-tab */
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(["Toutes", "Macro & Forex", "Géopolitique"] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setNewsCategory(cat)}
                  className={`h-8 px-3 rounded-[9px] text-[12.5px] font-medium border transition cursor-pointer ${
                    newsCategory === cat
                      ? "pill-active border-transparent"
                      : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <span className="text-[11.5px] text-[var(--text-muted)]">
              Rotation hebdomadaire · articles de moins de 7 jours
            </span>
          </div>

          {loading && filteredArticles.length === 0 ? (
            <div className="ac-card p-8 text-center text-[13px] text-[var(--text-muted)]">
              Chargement des actualités économiques et géopolitiques…
            </div>
          ) : filteredArticles.length === 0 ? (
            <div className="ac-card p-8 text-center text-[13px] text-[var(--text-muted)]">
              Aucune actualité disponible pour cette catégorie.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredArticles.map((art) => (
                <article key={art.id} className="ac-card overflow-hidden flex flex-col justify-between">
                  <div className="p-4 flex gap-3.5 items-start">
                    {art.imageUrl && (
                      <a
                        href={art.link}
                        target="_blank"
                        rel="noreferrer"
                        className="shrink-0 w-28 h-20 sm:w-32 sm:h-24 overflow-hidden rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-inset)]"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={art.imageUrl}
                          alt={art.title}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            (e.currentTarget.parentElement as HTMLElement | null)?.classList.add("hidden");
                          }}
                          className="w-full h-full object-cover transition-transform duration-300 hover:scale-[1.03]"
                        />
                      </a>
                    )}
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-[var(--brand-text)]">{art.source}</span>
                          <span className="text-[var(--text-muted)]">·</span>
                          <span className="text-[var(--text-muted)] font-mono">{formatParis(art.publishedAt)}</span>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium border ${
                            art.category === "Géopolitique"
                              ? "bg-[var(--warning-bg)] text-[var(--warning)] border-[var(--warning-border)]"
                              : "bg-[var(--surface-inset)] text-[var(--text-secondary)] border-[var(--border)]"
                          }`}
                        >
                          {art.category}
                        </span>
                      </div>

                      <h3 className="text-[13.5px] font-semibold text-[var(--foreground)] leading-snug">
                        {lang === "fr" ? art.titleFr || art.title : art.title}
                      </h3>
                      {(art.summary || art.summaryFr) && (
                        <p className="text-[12px] text-[var(--text-secondary)] leading-relaxed line-clamp-2">
                          {lang === "fr" ? art.summaryFr || art.summary : art.summary}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="px-4 py-2.5 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1">
                      {art.tags.map((tag) => (
                        <span
                          key={tag}
                          className="px-2 py-0.5 rounded-[6px] bg-[var(--surface-inset)] border border-[var(--border-subtle)] font-mono text-[10.5px] text-[var(--text-secondary)]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onAskPaco(
                            `Voici une actualité (${art.source}) : "${art.title}". Résumé : "${art.summary}". Quel peut être l'impact sur le Forex et mes setups Double Structure ?`,
                            `Actualité · ${art.category}`
                          )
                        }
                        className="btn-surface inline-flex items-center gap-1 h-7 px-2.5 text-[11.5px] font-medium cursor-pointer"
                      >
                        <PacoBadgeIcon active />
                        Impact Paco
                      </button>
                      <a
                        href={art.link}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--brand-text)] hover:underline"
                      >
                        Lire
                        <ExternalLink className="size-3" />
                      </a>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
