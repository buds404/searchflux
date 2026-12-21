// Pure text analysis: who is named in an answer, in what order, and which
// sites it cites. No AI involved, so results are exact and repeatable.

export type Entity = { key: string; name: string; domain: string; own: boolean };

export type FoundMention = { key: string; own: boolean; position: number; index: number; snippet: string };

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Domain without scheme, www. or path. Returns "" for anything that is not a hostname. */
export function normalizeDomain(input: string): string {
  let s = input.trim().toLowerCase();
  if (!s) return "";
  if (!/^[a-z]+:\/\//.test(s)) s = `https://${s}`;
  try {
    const host = new URL(s).hostname.replace(/^www\./, "");
    return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host) ? host : "";
  } catch {
    return "";
  }
}

/** Patterns that count as naming an entity: its name as a whole word, or its domain. */
function patterns(e: Entity): RegExp[] {
  const out: RegExp[] = [];
  const name = e.name.trim();
  if (name.length >= 2) out.push(new RegExp(`(?<![\\p{L}\\p{N}])${escapeRe(name)}(?![\\p{L}\\p{N}])`, "iu"));
  if (e.domain) out.push(new RegExp(`(?<![\\p{L}\\p{N}.-])(?:www\\.)?${escapeRe(e.domain)}(?![\\p{L}\\p{N}-])`, "iu"));
  return out;
}

function snippetAround(text: string, index: number, length: number): string {
  const start = Math.max(0, index - 80);
  const end = Math.min(text.length, index + length + 80);
  const s = text.slice(start, end).replace(/\s+/g, " ").replace(/\*\*/g, "").trim();
  return `${start > 0 ? "..." : ""}${s}${end < text.length ? "..." : ""}`;
}

export function findMentions(text: string, entities: Entity[]): FoundMention[] {
  const found: FoundMention[] = [];
  for (const e of entities) {
    let best: { index: number; length: number } | null = null;
    for (const re of patterns(e)) {
      const m = re.exec(text);
      if (m && (best === null || m.index < best.index)) best = { index: m.index, length: m[0].length };
    }
    if (best) found.push({ key: e.key, own: e.own, position: 0, index: best.index, snippet: snippetAround(text, best.index, best.length) });
  }
  found.sort((a, b) => a.index - b.index);
  found.forEach((f, i) => (f.position = i + 1));
  return found;
}

/** Grounding links are often redirects; prefer the title when it looks like a domain. */
export function citationDomain(url: string, title?: string): string {
  const fromTitle = title ? normalizeDomain(title) : "";
  const fromUrl = normalizeDomain(url);
  const redirect = /(^|\.)vertexaisearch\.cloud\.google\.com$|(^|\.)google\.com$/.test(fromUrl);
  if (redirect && fromTitle) return fromTitle;
  return fromUrl || fromTitle;
}

export function safeHttpUrl(url: string): string | null {
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}
