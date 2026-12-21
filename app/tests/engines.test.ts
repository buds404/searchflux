import { describe, expect, it, vi } from "vitest";
import { withBackoff, parseRetryAfter } from "@/lib/engines/http";
import { EngineError } from "@/lib/engines/types";
import { parseGemini } from "@/lib/engines/gemini";
import { parseAiOverview, parseOpenAI, parsePerplexity } from "@/lib/engines/paid";
import { demoAnswer } from "@/lib/engines/demo";
import { findMentions } from "@/lib/analysis/extract";

vi.mock("@/lib/env", () => ({ env: () => ({}) }));

describe("withBackoff", () => {
  it("retries rate limits and honours Retry-After", async () => {
    const sleeps: number[] = [];
    let calls = 0;
    const out = await withBackoff(
      async () => {
        calls++;
        if (calls < 3) throw new EngineError("rate limited", true, true, calls === 1 ? 7000 : undefined);
        return "ok";
      },
      { sleep: async (ms) => void sleeps.push(ms), random: () => 0.5, baseMs: 1000 },
    );
    expect(out).toBe("ok");
    expect(calls).toBe(3);
    expect(sleeps).toEqual([7000, 1000]);
  });
  it("does not retry a rejected key", async () => {
    let calls = 0;
    await expect(
      withBackoff(async () => {
        calls++;
        throw new EngineError("key rejected", false);
      }),
    ).rejects.toThrow("key rejected");
    expect(calls).toBe(1);
  });
  it("gives up after the last attempt", async () => {
    await expect(
      withBackoff(async () => Promise.reject(new EngineError("busy", true)), { attempts: 3, sleep: async () => {} }),
    ).rejects.toThrow("busy");
  });
  it("parses Retry-After seconds", () => {
    expect(parseRetryAfter("12")).toBe(12000);
    expect(parseRetryAfter(null)).toBeUndefined();
  });
});

describe("response parsers", () => {
  it("reads Gemini text and grounding sources, without duplicates", () => {
    const r = parseGemini(
      {
        candidates: [
          {
            content: { parts: [{ text: "Ledgerly and " }, { text: "Paybook are popular." }] },
            groundingMetadata: {
              groundingChunks: [
                { web: { uri: "https://vertexaisearch.cloud.google.com/a", title: "g2.com" } },
                { web: { uri: "https://vertexaisearch.cloud.google.com/a", title: "g2.com" } },
                { web: { uri: "https://vertexaisearch.cloud.google.com/b", title: "reddit.com" } },
              ],
            },
          },
        ],
      },
      "gemini-2.5-flash",
    );
    expect(r.text).toBe("Ledgerly and Paybook are popular.");
    expect(r.citations.map((c) => c.title)).toEqual(["g2.com", "reddit.com"]);
    expect(r.costMicros).toBe(0);
  });
  it("treats a blocked Gemini prompt as a non-retryable error", () => {
    expect(() => parseGemini({ promptFeedback: { blockReason: "SAFETY" } }, "m")).toThrow(EngineError);
  });
  it("reads OpenAI url citations", () => {
    const r = parseOpenAI(
      {
        output: [
          { type: "web_search_call" },
          { type: "message", content: [{ type: "output_text", text: "Try Ledgerly.", annotations: [{ type: "url_citation", url: "https://g2.com/x", title: "G2" }] }] },
        ],
      },
      "m",
    );
    expect(r.citations).toEqual([{ url: "https://g2.com/x", title: "G2" }]);
  });
  it("reads Perplexity search results", () => {
    const r = parsePerplexity({ choices: [{ message: { content: "Answer" } }], search_results: [{ url: "https://a.com", title: "A" }] }, "sonar");
    expect(r.citations[0].url).toBe("https://a.com");
  });
  it("reads an AI Overview and treats a missing one as no answer", () => {
    expect(parseAiOverview(undefined)).toBeNull();
    const r = parseAiOverview({ text_blocks: [{ snippet: "Options:", list: [{ title: "Ledgerly", snippet: "cheap" }] }], references: [{ link: "https://b.com" }] });
    expect(r?.text).toBe("Options:\n- Ledgerly: cheap");
    expect(r?.citations).toEqual([{ url: "https://b.com", title: undefined }]);
  });
});

describe("demo answers", () => {
  const brand = {
    name: "Ledgerly",
    domain: "ledgerly.com",
    category: "invoicing software",
    audience: "freelancers",
    competitors: [
      { name: "Paybook", domain: "paybook.io" },
      { name: "Billwise", domain: "billwise.co" },
    ],
  };
  it("is reproducible for the same seed", () => {
    expect(demoAnswer("openai", "best invoicing app", 1, brand, "run-1")).toEqual(demoAnswer("openai", "best invoicing app", 1, brand, "run-1"));
  });
  it("varies across runs and only names known brands", () => {
    const texts = new Set<string>();
    let named = 0;
    for (let i = 1; i <= 20; i++) {
      const a = demoAnswer("perplexity", "best invoicing app", i, brand, "run-2");
      texts.add(a.text);
      expect(a.costMicros).toBe(0);
      expect(a.model).toBe("demo-sample");
      const m = findMentions(a.text, [
        { key: "own", name: "Ledgerly", domain: "", own: true },
        { key: "a", name: "Paybook", domain: "", own: false },
        { key: "b", name: "Billwise", domain: "", own: false },
      ]);
      expect(m.length).toBeGreaterThan(0);
      if (m.some((x) => x.own)) named++;
    }
    expect(texts.size).toBeGreaterThan(5);
    expect(named).toBeGreaterThan(0);
    expect(named).toBeLessThan(20);
  });
});
