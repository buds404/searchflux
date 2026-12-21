import { describe, expect, it } from "vitest";
import { citationDomain, findMentions, normalizeDomain, safeHttpUrl } from "@/lib/analysis/extract";

const entities = [
  { key: "own", name: "Ledgerly", domain: "ledgerly.com", own: true },
  { key: "c1", name: "Paybook", domain: "paybook.io", own: false },
  { key: "c2", name: "Inv", domain: "inv.app", own: false },
];

describe("normalizeDomain", () => {
  it("strips scheme, www and path", () => {
    expect(normalizeDomain("https://www.Ledgerly.com/pricing?x=1")).toBe("ledgerly.com");
    expect(normalizeDomain("ledgerly.com")).toBe("ledgerly.com");
  });
  it("rejects things that are not hostnames", () => {
    expect(normalizeDomain("not a domain")).toBe("");
    expect(normalizeDomain("localhost")).toBe("");
    expect(normalizeDomain("javascript:alert(1)")).toBe("");
  });
});

describe("findMentions", () => {
  it("orders entities by first appearance", () => {
    const text = "Try Paybook first. Ledgerly is cheaper. See ledgerly.com for plans.";
    const m = findMentions(text, entities);
    expect(m.map((x) => [x.key, x.position])).toEqual([
      ["c1", 1],
      ["own", 2],
    ]);
  });
  it("matches whole words only", () => {
    expect(findMentions("Invoices and invoicing tools", entities)).toEqual([]);
    expect(findMentions("Inv is fine", entities).map((m) => m.key)).toEqual(["c2"]);
  });
  it("counts a bare domain as a mention", () => {
    expect(findMentions("Read more at paybook.io/blog", entities).map((m) => m.key)).toEqual(["c1"]);
  });
  it("is case-insensitive", () => {
    expect(findMentions("LEDGERLY wins", entities)[0].key).toBe("own");
  });
});

describe("citations", () => {
  it("uses the title when Gemini returns a redirect link", () => {
    expect(citationDomain("https://vertexaisearch.cloud.google.com/grounding-api-redirect/abc", "g2.com")).toBe("g2.com");
  });
  it("uses the url host otherwise", () => {
    expect(citationDomain("https://www.capterra.com/p/1", "Capterra")).toBe("capterra.com");
  });
  it("only allows http and https links", () => {
    expect(safeHttpUrl("javascript:alert(1)")).toBeNull();
    expect(safeHttpUrl("data:text/html,hi")).toBeNull();
    expect(safeHttpUrl("https://g2.com/x")).toBe("https://g2.com/x");
  });
});
