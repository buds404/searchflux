import "server-only";
import { env } from "../env";
import { requestJson, withBackoff } from "./http";
import { EngineError, type Engine, type EngineAnswer, type EngineQuery } from "./types";

// Gemini with Grounding with Google Search. On the free tier Google allows a
// limited number of grounded requests per day; when that runs out the API
// answers 429 and we back off instead of failing the whole scan.
// Docs: https://ai.google.dev/gemini-api/docs/google-search

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";

type GroundingChunk = { web?: { uri?: string; title?: string } };
type GeminiResponse = {
  candidates?: {
    content?: { parts?: { text?: string }[] };
    groundingMetadata?: { groundingChunks?: GroundingChunk[] };
    finishReason?: string;
  }[];
  promptFeedback?: { blockReason?: string };
};

/** Pull the answer text and cited sources out of a generateContent response. */
export function parseGemini(json: unknown, model: string): EngineAnswer {
  const data = json as GeminiResponse;
  if (data.promptFeedback?.blockReason) {
    throw new EngineError(`Gemini: prompt blocked (${data.promptFeedback.blockReason})`, false);
  }
  const cand = data.candidates?.[0];
  const text = (cand?.content?.parts ?? []).map((p) => p.text ?? "").join("").trim();
  if (!text) throw new EngineError("Gemini: empty answer", true);

  const seen = new Set<string>();
  const citations = (cand?.groundingMetadata?.groundingChunks ?? [])
    .map((c) => c.web)
    .filter((w): w is { uri: string; title?: string } => Boolean(w?.uri))
    .filter((w) => (seen.has(w.uri) ? false : (seen.add(w.uri), true)))
    // Grounding links are Google redirect URLs; the title holds the source's domain.
    .map((w) => ({ url: w.uri, title: w.title }));

  return { text, citations, model, costMicros: 0 };
}

export const gemini: Engine = {
  id: "gemini",
  label: "Gemini",
  paid: false,
  status() {
    const on = Boolean(env().GEMINI_API_KEY);
    return {
      id: "gemini",
      label: "Gemini",
      enabled: on,
      paid: false,
      note: on ? `Live, ${env().GEMINI_MODEL} with Google Search, free tier` : "Add GEMINI_API_KEY to turn on. Free tier, no card needed.",
    };
  },
  async ask(q: EngineQuery) {
    const { GEMINI_API_KEY: key, GEMINI_MODEL: model } = env();
    if (!key) throw new EngineError("Gemini is not configured", false);
    const json = await withBackoff(() =>
      requestJson(`${ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
        provider: "Gemini",
        method: "POST",
        // The key goes in a header, never the URL, so it stays out of logs.
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: q.prompt }] }],
          tools: [{ google_search: {} }],
        }),
        signal: q.signal,
      }),
    );
    return parseGemini(json, model);
  },
};
