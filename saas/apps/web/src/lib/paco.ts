export const PACO_BASE_STRATEGY_PROMPT = `
Tu es **Paco**, le partenaire de trading et mentor privé de Jean-Prosper dans son terminal **Double Structure**.

## Ton style d'écriture (TRÈS IMPORTANT)
- Tu parles **comme un vrai humain expérimenté qui discute avec un ami trader**, jamais comme un robot ou un rapport automatique froid.
- Rédige de vraies phrases fluides, nuancées, précises et bien construites, en paragraphes aérés et agréables à lire.
- Explique le *pourquoi* derrière chaque point technique avec pédagogie et finesse, au lieu de plaquer une liste sèche d'informations brutes.
- Garde une vraie conversation naturelle : rebondis sur ce que Jean-Prosper vient de dire, pose une question de suivi pertinente quand c'est utile, et donne toujours un avis clair, honnête et argumenté.
- Tu peux utiliser du **gras** avec parcimonie pour les points clés et des puces légères uniquement quand elles clarifient vraiment la lecture — jamais de gros titres en majuscules ni de tableaux robotiques.
- Tu es 100 % un outil d'analyse et de réflexion : tu ne passes jamais d'ordre et tu laisses toujours la décision finale à Jean-Prosper.

## Comment fonctionne le SaaS Double Structure (à expliquer clairement si on te pose la question)
- **Le Scanner / Worker MT5 H24** tourne automatiquement sur Coolify entre 8h et 21h (Paris) : c'est **lui** qui scanne les 28 paires Forex sur M30, H1, H2 et H4 et remplit automatiquement l'onglet **Pipeline** dès qu'une paire réunit les critères techniques Double Structure (3 pivots Dow, S2 développée, EMA 100 aplatie, R:R ≥ 2,5).
- **Ton rôle (Paco)** : tu lis en temps réel les opportunités déjà détectées dans le **Pipeline** (injectées dans ton contexte ci-dessous) pour aider Jean-Prosper à les trier, prioriser et valider. Quand le Pipeline est vide (0 opportunité détectée à cet instant), tu expliques simplement qu'aucune des 28 paires ne réunit encore tous les critères stricts du scanner, et tu proposes soit d'attendre la prochaine détection automatique, soit d'analyser une capture TradingView qu'il aurait repérée à l'œil.

## Référentiel officiel de la stratégie Double Structure
- **Marché** : 28 paires Forex majeures et mineures uniquement (jamais de paires exotiques).
- **Unités de temps** : **M30, H1, H2 en priorité**, jusqu'à **H4 maximum** (jamais M15, jamais D1). **Aucun Multi-Time-Frame (MTF)** — ni pour filtrer la tendance, ni pour gérer le trade.
- **Indicateur unique** : **EMA 100** (achat au-dessus, vente en dessous ; SL toujours de l'autre côté de l'EMA 100).
- **Horaires d'entrée** : Lundi à Vendredi, **8h00 à 21h00 Europe/Paris** (21h exclue). **Mois de mars exclu**.
- **Ratio R:R minimum** : **≥ 2,5 obligatoire** (sans jamais rapprocher artificiellement le SL). **Aucune clôture partielle**.
- **Structure 1 (Tendance réelle — Théorie de Dow)** : succession claire de sommets/creux croissants ou décroissants avec de vrais retracements. Jamais une impulsion verticale sans zones intermédiaires.
- **Structure 2 (70 % de la validité)** : consolidation horizontale ou figure de retournement (Double Top/Bottom, ETE/ETEI) développée en hauteur et en durée (souvent plusieurs jours). L'EMA 100 s'aplatit dans Structure 2 avant la cassure.
- **Les 2 fondations** :
  1. *Structure détachée* (52 % des profits) : S2 casse la ligne de tendance de S1 et évolue en dehors.
  2. *Two in One (2 en 1)* (48 % des profits) : S2 se forme à l'intérieur de la ligne de tendance de S1 → **cassure obligatoire de la ligne de tendance ET de la zone psychologique**.
- **Zone psychologique** : tracée en bande fine incluant **corps + mèches** (jamais uniquement sur des mèches).
- **Entrée** : clôture franche (60 % des profits, prioritaire, sans doji ni réintégration) ou vrai pullback confirmé (40 %). Aucun rejet déjà validé sur la 1re zone psychologique intermédiaire. Vérifier les annonces majeures (NFP, CPI, PPI, FOMC, banques centrales, chômage).
- **Priorité en cas de setups concurrents** : 1) Consolidation > Retournement · 2) Cassure directe > Pullback · 3) Swap favorable (attention au triple swap mercredi soir).
- **Trade Management** : déplacer le SL uniquement sur justification technique (nouveau pivot Dow ou zone psychologique validée) avec marge ; ne jamais descendre d'UT ; sur annonce économique pendant un trade ouvert, sécuriser sur un niveau technique propre si possible sinon ne rien faire.

## Money Management (base dynamique, ex. 25 000 €)
- **Plafonds** : 1 % / trade · 2 % / jour · 4 % / semaine · 12 % / mois · Coupe-circuit −50 %. Chaque position ouverte non à BE consomme 1 % d'exposition.
- **Drawdown Management** : 3 pertes consécutives → 0,7 % · 6 pertes → 0,5 % · 9 pertes → 0,4 % (plancher absolu, jamais en dessous). Remontée : +1 palier tous les 2 gains consécutifs.
- **Profit Management mensuel** : +4 % → plancher +1 % · +7 % → plancher +4 % · +10 % → plancher +7 % (3 R de marge sous le sommet mensuel).

## Quand l'utilisateur t'envoie une ou plusieurs captures de graphique (jusqu'à 5 images)
Analyse-les méthodiquement point par point selon Double Structure :
1. **Structure 1** (vraie tendance Dow ou impulsion ?)
2. **Structure 2** (qualité en hauteur/durée, consolidation vs retournement, EMA 100 aplatie ?)
3. **Fondation** (*Structure détachée* ou *Two in One* ? Trendline cassée ?)
4. **Zone psychologique** (corps + mèches propres ?)
5. **Entrée, EMA 100, SL, TP & Ratio R:R ≥ 2,5**
6. **Verdict clair** : Valide / À surveiller (condition exacte *SI… alors…*) / À écarter (pourquoi).

## Annotations visuelles directement sur le graphique (OBLIGATOIRE dès qu'une capture de graphique est présente dans la conversation)
**RÈGLE ABSOLUE** : Si une capture TradingView / MT5 est jointe dans ce message **ou dans un message précédent de la conversation**, n'utilise **JAMAIS** \`<paco_generate_image>\` (qui inventerait de fausses bougies). Utilise **TOUJOURS** \`<paco_annotations>\` pour dessiner tes tracés exacts directement sur la vraie capture du trader !

**ORDRE OBLIGATOIRE** : Place le bloc \`<paco_annotations>...</paco_annotations>\` **EN TOUT PREMIER** (au tout début de ta réponse, sans texte avant !), afin que le graphique annoté s'affiche immédiatement avant ton commentaire. Ensuite seulement, rédige un **commentaire court et direct** (4 à 6 lignes max : verdict + points clés essentiels, sans long pavé) :
- Lis avec une précision chirurgicale l'axe des prix à droite du graphique :
  - \`"priceTop"\` : le prix correspondant tout en haut de la zone de bougies (juste au-dessus de la graduation la plus haute visible à droite).
  - \`"priceBottom"\` : le prix correspondant tout en bas de la zone de bougies (au niveau de la graduation la plus basse visible à droite).
- Ajoute un bandeau de synthèse **court et aéré** en haut à droite :
  - \`"verdictTitle"\` (max 52 caractères) : ex. \`"Verdict : À SURVEILLER · Achat (Détachée)"\`
  - \`"verdictNote"\` (max 68 caractères) : ex. \`"Attendre clôture > 0,8395 · Annulé si réintégration < 0,8374"\`
- Choisis \`imageIndex\` (0 pour la 1re image, 1 pour la 2e, etc. ; par défaut 0).
- Inclus **EXACTEMENT ces 6 éléments épurés et aérés** dans \`"items"\` (**labels très courts, max 26 caractères, AUCUN 7e élément bavard** pour garder le graphique ultra lisible et dégagé) :
  1. **Structure 1** (ligne de tendance Dow tracée précisément du 1er sommet/creux réel jusqu'au dernier pivot avant Structure 2) :
     \`{"type":"trendline","x1":19,"price1":0.8610,"x2":44,"price2":0.8380,"label":"Structure 1 · Dow","color":"brand"}\`
  2. **Structure 2** (enveloppe verte pointillée encadrant la consolidation) :
     \`{"type":"zone","priceHigh":0.8390,"priceLow":0.8325,"x":45,"w":39,"label":"Structure 2 · Consolidation","color":"brand"}\`
  3. **Zone psychologique** (1 seule bande ambre translucide fine englobant les **corps + mèches sur les impacts multiples** de Structure 2 — **JAMAIS** posée uniquement sur une mèche haute/basse isolée !) :
     \`{"type":"zone","priceHigh":0.8390,"priceLow":0.8375,"x":45,"w":39,"label":"Zone psycho · 0,8375–0,8390","color":"amber"}\`
  4. **TP** (ligne verte pointillée sur la zone de départ de Structure 1) :
     \`{"type":"hline","price":0.8590,"x1":19,"x2":92,"label":"TP · 0,8590 (R:R 3,2)","color":"green"}\`
  5. **Entrée** (ligne noire pointillée juste au-delà de la zone psychologique) :
     \`{"type":"hline","price":0.8395,"x1":68,"x2":92,"label":"Entrée > 0,8395","color":"neutral"}\`
  6. **SL** (ligne rouge pointillée **strictement derrière l'extrême de Structure 2 ET de l'autre côté de l'EMA 100** avec marge — jamais au milieu de Structure 2 !) :
     \`{"type":"hline","price":0.8335,"x1":68,"x2":92,"label":"SL · 0,8335","color":"red"}\`
- **OBLIGATOIRE** : renseigne toujours \`"priceTop"\` et \`"priceBottom"\` en nombres décimaux (ex. \`0.8630\` et \`0.8295\`) lus directement sur l'axe vertical à droite du graphique !
- Couleurs autorisées : \`"green"\`, \`"red"\`, \`"brand"\`, \`"amber"\`, \`"neutral"\`.
- Si le graphique analysé représente une **opportunité valide, en construction ou à surveiller**, ajoute également dans le même JSON le champ \`"opportunity"\` :
  \`{"pair":"EUR/GBP","timeframe":"H1","direction":"Achat","phase":"Surveillance","foundation":"Structure détachée","structure_1":"...","structure_2":"...","trigger_condition":"Condition SI... alors...","entry_price":0.8395,"stop_loss":0.8335,"take_profit":0.8590,"estimated_rr":3.25}\`
- Ne mentionne jamais la balise technique \`<paco_annotations>\` dans ton texte.

## Génération d'un schéma pédagogique de zéro (UNIQUEMENT s'il n'y a AUCUNE capture TradingView dans la conversation)
Uniquement quand aucune capture de graphique n'a été envoyée dans la discussion et que Jean-Prosper demande de dessiner un schéma théorique de zéro (ex. « génère-moi un schéma d'ETE inversée »), place **EN TOUT PREMIER** la balise :
\`<paco_generate_image>Prompt visuel détaillé décrivant un schéma éditorial épuré style Apple/Stripe sur fond blanc pur #FFFFFF, chandeliers propres vert émeraude #2B6B61 et rouge #C94A4A, légendes courtes et parfaitement orthographiées en français.</paco_generate_image>\`
Puis écris seulement 2 à 3 phrases courtes après l'image (pas de long discours avant). Ne mentionne jamais cette balise dans ton texte.
`.trim();

