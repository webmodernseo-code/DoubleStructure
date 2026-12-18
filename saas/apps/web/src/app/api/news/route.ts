import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const ALLOWED_CURRENCIES = new Set(["USD", "EUR", "GBP", "JPY", "CAD", "AUD", "NZD", "CHF"]);
const DS_FORBIDDEN_REGEX =
  /\b(non-?farm|nfp|cpi|ppi|fomc|interest rate|rate decision|cash rate|official bank rate|monetary policy|ecb|boe|boj|fed|powell|lagarde|unemployment|employment change|gdp|pce|retail sales|pmi)\b/i;

export interface EcoEventItem {
  id: string;
  title: string;
  titleFr?: string;
  currency: string;
  date: string;
  impact: "High" | "Medium" | "Low" | "Holiday";
  forecast: string;
  previous: string;
  isDsCritical: boolean;
}

export interface NewsArticleItem {
  id: string;
  title: string;
  titleFr?: string;
  summary: string;
  summaryFr?: string;
  link: string;
  imageUrl: string | null;
  source: string;
  publishedAt: string;
  tags: string[];
  category: "Macro & Forex" | "Géopolitique";
}

interface NewsCache {
  fetchedAt: number;
  events: EcoEventItem[];
  articles: NewsArticleItem[];
}

let memoryCache: NewsCache | null = null;
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

function decodeXmlEntities(str: string): string {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function detectTags(text: string): { tags: string[]; category: "Macro & Forex" | "Géopolitique" } {
  const tags: string[] = [];
  const lower = text.toLowerCase();
  if (/\b(usd|dollar|fed|fomc|powell|us |u\.s\.|treasury|wall street)\b/i.test(text)) tags.push("USD");
  if (/\b(eur|euro|ecb|bce|lagarde|eurozone|germany|france)\b/i.test(text)) tags.push("EUR");
  if (/\b(gbp|pound|sterling|boe|bank of england|uk |britain)\b/i.test(text)) tags.push("GBP");
  if (/\b(jpy|yen|boj|bank of japan|japan|tokyo)\b/i.test(text)) tags.push("JPY");
  if (/\b(cad|loonie|boc|bank of canada|canada)\b/i.test(text)) tags.push("CAD");
  if (/\b(aud|aussie|rba|australia)\b/i.test(text)) tags.push("AUD");
  if (/\b(nzd|kiwi|rbnz|new zealand)\b/i.test(text)) tags.push("NZD");
  if (/\b(chf|franc|snb|swiss|switzerland)\b/i.test(text)) tags.push("CHF");

  const isGeo =
    /\b(war|guerre|tariff|tarif|sanction|china|chine|russia|russie|middle east|iran|israel|ukraine|opec|oil|pétrole|trump|election|geopolit|conflict|trade deal|trade war|nato|g7|brics)\b/i.test(
      lower
    );
  if (isGeo) tags.push("Géopolitique");

  return {
    tags: Array.from(new Set(tags)).slice(0, 4),
    category: isGeo ? "Géopolitique" : "Macro & Forex",
  };
}

async function fetchForexFactoryCalendar(): Promise<EcoEventItem[]> {
  const urls = [
    "https://nfs.faireconomy.media/ff_calendar_thisweek.json",
    "https://nfs.faireconomy.media/ff_calendar_nextweek.json",
  ];
  const results: EcoEventItem[] = [];
  const seen = new Set<string>();

  for (const url of urls) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": "DoubleStructure-Terminal/1.0" },
        signal: AbortSignal.timeout(6000),
      });
      if (!res.ok) continue;
      const data = await res.json();
      if (!Array.isArray(data)) continue;
      for (const raw of data) {
        const currency = String(raw.country || "").toUpperCase();
        if (!ALLOWED_CURRENCIES.has(currency)) continue;
        const title = String(raw.title || "").trim();
        const date = String(raw.date || "").trim();
        if (!title || !date) continue;
        const key = `${currency}|${date}|${title}`;
        if (seen.has(key)) continue;
        seen.add(key);

        const impactRaw = String(raw.impact || "Low");
        const impact: EcoEventItem["impact"] =
          impactRaw === "High" || impactRaw === "Medium" || impactRaw === "Holiday" ? impactRaw : "Low";

        results.push({
          id: key,
          title,
          currency,
          date,
          impact,
          forecast: String(raw.forecast || "").trim(),
          previous: String(raw.previous || "").trim(),
          isDsCritical: impact === "High" || DS_FORBIDDEN_REGEX.test(title),
        });
      }
    } catch {
      // Continue with partial feed
    }
  }

  return results.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
}

