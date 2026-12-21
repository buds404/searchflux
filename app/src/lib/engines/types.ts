export type EngineId = "gemini" | "openai" | "perplexity" | "aio";

export const ENGINE_IDS: EngineId[] = ["openai", "perplexity", "gemini", "aio"];

export type Citation = { url: string; title?: string };

export type EngineAnswer = {
  text: string;
  citations: Citation[];
  model: string;
  /** Estimated cost of this one call in millionths of a US dollar. */
  costMicros: number;
};

/** What a scan needs to know about the brand. Demo answers are built from it. */
export type BrandContext = {
  name: string;
  domain: string;
  category: string;
  audience: string;
  competitors: { name: string; domain: string }[];
};

export type EngineQuery = {
  prompt: string;
  attempt: number;
  brand: BrandContext;
  /** Used by demo mode so a scan is reproducible. */
  seed: string;
  signal?: AbortSignal;
};

export type EngineStatus = {
  id: EngineId;
  label: string;
  enabled: boolean;
  paid: boolean;
  /** Plain-language reason when the engine is off. */
  note: string;
};

export interface Engine {
  id: EngineId;
  label: string;
  paid: boolean;
  status(): EngineStatus;
  ask(q: EngineQuery): Promise<EngineAnswer>;
}

export class EngineError extends Error {
  constructor(
    message: string,
    readonly retryable: boolean,
    readonly rateLimited = false,
    readonly retryAfterMs?: number,
  ) {
    super(message);
    this.name = "EngineError";
  }
}

export const ENGINE_LABELS: Record<EngineId, string> = {
  gemini: "Gemini",
  openai: "ChatGPT",
  perplexity: "Perplexity",
  aio: "AI Overviews",
};