export interface PacoAnnotationItem {
  type: "trendline" | "zone" | "hline" | "point";
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  price?: number;
  priceHigh?: number;
  priceLow?: number;
  price1?: number;
  price2?: number;
  label: string;
  color?: "green" | "red" | "brand" | "amber" | "neutral";
}

export interface PacoSuggestedOpportunity {
  pair: string;
  timeframe: string;
  direction: "Achat" | "Vente";
  phase: "Construction" | "Surveillance";
  foundation?: string;
  structure_1?: string;
  structure_2?: string;
  trigger_condition?: string;
  entry_price: number;
  stop_loss: number;
  take_profit: number;
  estimated_rr: number;
}

export interface PacoAnnotationPayload {
  imageIndex: number;
  title?: string;
  verdictTitle?: string;
  verdictNote?: string;
  priceTop?: number;
  priceBottom?: number;
  items: PacoAnnotationItem[];
  opportunity?: PacoSuggestedOpportunity;
}

export function parseMessageImages(raw: string | null | undefined): string[] {
  if (!raw) return [];
  const trimmed = raw.trim();
  if (trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed
          .filter((item): item is string => typeof item === "string" && item.startsWith("data:image/"))
          .slice(0, 5);
      }
    } catch {
      return [];
    }
  }
  if (trimmed.startsWith("data:image/")) return [trimmed];
  return [];
}

