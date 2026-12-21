import { describe, expect, it } from "vitest";
import { computeMetrics, type SampleFacts } from "@/lib/analysis/metrics";
import { buildFixes } from "@/lib/analysis/fixes";

const s = (promptId: string, engine: SampleFacts["engine"], named: string[], domains: string[], ok = true): SampleFacts => ({
  id: Math.random().toString(36),
  promptId,
  engine,
  ok,
  named: named.map((key, i) => ({ key, position: i + 1 })),
  domains,
});

const samples = [
  s("p1", "openai", ["own", "r1"], ["g2.com"]),
  s("p1", "openai", ["r1"], ["g2.com", "reddit.com"]),
  s("p1", "openai", ["r1", "own"], ["reddit.com"]),
  s("p1", "gemini", ["r1"], ["g2.com"]),
  s("p1", "gemini", ["r1"], ["g2.com"]),
  s("p1", "gemini", [], [], false),
  s("p2", "openai", ["own"], ["ledgerly.com"]),
  s("p2", "gemini", ["r1"], ["g2.com"]),
];

describe("computeMetrics", () => {
  const m = computeMetrics(samples, ["r1"], ["openai", "gemini"]);
  it("counts failed answers out of the rate", () => {
    expect(m.answered).toBe(7);
    expect(m.failed).toBe(1);
    expect(m.own.overall).toEqual({ hits: 3, total: 7, rate: 3 / 7 });
  });
  it("splits by engine", () => {
    expect(m.own.byEngine.openai?.rate).toBe(3 / 4);
    expect(m.own.byEngine.gemini?.rate).toBe(0);
  });
  it("averages position when named", () => {
    expect(m.own.avgPosition).toBeCloseTo((1 + 2 + 1) / 3);
  });
  it("flags sites cited for rivals but not you", () => {
    const g2 = m.sources.find((x) => x.domain === "g2.com")!;
    expect(g2).toMatchObject({ answers: 5, withOwn: 1, withRivalOnly: 4, outreach: true });
    expect(m.sources.find((x) => x.domain === "reddit.com")!.outreach).toBe(false);
  });
});

describe("buildFixes", () => {
  const metrics = computeMetrics(samples, ["r1"], ["openai", "gemini"]);
  const fixes = buildFixes({
    brand: { name: "Ledgerly", domain: "ledgerly.com", category: "invoicing software", audience: "freelancers" },
    competitors: [{ id: "r1", name: "Paybook", domain: "paybook.io" }],
    prompts: [
      { id: "p1", text: "best invoicing app" },
      { id: "p2", text: "cheap invoicing" },
    ],
    samples,
    metrics,
    engines: ["openai", "gemini"],
  });
  it("returns at most five, ranked", () => {
    expect(fixes.length).toBeGreaterThan(0);
    expect(fixes.length).toBeLessThanOrEqual(5);
    for (let i = 1; i < fixes.length; i++) expect(fixes[i - 1].score).toBeGreaterThanOrEqual(fixes[i].score);
  });
  it("leads with a comparison page against the rival that replaces you", () => {
    expect(fixes[0].kind).toBe("comparison_page");
    expect(fixes[0].title).toContain("Paybook");
    expect(fixes[0].evidence).toContain("4 of 7");
  });
  it("includes outreach, engine gap and valid JSON-LD", () => {
    expect(fixes.some((f) => f.kind === "outreach" && f.title.includes("g2.com"))).toBe(true);
    expect(fixes.some((f) => f.kind === "content" && f.title.includes("Gemini"))).toBe(true);
    const faq = fixes.find((f) => f.kind === "faq")!;
    const json = faq.draft.split('<script type="application/ld+json">')[1].split("</script>")[0];
    expect(JSON.parse(json)["@type"]).toBe("FAQPage");
  });
  it("leaves unknown facts as blanks instead of inventing them", () => {
    const cmp = fixes.find((f) => f.kind === "comparison_page")!;
    expect(cmp.draft).toContain("[your price]");
  });
});
