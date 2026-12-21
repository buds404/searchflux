// Buyer prompts to track. With a Gemini key the list is written by Gemini from
// the brand's details; without one it comes from templates. Either way the
// owner reviews and edits it before anything runs.

export type SuggestInput = {
  name: string;
  category: string;
  audience: string;
  description: string;
  competitors: { name: string }[];
};

export type Suggested = { text: string; intent: "discovery" | "comparison" | "alternatives" | "problem" | "brand" };

export function templatePrompts(b: SuggestInput): Suggested[] {
  const cat = b.category.trim() || "software";
  const who = b.audience.trim();
  const forWho = who ? ` for ${who}` : "";
  const out: Suggested[] = [
    { text: `What is the best ${cat}${forWho}?`, intent: "discovery" },
    { text: `Which ${cat} do you recommend${forWho} on a small budget?`, intent: "discovery" },
    { text: `Top ${cat} tools in ${new Date().getFullYear()}`, intent: "discovery" },
    { text: `What ${cat} is easiest to set up${forWho}?`, intent: "problem" },
    { text: `I need ${cat}${forWho}. What should I look for and which ones are good?`, intent: "problem" },
  ];
  for (const c of b.competitors.slice(0, 3)) {
    out.push({ text: `What are the best alternatives to ${c.name}?`, intent: "alternatives" });
  }
  if (b.competitors[0]) out.push({ text: `${b.competitors[0].name} vs ${b.name}: which is better?`, intent: "comparison" });
  out.push({ text: `Is ${b.name} a good choice for ${cat}?`, intent: "brand" });
  return out;
}

const INTENTS = new Set(["discovery", "comparison", "alternatives", "problem", "brand"]);

/** Parse and clean a model's JSON list. Anything malformed is dropped, not trusted. */
export function parseSuggested(raw: string): Suggested[] {
  const start = raw.indexOf("[");
  const end = raw.lastIndexOf("]");
  if (start < 0 || end <= start) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw.slice(start, end + 1));
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const seen = new Set<string>();
  const out: Suggested[] = [];
  for (const item of data) {
    const text = typeof item?.text === "string" ? item.text.replace(/\s+/g, " ").trim().slice(0, 200) : "";
    const intent = INTENTS.has(item?.intent) ? item.intent : "discovery";
    if (text.length < 8 || seen.has(text.toLowerCase())) continue;
    seen.add(text.toLowerCase());
    out.push({ text, intent });
  }
  return out.slice(0, 15);
}

export function suggestionRequest(b: SuggestInput): string {
  return [
    "You help a marketing team track how AI assistants recommend products.",
    "Write 12 questions a real buyer would type into ChatGPT or Google when looking for a product like the one below.",
    "Mix: general discovery questions that do not name any brand, problem-led questions, 'alternatives to' questions about the competitors, one or two comparisons, and one question about the brand itself.",
    "Write them the way people actually type: plain, specific, no marketing language.",
    'Reply with JSON only: [{"text": "...", "intent": "discovery|problem|alternatives|comparison|brand"}]',
    "",
    `Brand: ${b.name}`,
    `Category: ${b.category}`,
    b.audience ? `Customers: ${b.audience}` : "",
    b.description ? `What it does: ${b.description}` : "",
    b.competitors.length ? `Competitors: ${b.competitors.map((c) => c.name).join(", ")}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}
