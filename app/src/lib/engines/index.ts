import "server-only";
import { demoAnswer } from "./demo";
import { gemini } from "./gemini";
import { aio, openai, perplexity } from "./paid";
import { ENGINE_IDS, type Engine, type EngineAnswer, type EngineId, type EngineQuery, type EngineStatus } from "./types";

const ENGINES: Record<EngineId, Engine> = { openai, perplexity, gemini, aio };

export function engineStatuses(): EngineStatus[] {
  return ENGINE_IDS.map((id) => ENGINES[id].status());
}

/** Ask one engine one question. Demo brands never leave the server. */
export async function ask(engine: EngineId, q: EngineQuery, demo: boolean): Promise<EngineAnswer> {
  if (demo) return demoAnswer(engine, q.prompt, q.attempt, q.brand, q.seed);
  return ENGINES[engine].ask(q);
}

/** Engines a live scan can actually use right now. */
export function liveEngines(wanted: EngineId[]): EngineId[] {
  return wanted.filter((id) => ENGINES[id].status().enabled);
}