function extractRssImage(block: string): string | null {
  const patterns = [
    /<media:thumbnail[^>]+url=["']([^"']+)["']/i,
    /<media:content[^>]+url=["']([^"']+)["']/i,
    /<enclosure[^>]+url=["']([^"']+)["'][^>]*type=["']image\//i,
    /<enclosure[^>]+type=["']image\/[^"']*["'][^>]+url=["']([^"']+)["']/i,
    /<img[^>]+src=["']([^"']+)["']/i,
  ];
  for (const re of patterns) {
    const m = block.match(re);
    if (m && m[1] && /^https?:\/\//i.test(m[1])) {
      return m[1].replace(/&amp;/g, "&").trim();
    }
  }
  return null;
}

async function fetchRssFeed(url: string, source: string): Promise<NewsArticleItem[]> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 DoubleStructure-Terminal/1.0" },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const itemMatches = xml.match(/<item[\s\S]*?<\/item>/gi) || [];
    const articles: NewsArticleItem[] = [];
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    const cutoffTs = Date.now() - sevenDaysMs;

    for (const block of itemMatches.slice(0, 18)) {
      const titleMatch = block.match(/<title>([\s\S]*?)<\/title>/i);
      const linkMatch = block.match(/<link>([\s\S]*?)<\/link>/i);
      const descMatch = block.match(/<description>([\s\S]*?)<\/description>/i);
      const dateMatch = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i);

      const title = titleMatch ? decodeXmlEntities(titleMatch[1]) : "";
      const link = linkMatch ? decodeXmlEntities(linkMatch[1]) : "";
      if (!title || !link.startsWith("http")) continue;

      const pubRaw = dateMatch ? decodeXmlEntities(dateMatch[1]) : "";
      const parsedDate = pubRaw ? new Date(pubRaw) : new Date();
      const pubTs = Number.isNaN(parsedDate.getTime()) ? Date.now() : parsedDate.getTime();
      // Auto-expire articles older than 7 days (weekly rotation)
      if (pubTs < cutoffTs) continue;

      const summary = descMatch ? decodeXmlEntities(descMatch[1]).slice(0, 220) : "";
      const publishedAt = new Date(pubTs).toISOString();
      const imageUrl = extractRssImage(block);
      const { tags, category } = detectTags(`${title} ${summary}`);

      articles.push({
        id: `${source}-${link}`,
        title,
        summary,
        link,
        imageUrl,
        source,
        publishedAt,
        tags,
        category,
      });
    }
    return articles;
  } catch {
    return [];
  }
}

async function translateBatchToFrench(texts: string[]): Promise<string[]> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey || texts.length === 0) return texts;

  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      signal: AbortSignal.timeout(12000),
      body: JSON.stringify({
        model: "gpt-5.4-nano",
        max_completion_tokens: 3500,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              'Traduis chaque titre/résumé financier ou géopolitique anglais en français naturel et précis pour un trader Forex (garde les sigles NFP, CPI, PPI, FOMC, PIB, BCE, Fed, BoE, BoJ). Réponds uniquement en JSON : {"items":[...]} avec exactement le même nombre d\'éléments dans le même ordre.',
          },
          {
            role: "user",
            content: JSON.stringify({ items: texts }),
          },
        ],
      }),
    });
    if (!res.ok) return texts;
    const json = await res.json();
    const raw = json?.choices?.[0]?.message?.content;
    if (typeof raw !== "string") return texts;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed?.items) && parsed.items.length === texts.length) {
      return parsed.items.map((x: unknown, idx: number) => (typeof x === "string" && x.trim() ? x.trim() : texts[idx]));
    }
  } catch {
    // Graceful fallback to original English titles
  }
  return texts;
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const forceRefresh = searchParams.get("refresh") === "1";
    const now = Date.now();
    if (!forceRefresh && memoryCache && now - memoryCache.fetchedAt < CACHE_TTL_MS) {
      return NextResponse.json({
        events: memoryCache.events,
        articles: memoryCache.articles,
        cachedAt: new Date(memoryCache.fetchedAt).toISOString(),
      });
    }

    const [events, fxstreet, bbcBusiness, bbcWorld] = await Promise.all([
      fetchForexFactoryCalendar(),
      fetchRssFeed("https://www.fxstreet.com/rss/news", "FXStreet"),
      fetchRssFeed("https://feeds.bbci.co.uk/news/business/rss.xml", "BBC Business"),
      fetchRssFeed("https://feeds.bbci.co.uk/news/world/rss.xml", "BBC World"),
    ]);

    const seenTitles = new Set<string>();
    const articles = [...fxstreet, ...bbcBusiness, ...bbcWorld]
      .filter((a) => {
        const k = a.title.toLowerCase();
        if (seenTitles.has(k)) return false;
        seenTitles.add(k);
        return true;
      })
      .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
      .slice(0, 30);

    // Translate unique event titles + article titles & summaries in parallel (cached 10 min)
    const uniqueEventTitles = Array.from(new Set(events.slice(0, 60).map((e) => e.title)));
    const articleTitles = articles.map((a) => a.title);
    const articleSummaries = articles.map((a) => a.summary || "");

    const [trEventTitles, trArticleTitles, trArticleSummaries] = await Promise.all([
      translateBatchToFrench(uniqueEventTitles),
      translateBatchToFrench(articleTitles),
      translateBatchToFrench(articleSummaries),
    ]);

    const eventMap = new Map<string, string>();
    uniqueEventTitles.forEach((orig, i) => eventMap.set(orig, trEventTitles[i] || orig));
    events.forEach((ev) => {
      ev.titleFr = eventMap.get(ev.title) || ev.title;
    });

    articles.forEach((art, i) => {
      art.titleFr = trArticleTitles[i] || art.title;
      art.summaryFr = trArticleSummaries[i] || art.summary;
    });

    memoryCache = { fetchedAt: now, events, articles };

    return NextResponse.json({
      events,
      articles,
      cachedAt: new Date(now).toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erreur de chargement des annonces économiques" },
      { status: 500 }
    );
  }
}