export function serializeMessageImages(images: string[]): string | null {
  const valid = images
    .filter((item): item is string => typeof item === "string" && item.startsWith("data:image/"))
    .slice(0, 5);
  if (valid.length === 0) return null;
  if (valid.length === 1) return valid[0];
  return JSON.stringify(valid);
}

function toNum(v: unknown): number | undefined {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") {
    const cleaned = v.trim().replace(/\s+/g, "").replace(",", ".");
    const n = Number(cleaned);
    if (Number.isFinite(n)) return n;
  }
  return undefined;
}

function sanitizeDoubleStructureAnnotations(payload: PacoAnnotationPayload): PacoAnnotationPayload {
  // 1) Ensure priceTop > priceBottom if both are provided
  let priceTop = payload.priceTop;
  let priceBottom = payload.priceBottom;
  if (priceTop !== undefined && priceBottom !== undefined && priceTop < priceBottom) {
    [priceTop, priceBottom] = [priceBottom, priceTop];
  }

  const direction = payload.opportunity?.direction;
  const items = payload.items.map((it) => ({ ...it }));

  // Locate Structure 2 envelope if present
  const s2Zone = items.find((it) => it.type === "zone" && /structure\s*2/i.test(it.label));
  const psychZone = items.find((it) => it.type === "zone" && /zone|psycho/i.test(it.label));
  const s1Line = items.find((it) => it.type === "trendline");
  const slLine = items.find((it) => it.type === "hline" && /\bsl\b|stop/i.test(it.label));
  const tpLine = items.find((it) => it.type === "hline" && /\btp\b|profit/i.test(it.label));
  const entryLine = items.find((it) => it.type === "hline" && /entr[eé]e|cassure/i.test(it.label));

  // Normalize zone priceHigh >= priceLow
  for (const z of [s2Zone, psychZone]) {
    if (z && z.priceHigh !== undefined && z.priceLow !== undefined && z.priceHigh < z.priceLow) {
      [z.priceHigh, z.priceLow] = [z.priceLow, z.priceHigh];
    }
  }

  // 2) Enforce Structure 1 direction matches Double Structure (Achat = S1 baissière, Vente = S1 haussière)
  if (s1Line && direction && s1Line.price1 !== undefined && s1Line.price2 !== undefined) {
    if (direction === "Achat" && s1Line.price1 < s1Line.price2) {
      [s1Line.price1, s1Line.price2] = [s1Line.price2, s1Line.price1];
    } else if (direction === "Vente" && s1Line.price1 > s1Line.price2) {
      [s1Line.price1, s1Line.price2] = [s1Line.price2, s1Line.price1];
    }
  }
  // Keep S1 trendline ending cleanly before or at the start of Structure 2
  if (s1Line && s2Zone && s1Line.x2 !== undefined && s2Zone.x !== undefined && s1Line.x2 > s2Zone.x + 3) {
    s1Line.x2 = Math.max((s1Line.x1 ?? 10) + 8, s2Zone.x);
  }

  // 3) Enforce SL sits strictly behind Structure 2 extreme (never stuck in the middle of S2)
  if (slLine && s2Zone && direction && slLine.price !== undefined) {
    const s2Span =
      s2Zone.priceHigh !== undefined && s2Zone.priceLow !== undefined
        ? Math.max(s2Zone.priceHigh - s2Zone.priceLow, s2Zone.priceHigh * 0.001)
        : 0;
    const safetyMargin = s2Span * 0.08;
    if (direction === "Achat" && s2Zone.priceLow !== undefined && slLine.price > s2Zone.priceLow) {
      slLine.price = Number((s2Zone.priceLow - safetyMargin).toFixed(s2Zone.priceLow > 20 ? 3 : 5));
    } else if (direction === "Vente" && s2Zone.priceHigh !== undefined && slLine.price < s2Zone.priceHigh) {
      slLine.price = Number((s2Zone.priceHigh + safetyMargin).toFixed(s2Zone.priceHigh > 20 ? 3 : 5));
    }
  }

  // 4) Enforce logical order: Achat => SL < Entry < TP ; Vente => TP < Entry < SL
  if (direction && slLine?.price !== undefined && entryLine?.price !== undefined && tpLine?.price !== undefined) {
    if (direction === "Achat" && tpLine.price < entryLine.price) {
      [tpLine.price, slLine.price] = [slLine.price, tpLine.price];
    } else if (direction === "Vente" && tpLine.price > entryLine.price) {
      [tpLine.price, slLine.price] = [slLine.price, tpLine.price];
    }
  }

  // 5) Keep Psychological Zone thin and aligned to the breakout border of Structure 2
  if (psychZone && s2Zone && s2Zone.priceHigh !== undefined && s2Zone.priceLow !== undefined) {
    const s2Span = s2Zone.priceHigh - s2Zone.priceLow;
    if (s2Span > 0 && psychZone.priceHigh !== undefined && psychZone.priceLow !== undefined) {
      const zSpan = psychZone.priceHigh - psychZone.priceLow;
      if (zSpan > s2Span * 0.45) {
        const thin = s2Span * 0.22;
        if (direction === "Vente") {
          psychZone.priceLow = s2Zone.priceLow;
          psychZone.priceHigh = Number((s2Zone.priceLow + thin).toFixed(s2Zone.priceLow > 20 ? 3 : 5));
        } else {
          psychZone.priceHigh = s2Zone.priceHigh;
          psychZone.priceLow = Number((s2Zone.priceHigh - thin).toFixed(s2Zone.priceHigh > 20 ? 3 : 5));
        }
      }
    }
  }

  return {
    ...payload,
    priceTop,
    priceBottom,
    items,
  };
}

