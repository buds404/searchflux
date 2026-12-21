// Turns a scan's numbers into a ranked list of fixes, each with a draft the
// owner can edit and approve. Drafts never invent facts about the brand:
// anything we cannot know is left as a [bracketed] blank to fill in.

import { ENGINE_LABELS, type EngineId } from "../engines/types";
import type { Metrics, SampleFacts } from "./metrics";

export type FixDraft = {
  kind: "comparison_page" | "faq" | "schema" | "outreach" | "content";
  title: string;
  why: string;
  evidence: string;
  draft: string;
  score: number;
};

type Input = {
  brand: { name: string; domain: string; category: string; audience: string };
  competitors: { id: string; name: string; domain: string }[];
  prompts: { id: string; text: string }[];
  samples: SampleFacts[];
  metrics: Metrics;
  engines: EngineId[];
};

const ENGINE_TIPS: Record<EngineId, string[]> = {
  openai: [
    "Check that your key pages are indexed in Bing (ChatGPT search leans on it). Submit your sitemap in Bing Webmaster Tools.",
    "Publish a plain-language page that answers the prompt directly in the first paragraph.",
    "Earn a mention on the review and roundup sites ChatGPT cites for this topic.",
  ],
  perplexity: [
    "Perplexity cites many sources per answer. Get listed on the review sites and forums in your outreach list.",
    "Keep pricing and feature pages crawlable, current and dated.",
    "Answer the exact question in a short, quotable paragraph near the top of the page.",
  ],
  gemini: [
    "Check indexing and coverage in Google Search Console for the pages that should answer these prompts.",
    "Add structured data (Organization and FAQPage) so Google can read who you are and what you offer.",
    "Keep your Google Business Profile and other public listings consistent with your site.",
  ],
  aio: [
    "AI Overviews draw on pages that already rank. Target these prompts with pages built to rank for them.",
    "Use clear headings that restate the question, followed by a direct answer.",
    "Add FAQPage structured data to pages that answer common buyer questions.",
  ],
};

function quote(s: string) {
  return `"${s}"`;
}

