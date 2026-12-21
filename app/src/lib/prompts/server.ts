import "server-only";
import { env } from "../env";
import { requestJson, withBackoff } from "../engines/http";
import { parseSuggested, suggestionRequest, templatePrompts, type SuggestInput, type Suggested } from "./suggest";

/** Gemini-written prompts when a key is set (free tier, no search grounding), templates otherwise. */
export async function suggestPrompts(b: SuggestInput): Promise<{ prompts: Suggested[]; source: "gemini" | "template" }> {
  const { GEMINI_API_KEY: key, GEMINI_MODEL: model } = env();
  if (key) {
    try {
      const json = (await withBackoff(
        () =>
          requestJson(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
            provider: "Gemini",
            method: "POST",
            headers: { "content-type": "application/json", "x-goog-api-key": key },
            body: JSON.stringify({
              contents: [{ role: "user", parts: [{ text: suggestionRequest(b) }] }],
              generationConfig: { responseMimeType: "application/json", temperature: 0.7 },
            }),
            timeoutMs: 30_000,
          }),
        { attempts: 3 },
      )) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
      const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
      const prompts = parseSuggested(text);
      if (prompts.length >= 5) return { prompts, source: "gemini" };
    } catch (err) {
      console.warn("Prompt suggestions fell back to templates:", err instanceof Error ? err.message : err);
    }
  }
  return { prompts: templatePrompts(b), source: "template" };
}
