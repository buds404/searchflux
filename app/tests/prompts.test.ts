import { describe, expect, it } from "vitest";
import { parseSuggested, templatePrompts } from "@/lib/prompts/suggest";

describe("prompt suggestions", () => {
  it("builds template prompts from brand details", () => {
    const p = templatePrompts({ name: "Ledgerly", category: "invoicing software", audience: "freelancers", description: "", competitors: [{ name: "Paybook" }] });
    expect(p.length).toBeGreaterThanOrEqual(8);
    expect(p.some((x) => x.text.includes("alternatives to Paybook"))).toBe(true);
    expect(p.some((x) => x.text.includes("for freelancers"))).toBe(true);
  });
  it("cleans model output and drops junk", () => {
    const raw = 'Sure! [{"text":"best invoicing app for freelancers","intent":"discovery"},{"text":"x"},{"text":"BEST invoicing app for freelancers"},{"text":"Paybook alternatives","intent":"weird"}]';
    expect(parseSuggested(raw)).toEqual([
      { text: "best invoicing app for freelancers", intent: "discovery" },
      { text: "Paybook alternatives", intent: "discovery" },
    ]);
  });
  it("returns nothing for invalid JSON", () => {
    expect(parseSuggested("no json here")).toEqual([]);
  });
});