export function buildFixes(input: Input): FixDraft[] {
  const { brand, competitors, prompts, samples, metrics } = input;
  const ok = samples.filter((s) => s.ok);
  const out: FixDraft[] = [];
  const nameOf = new Map(competitors.map((c) => [c.id, c]));

  // 1. Comparison page against the rival that most often appears without you.
  const rivalWins = new Map<string, number>();
  for (const s of ok) {
    if (s.named.some((n) => n.key === "own")) continue;
    for (const n of s.named) rivalWins.set(n.key, (rivalWins.get(n.key) ?? 0) + 1);
  }
  const topRival = [...rivalWins.entries()].sort((a, b) => b[1] - a[1])[0];
  if (topRival && nameOf.has(topRival[0])) {
    const rival = nameOf.get(topRival[0])!;
    out.push({
      kind: "comparison_page",
      title: `Publish a ${brand.name} vs ${rival.name} comparison page`,
      why: `${rival.name} is the name engines reach for when they leave you out. A fair, specific comparison page gives them a source that names you both.`,
      evidence: `${rival.name} was named in ${topRival[1]} of ${ok.length} answers that did not name ${brand.name}.`,
      score: topRival[1] * 1.2,
      draft: [
        `Title: ${brand.name} vs ${rival.name}: which ${brand.category || "option"} fits${brand.audience ? ` ${brand.audience}` : " your team"}?`,
        `URL: https://${brand.domain}/compare/${rival.domain.split(".")[0]}`,
        `Meta description: An honest side-by-side of ${brand.name} and ${rival.name}: pricing, setup, key features and who each one suits best.`,
        "",
        "## The short answer",
        `Choose ${brand.name} if [main reason in one sentence]. Choose ${rival.name} if [where they are genuinely stronger].`,
        "",
        "## Side by side",
        `| | ${brand.name} | ${rival.name} |`,
        "|---|---|---|",
        "| Starting price | [your price] | [their published price] |",
        "| Free plan or trial | [yes/no] | [yes/no] |",
        "| Best for | [who] | [who] |",
        "| Setup time | [estimate] | [estimate] |",
        "",
        `## Where ${brand.name} is different`,
        "[Two or three specifics, each with a number or an example.]",
        "",
        "## Switching",
        `[How to move from ${rival.name}, and how long it takes.]`,
        "",
        `Last checked: [date]. Prices and features from each company's public pages.`,
      ].join("\n"),
    });
  }

  // 2. Outreach to the sites engines cite when they recommend rivals instead.
  for (const src of metrics.sources.filter((s) => s.outreach).slice(0, 2)) {
    out.push({
      kind: "outreach",
      title: `Get ${brand.name} covered on ${src.domain}`,
      why: `Engines cite ${src.domain} in answers that recommend your rivals and skip you. A mention there feeds straight into those answers.`,
      evidence: `Cited in ${src.answers} answers. ${src.withRivalOnly} of them named a rival but not ${brand.name}; ${src.withOwn} named ${brand.name}.`,
      score: src.withRivalOnly,
      draft: [
        `Subject: ${brand.name} for your ${brand.category || "roundup"} coverage`,
        "",
        "Hi [name],",
        "",
        `I read your piece on [article title] on ${src.domain}. It covers ${competitors.slice(0, 2).map((c) => c.name).join(" and ") || "several options"}, and I think ${brand.name} would be a useful addition for readers who [specific need].`,
        "",
        `${brand.name} [one sentence on what it does and for whom]. What sets it apart: [one concrete difference, with a number if you have one].`,
        "",
        "Happy to set up a test account or answer questions.",
        "",
        "[Your name]",
        `https://${brand.domain}`,
      ].join("\n"),
    });
  }

  // 3. FAQ for the prompts where you are weakest.
  const promptRates = prompts
    .map((p) => {
      const set = ok.filter((s) => s.promptId === p.id);
      const hits = set.filter((s) => s.named.some((n) => n.key === "own")).length;
      return { p, hits, total: set.length };
    })
    .filter((x) => x.total > 0)
    .sort((a, b) => a.hits / a.total - b.hits / b.total);
  const weak = promptRates.filter((x) => x.hits / x.total < 0.5).slice(0, 3);
  if (weak.length) {
    const faq = weak.map((w) => ({
      q: w.p.text.replace(/\?*$/, "?"),
      a: `[Direct answer in two or three sentences that names ${brand.name} and says who it is for.]`,
    }));
    const jsonLd = {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    };
    out.push({
      kind: "faq",
      title: `Answer your ${weak.length} weakest buyer questions on your site`,
      why: "Engines quote pages that answer the question directly. These are the prompts where you appear least.",
      evidence: weak.map((w) => `${quote(w.p.text)}: named in ${w.hits} of ${w.total}`).join(". ") + ".",
      score: weak.reduce((a, w) => a + (w.total - w.hits), 0) * 0.6,
      draft: [
        ...faq.flatMap((f) => [`## ${f.q}`, f.a, ""]),
        "Structured data to add to the same page:",
        "",
        `<script type="application/ld+json">`,
        JSON.stringify(jsonLd, null, 2),
        "</script>",
      ].join("\n"),
    });
  }

  // 4. Engine-specific gap.
  const byEngine = input.engines
    .map((e) => ({ e, r: metrics.own.byEngine[e] }))
    .filter((x): x is { e: EngineId; r: NonNullable<typeof x.r> } => x.r?.rate != null);
  if (byEngine.length >= 2) {
    const sorted = [...byEngine].sort((a, b) => a.r.rate! - b.r.rate!);
    const worst = sorted[0];
    const best = sorted[sorted.length - 1];
    const gap = best.r.rate! - worst.r.rate!;
    if (gap >= 0.2) {
      out.push({
        kind: "content",
        title: `Close the gap on ${ENGINE_LABELS[worst.e]}`,
        why: `You show up far less on ${ENGINE_LABELS[worst.e]} than on ${ENGINE_LABELS[best.e]}, so the fix is engine-specific.`,
        evidence: `${ENGINE_LABELS[worst.e]}: ${worst.r.hits} of ${worst.r.total}. ${ENGINE_LABELS[best.e]}: ${best.r.hits} of ${best.r.total}.`,
        // Answers that would change if this engine matched your best one.
        score: gap * worst.r.total,
        draft: ENGINE_TIPS[worst.e].map((t, i) => `${i + 1}. ${t}`).join("\n"),
      });
    }
  }

  // 5. Organization structured data. Cheap, and helps every engine identify you.
  const own = metrics.own.overall.rate ?? 0;
  if (own < 0.8) {
    out.push({
      kind: "schema",
      title: "Add Organization structured data to your homepage",
      why: "It tells search engines and AI systems exactly who you are, what you make and which profiles are yours.",
      evidence: `${brand.name} was named in ${metrics.own.overall.hits} of ${metrics.own.overall.total} answers overall.`,
      score: (1 - own) * 3,
      draft: [
        `<script type="application/ld+json">`,
        JSON.stringify(
          {
            "@context": "https://schema.org",
            "@type": "Organization",
            name: brand.name,
            url: `https://${brand.domain}`,
            logo: `https://${brand.domain}/[logo-path].png`,
            description: `[One sentence: what ${brand.name} does and for whom.]`,
            sameAs: ["[LinkedIn URL]", "[X or other profile URL]", "[G2 or review profile URL]"],
          },
          null,
          2,
        ),
        "</script>",
      ].join("\n"),
    });
  }

  return out.sort((a, b) => b.score - a.score).slice(0, 5);
}
