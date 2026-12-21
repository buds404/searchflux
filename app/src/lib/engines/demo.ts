import type { BrandContext, EngineAnswer, EngineId } from "./types";

// Demo mode: realistic answers built from the brand's own details, at no cost.
// Nothing here calls a network. The same seed always produces the same answer,
// so a demo scan is reproducible, and every stored sample is marked simulated.

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed: string) {
  let a = hash(seed);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(r: () => number, list: readonly T[]): T {
  return list[Math.floor(r() * list.length)];
}

function shuffle<T>(r: () => number, list: readonly T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const REASONS = [
  "a clean setup that most teams finish in an afternoon",
  "solid reporting out of the box",
  "pricing that stays reasonable as you grow",
  "a free plan that covers the basics",
  "strong integrations with the tools people already use",
  "responsive support, according to recent reviews",
  "depth of features for larger teams",
  "a focused product that does one job well",
  "good documentation and an active community",
  "a mobile app that reviewers rate highly",
];

const THIRD_PARTY = [
  { url: "https://www.g2.com/categories", title: "G2 category rankings" },
  { url: "https://www.capterra.com/", title: "Capterra reviews" },
  { url: "https://www.reddit.com/r/smallbusiness/", title: "r/smallbusiness thread" },
  { url: "https://www.youtube.com/", title: "Video walkthrough" },
  { url: "https://www.techradar.com/best", title: "TechRadar buying guide" },
  { url: "https://www.pcmag.com/picks", title: "PCMag picks" },
  { url: "https://www.forbes.com/advisor/", title: "Forbes Advisor roundup" },
  { url: "https://en.wikipedia.org/", title: "Wikipedia" },
  { url: "https://www.trustradius.com/", title: "TrustRadius reviews" },
  { url: "https://news.ycombinator.com/", title: "Hacker News discussion" },
] as const;

// How each engine tends to behave, so the four columns differ like real ones do.
const STYLE: Record<EngineId, { bias: number; cites: [number, number]; ownSite: number }> = {
  openai: { bias: 0.05, cites: [2, 4], ownSite: 0.25 },
  perplexity: { bias: 0.12, cites: [4, 7], ownSite: 0.4 },
  gemini: { bias: -0.08, cites: [3, 5], ownSite: 0.3 },
  aio: { bias: -0.15, cites: [3, 6], ownSite: 0.2 },
};

export const DEMO_MODEL = "demo-sample";

export function demoAnswer(
  engine: EngineId,
  prompt: string,
  attempt: number,
  brand: BrandContext,
  seed: string,
): EngineAnswer {
  const style = STYLE[engine];
  // The brand's underlying visibility is stable per engine and per prompt; the
  // attempt only adds run-to-run noise, the way real answers drift.
  const base = rng(`${brand.name}|${engine}`)() * 0.5 + 0.15;
  const promptLift = (rng(`${brand.name}|${prompt}`)() - 0.5) * 0.5;
  const named = (b: BrandContext["competitors"][number] | null, extra: number) =>
    rng(`${seed}|${engine}|${prompt}|${attempt}|${b?.name ?? brand.name}`)() < extra;

  const ownChance = Math.min(0.92, Math.max(0.04, base + style.bias + promptLift));
  const includeOwn = named(null, ownChance);

  const r = rng(`${seed}|${engine}|${prompt}|${attempt}`);
  const candidates = brand.competitors.filter((c, i) =>
    named(c, Math.min(0.95, 0.45 + rng(`${c.name}|${engine}`)() * 0.4 - i * 0.04)),
  );
  const entries = shuffle(r, [
    ...candidates.map((c) => ({ name: c.name, domain: c.domain, own: false })),
    ...(includeOwn ? [{ name: brand.name, domain: brand.domain, own: true }] : []),
  ]);
  if (entries.length === 0 && brand.competitors[0]) {
    entries.push({ name: brand.competitors[0].name, domain: brand.competitors[0].domain, own: false });
  }

  const reasons = shuffle(r, REASONS);
  const lines = entries.map((e, i) => `${i + 1}. **${e.name}**: ${reasons[i % reasons.length]}.`);

  const cat = brand.category || "tools";
  const who = brand.audience ? ` for ${brand.audience}` : "";
  const intro = {
    openai: `Here are some ${cat}${who} that come up often, depending on what you need most:`,
    perplexity: `Based on recent reviews and comparisons, these are the ${cat} most often recommended${who}:`,
    gemini: `**Top picks for ${cat}${who}**`,
    aio: `Popular ${cat}${who} include the following, each with different strengths:`,
  }[engine];
  const outro = pick(r, [
    "The right choice depends on your team size and budget, so it is worth trying a free plan first.",
    "Compare pricing pages directly, since plans change often.",
    "Read a few recent reviews before you commit, especially on support quality.",
  ]);

  const [minC, maxC] = style.cites;
  const nCites = minC + Math.floor(r() * (maxC - minC + 1));
  // Each brand has a few sites that tend to favour its rivals. They show up more
  // when the brand is left out, which is what the outreach list should catch.
  const leaning = shuffle(rng(`${brand.name}|leaning`), THIRD_PARTY).slice(0, 3);
  const others = THIRD_PARTY.filter((t) => !leaning.includes(t));
  const pool = [
    ...(includeOwn ? [] : shuffle(r, leaning).filter(() => r() < 0.8)),
    ...shuffle(r, [
      ...others,
      ...(includeOwn ? leaning.filter(() => r() < 0.3) : []),
      ...entries.filter((e) => !e.own).map((e) => ({ url: `https://${e.domain}/`, title: e.name })),
    ]),
  ];
  const citations = pool.slice(0, nCites).map((c) => ({ url: c.url, title: c.title }));
  if (includeOwn && r() < style.ownSite) citations.push({ url: `https://${brand.domain}/`, title: brand.name });

  const markers = engine === "perplexity" ? citations.map((_, i) => `[${i + 1}]`).join("") : "";
  const text = [intro, "", ...lines, "", `${outro}${markers ? ` ${markers}` : ""}`].join("\n");

  return { text, citations, model: DEMO_MODEL, costMicros: 0 };
}
