import "server-only";
import { env } from "../env";
import { requestJson, withBackoff } from "./http";
import { EngineError, type Citation, type Engine, type EngineQuery } from "./types";

// Paid engines. Each one is off unless BOTH its key and its ENGINE_*_ENABLED
// switch are set, so a stray key alone can never start spending money.
// Cost figures are per-call estimates from the providers' published prices
// (December 2026) and are stored per sample so plans can be priced from real use.

const COST = {
  openai: 25_000, // web search tool, $25 per 1,000 calls on non-reasoning models
  perplexity: 6_000, // Sonar, about $5 per 1,000 requests plus tokens
  aio: 25_000, // SerpApi Starter, $25 for 1,000 searches
} as const;

function offNote(key: string | undefined, enabled: boolean, keyName: string, flagName: string) {
  if (!key) return `Off. Paid. Needs ${keyName} and ${flagName}=true.`;
  if (!enabled) return `Off. Key found, but ${flagName} is not true.`;
  return "";
}

// ---------- ChatGPT (OpenAI Responses API with web search) ----------

type OpenAIResponse = {
  output?: {
    type: string;
    content?: { type: string; text?: string; annotations?: { type: string; url?: string; title?: string }[] }[];
  }[];
};

export function parseOpenAI(json: unknown, model: string) {
  const data = json as OpenAIResponse;
  let text = "";
  const citations: Citation[] = [];
  for (const item of data.output ?? []) {
    if (item.type !== "message") continue;
    for (const c of item.content ?? []) {
      if (c.type !== "output_text") continue;
      text += c.text ?? "";
      for (const a of c.annotations ?? []) {
        if (a.type === "url_citation" && a.url) citations.push({ url: a.url, title: a.title });
      }
    }
  }
  if (!text.trim()) throw new EngineError("ChatGPT: empty answer", true);
  return { text: text.trim(), citations, model, costMicros: COST.openai };
}

export const openai: Engine = {
  id: "openai",
  label: "ChatGPT",
  paid: true,
  status() {
    const e = env();
    const ready = Boolean(e.OPENAI_API_KEY && e.ENGINE_OPENAI_ENABLED && e.OPENAI_MODEL);
    const note = ready
      ? `Live, ${e.OPENAI_MODEL} with web search`
      : offNote(e.OPENAI_API_KEY, e.ENGINE_OPENAI_ENABLED, "OPENAI_API_KEY", "ENGINE_OPENAI_ENABLED") ||
        "Off. Set OPENAI_MODEL.";
    return { id: "openai", label: "ChatGPT", enabled: ready, paid: true, note };
  },
  async ask(q: EngineQuery) {
    const e = env();
    if (!this.status().enabled) throw new EngineError("ChatGPT is switched off", false);
    const json = await withBackoff(() =>
      requestJson("https://api.openai.com/v1/responses", {
        provider: "ChatGPT",
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${e.OPENAI_API_KEY}` },
        body: JSON.stringify({ model: e.OPENAI_MODEL, input: q.prompt, tools: [{ type: "web_search" }] }),
        signal: q.signal,
      }),
    );
    return parseOpenAI(json, e.OPENAI_MODEL!);
  },
};

// ---------- Perplexity (Sonar) ----------

type PerplexityResponse = {
  choices?: { message?: { content?: string } }[];
  search_results?: { url?: string; title?: string }[];
  citations?: string[];
};

export function parsePerplexity(json: unknown, model: string) {
  const data = json as PerplexityResponse;
  const text = data.choices?.[0]?.message?.content?.trim() ?? "";
  if (!text) throw new EngineError("Perplexity: empty answer", true);
  const citations: Citation[] = data.search_results?.length
    ? data.search_results.filter((s) => s.url).map((s) => ({ url: s.url!, title: s.title }))
    : (data.citations ?? []).map((url) => ({ url }));
  return { text, citations, model, costMicros: COST.perplexity };
}

export const perplexity: Engine = {
  id: "perplexity",
  label: "Perplexity",
  paid: true,
  status() {
    const e = env();
    const ready = Boolean(e.PERPLEXITY_API_KEY && e.ENGINE_PERPLEXITY_ENABLED);
    const note = ready
      ? `Live, ${e.PERPLEXITY_MODEL}`
      : offNote(e.PERPLEXITY_API_KEY, e.ENGINE_PERPLEXITY_ENABLED, "PERPLEXITY_API_KEY", "ENGINE_PERPLEXITY_ENABLED");
    return { id: "perplexity", label: "Perplexity", enabled: ready, paid: true, note };
  },
  async ask(q: EngineQuery) {
    const e = env();
    if (!this.status().enabled) throw new EngineError("Perplexity is switched off", false);
    const json = await withBackoff(() =>
      requestJson("https://api.perplexity.ai/chat/completions", {
        provider: "Perplexity",
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${e.PERPLEXITY_API_KEY}` },
        body: JSON.stringify({ model: e.PERPLEXITY_MODEL, messages: [{ role: "user", content: q.prompt }] }),
        signal: q.signal,
      }),
    );
    return parsePerplexity(json, e.PERPLEXITY_MODEL);
  },
};

// ---------- Google AI Overviews (through SerpApi) ----------

type AiOverview = {
  page_token?: string;
  text_blocks?: { snippet?: string; list?: { title?: string; snippet?: string }[] }[];
  references?: { link?: string; title?: string }[];
};

export function parseAiOverview(ov: AiOverview | undefined) {
  if (!ov?.text_blocks?.length) return null;
  const lines: string[] = [];
  for (const b of ov.text_blocks) {
    if (b.snippet) lines.push(b.snippet);
    for (const li of b.list ?? []) lines.push(`- ${[li.title, li.snippet].filter(Boolean).join(": ")}`);
  }
  const citations = (ov.references ?? []).filter((r) => r.link).map((r) => ({ url: r.link!, title: r.title }));
  return { text: lines.join("\n"), citations };
}

export const aio: Engine = {
  id: "aio",
  label: "AI Overviews",
  paid: true,
  status() {
    const e = env();
    const ready = Boolean(e.SERPAPI_API_KEY && e.ENGINE_AIO_ENABLED);
    const note = ready
      ? "Live, Google AI Overviews through SerpApi"
      : offNote(e.SERPAPI_API_KEY, e.ENGINE_AIO_ENABLED, "SERPAPI_API_KEY", "ENGINE_AIO_ENABLED");
    return { id: "aio", label: "AI Overviews", enabled: ready, paid: true, note };
  },
  async ask(q: EngineQuery) {
    const e = env();
    if (!this.status().enabled) throw new EngineError("AI Overviews is switched off", false);
    const get = (params: Record<string, string>) =>
      withBackoff(() =>
        requestJson(`https://serpapi.com/search.json?${new URLSearchParams({ ...params, api_key: e.SERPAPI_API_KEY! })}`, {
          provider: "AI Overviews",
          method: "GET",
          signal: q.signal,
        }),
      ) as Promise<{ ai_overview?: AiOverview }>;

    let ov = (await get({ engine: "google", q: q.prompt, hl: "en" })).ai_overview;
    // Some overviews load in a second request.
    if (ov?.page_token && !ov.text_blocks?.length) {
      ov = (await get({ engine: "google_ai_overview", page_token: ov.page_token })).ai_overview;
    }
    const parsed = parseAiOverview(ov);
    // No overview is a real result: Google chose not to show one for this query.
    return {
      text: parsed?.text ?? "",
      citations: parsed?.citations ?? [],
      model: "google-ai-overview",
      costMicros: COST.aio,
    };
  },
};