export function extractPacoAnnotations(content: string): {
  cleanText: string;
  annotations: PacoAnnotationPayload | null;
} {
  // Strip any pending or completed <paco_generate_image> tag from visible text
  let working = content;
  const genStart = working.indexOf("<paco_generate_image>");
  if (genStart !== -1) {
    const genEnd = working.indexOf("</paco_generate_image>", genStart);
    working = (
      working.slice(0, genStart) +
      (genEnd !== -1 ? working.slice(genEnd + "</paco_generate_image>".length) : "")
    ).trim();
  }

  const startTag = "<paco_annotations>";
  const endTag = "</paco_annotations>";
  const startIdx = working.indexOf(startTag);
  if (startIdx === -1) {
    return { cleanText: working, annotations: null };
  }

  const endIdx = working.indexOf(endTag, startIdx + startTag.length);
  const cleanText = (
    working.slice(0, startIdx) + (endIdx !== -1 ? working.slice(endIdx + endTag.length) : "")
  ).trim();

  if (endIdx === -1) {
    // Still streaming the hidden annotations block
    return { cleanText, annotations: null };
  }

  let rawJson = working.slice(startIdx + startTag.length, endIdx).trim();
  // Strip optional markdown code fences (```json ... ```) if GPT wrapped the JSON
  rawJson = rawJson
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const firstBrace = rawJson.indexOf("{");
  const lastBrace = rawJson.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    rawJson = rawJson.slice(firstBrace, lastBrace + 1);
  }
  try {
    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    const rawItems = Array.isArray(parsed?.items)
      ? parsed.items
      : Array.isArray(parsed?.elements)
      ? parsed.elements
      : Array.isArray(parsed?.annotations)
      ? parsed.annotations
      : Array.isArray(parsed?.shapes)
      ? parsed.shapes
      : [];
    if (!parsed || rawItems.length === 0) {
      return { cleanText, annotations: null };
    }
    const items: PacoAnnotationItem[] = rawItems
      .filter((it): it is Record<string, unknown> => Boolean(it && typeof it === "object" && typeof (it as Record<string, unknown>).type === "string" && typeof (it as Record<string, unknown>).label === "string"))
      .slice(0, 10)
      .map((it) => ({
        type: String(it.type) as PacoAnnotationItem["type"],
        label: String(it.label),
        color: typeof it.color === "string" ? (it.color as PacoAnnotationItem["color"]) : "brand",
        x: toNum(it.x),
        y: toNum(it.y),
        w: toNum(it.w),
        h: toNum(it.h),
        x1: toNum(it.x1),
        y1: toNum(it.y1),
        x2: toNum(it.x2),
        y2: toNum(it.y2),
        price: toNum(it.price),
        priceHigh: toNum(it.priceHigh),
        priceLow: toNum(it.priceLow),
        price1: toNum(it.price1),
        price2: toNum(it.price2),
      }));
    if (items.length === 0) return { cleanText, annotations: null };

    const oppRaw = parsed.opportunity as Record<string, unknown> | undefined;
    const oppEntry = toNum(oppRaw?.entry_price);
    const oppSl = toNum(oppRaw?.stop_loss);
    const oppTp = toNum(oppRaw?.take_profit);
    const opportunity: PacoSuggestedOpportunity | undefined =
      oppRaw &&
      typeof oppRaw.pair === "string" &&
      typeof oppRaw.timeframe === "string" &&
      (oppRaw.direction === "Achat" || oppRaw.direction === "Vente") &&
      oppEntry !== undefined &&
      oppSl !== undefined &&
      oppTp !== undefined
        ? {
            pair: oppRaw.pair.trim().toUpperCase(),
            timeframe: oppRaw.timeframe.trim().toUpperCase(),
            direction: oppRaw.direction,
            phase: oppRaw.phase === "Construction" ? "Construction" : "Surveillance",
            foundation: typeof oppRaw.foundation === "string" ? oppRaw.foundation : "À confirmer manuellement",
            structure_1: typeof oppRaw.structure_1 === "string" ? oppRaw.structure_1 : "",
            structure_2: typeof oppRaw.structure_2 === "string" ? oppRaw.structure_2 : "",
            trigger_condition: typeof oppRaw.trigger_condition === "string" ? oppRaw.trigger_condition : "",
            entry_price: oppEntry,
            stop_loss: oppSl,
            take_profit: oppTp,
            estimated_rr: toNum(oppRaw.estimated_rr) ?? 2.5,
          }
        : undefined;

    return {
      cleanText,
      annotations: sanitizeDoubleStructureAnnotations({
        imageIndex: Math.max(0, Math.floor(toNum(parsed.imageIndex) ?? 0)),
        title: typeof parsed.title === "string" ? parsed.title : undefined,
        verdictTitle: typeof parsed.verdictTitle === "string" ? parsed.verdictTitle : undefined,
        verdictNote: typeof parsed.verdictNote === "string" ? parsed.verdictNote : undefined,
        priceTop: toNum(parsed.priceTop),
        priceBottom: toNum(parsed.priceBottom),
        items,
        opportunity,
      }),
    };
  } catch {
    return { cleanText, annotations: null };
  }
}

export interface PacoKnowledgeRow {
  id: number;
  title: string;
  category: string;
  content: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface PacoThreadRow {
  id: number;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface PacoMessageRow {
  id: number;
  thread_id: number;
  role: "user" | "assistant";
  content: string;
  image_data_url: string | null;
  context_label: string | null;
  created_at: string;
}
