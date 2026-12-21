import "server-only";
import { asTenant, type Tx } from "./db";
import { ask, liveEngines } from "./engines";
import { EngineError, type BrandContext, type EngineId } from "./engines/types";
import { citationDomain, findMentions, safeHttpUrl, type Entity } from "./analysis/extract";
import { computeMetrics, type SampleFacts } from "./analysis/metrics";
import { buildFixes } from "./analysis/fixes";

// A scan is split into units (one prompt on one engine, all attempts) so the
// scheduler can run each unit as its own retryable step.

export type Unit = { promptId: string; engine: EngineId };

/** Minimum gap between calls per engine. Gemini's free tier allows about 10 a minute. */
export const PACE_MS: Record<EngineId, number> = { gemini: 6_500, openai: 1_000, perplexity: 1_000, aio: 1_000 };

export class ScanError extends Error {}

export async function createRun(userId: string, brandId: string, trigger: "manual" | "scheduled") {
  return asTenant(userId, async (tx) => {
    const brand = await tx.brand.findUnique({
      where: { id: brandId },
      include: { prompts: { where: { active: true }, select: { id: true } } },
    });
    if (!brand) throw new ScanError("Brand not found");
    const busy = await tx.run.findFirst({
      where: { brandId, status: { in: ["queued", "running"] }, createdAt: { gt: new Date(Date.now() - 60 * 60 * 1000) } },
    });
    if (busy) throw new ScanError("A scan is already running for this brand.");
    if (!brand.prompts.length) throw new ScanError("Turn on at least one prompt first.");
    const engines = brand.demo ? brand.engines : liveEngines(brand.engines);
    if (!engines.length) throw new ScanError("No engine is switched on. Use demo mode or add a Gemini key.");

    const run = await tx.run.create({
      data: {
        brandId,
        trigger,
        engines,
        runsPerPrompt: brand.runsPerPrompt,
        planned: brand.prompts.length * engines.length * brand.runsPerPrompt,
      },
    });
    return run.id;
  });
}

export async function runUnits(userId: string, runId: string): Promise<{ units: Unit[]; demo: boolean }> {
  return asTenant(userId, async (tx) => {
    const run = await tx.run.update({
      where: { id: runId },
      data: { status: "running", startedAt: new Date() },
      include: { brand: { include: { prompts: { where: { active: true }, select: { id: true } } } } },
    });
    const units = run.brand.prompts.flatMap((p) => run.engines.map((engine) => ({ promptId: p.id, engine })));
    return { units, demo: run.brand.demo };
  });
}

/** Ask one prompt on one engine N times and store every answer verbatim. */
export async function executeUnit(userId: string, runId: string, unit: Unit, sleep?: (ms: number) => Promise<void>) {
  const ctx = await asTenant(userId, async (tx) => {
    const run = await tx.run.findUniqueOrThrow({
      where: { id: runId },
      include: { brand: { include: { competitors: true } } },
    });
    const prompt = await tx.prompt.findUniqueOrThrow({ where: { id: unit.promptId } });
    const done = await tx.sample.findMany({
      where: { runId, promptId: unit.promptId, engine: unit.engine },
      select: { attempt: true },
    });
    return { run, prompt, done: new Set(done.map((d) => d.attempt)) };
  });

  const { run, prompt } = ctx;
  const brand: BrandContext = {
    name: run.brand.name,
    domain: run.brand.domain,
    category: run.brand.category,
    audience: run.brand.audience,
    competitors: run.brand.competitors.map((c) => ({ name: c.name, domain: c.domain })),
  };
  const entities: Entity[] = [
    { key: "own", name: run.brand.name, domain: run.brand.domain, own: true },
    ...run.brand.competitors.map((c) => ({ key: c.id, name: c.name, domain: c.domain, own: false })),
  ];
  const pause = sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));

  for (let attempt = 1; attempt <= run.runsPerPrompt; attempt++) {
    // Retried steps skip attempts that are already stored.
    if (ctx.done.has(attempt)) continue;
    const askedAt = new Date();
    const t0 = Date.now();
    let status: "ok" | "error" | "rate_limited" = "ok";
    let answer = { text: "", citations: [] as { url: string; title?: string }[], model: run.brand.demo ? "demo-sample" : unit.engine, costMicros: 0 };
    let error: string | null = null;
    try {
      answer = await ask(unit.engine, { prompt: prompt.text, attempt, brand, seed: runId }, run.brand.demo);
    } catch (err) {
      status = err instanceof EngineError && err.rateLimited ? "rate_limited" : "error";
      error = err instanceof Error ? err.message.slice(0, 300) : "Unknown error";
    }
    const latencyMs = Date.now() - t0;
    const mentions = status === "ok" ? findMentions(answer.text, entities) : [];
    const citations = answer.citations
      .map((c, i) => ({ url: safeHttpUrl(c.url), title: (c.title ?? "").slice(0, 300), position: i + 1, raw: c }))
      .filter((c): c is typeof c & { url: string } => c.url !== null)
      .map((c) => ({ url: c.url.slice(0, 2000), title: c.title, position: c.position, domain: citationDomain(c.url, c.raw.title) }))
      .filter((c) => c.domain);

    await asTenant(userId, async (tx) => {
      const sample = await tx.sample.create({
        data: {
          brandId: run.brandId,
          runId,
          promptId: prompt.id,
          engine: unit.engine,
          model: answer.model,
          simulated: run.brand.demo,
          attempt,
          query: prompt.text,
          askedAt,
          latencyMs,
          status,
          answer: answer.text,
          error,
          costMicros: answer.costMicros,
        },
      });
      if (mentions.length) {
        await tx.mention.createMany({
          data: mentions.map((m) => ({
            brandId: run.brandId,
            sampleId: sample.id,
            competitorId: m.own ? null : m.key,
            isOwn: m.own,
            position: m.position,
            snippet: m.snippet.slice(0, 400),
          })),
        });
      }
      if (citations.length) {
        await tx.citation.createMany({ data: citations.map((c) => ({ ...c, brandId: run.brandId, sampleId: sample.id })) });
      }
      await tx.run.update({
        where: { id: runId },
        data: { completed: { increment: 1 }, costMicros: { increment: answer.costMicros } },
      });
    });

    if (!run.brand.demo && attempt < run.runsPerPrompt) await pause(PACE_MS[unit.engine]);
  }
}

/** Compute the scan's fixes and close it. */
export async function finishRun(userId: string, runId: string) {
  await asTenant(
    userId,
    async (tx) => {
      const run = await tx.run.findUniqueOrThrow({
        where: { id: runId },
        include: { brand: { include: { competitors: true, prompts: { where: { active: true } } } } },
      });
      const facts = await loadFacts(tx, { runId });
      const metrics = computeMetrics(facts, run.brand.competitors.map((c) => c.id), run.engines);
      const fixes = buildFixes({
        brand: run.brand,
        competitors: run.brand.competitors,
        prompts: run.brand.prompts,
        samples: facts,
        metrics,
        engines: run.engines,
      });
      await tx.fix.deleteMany({ where: { runId } });
      if (fixes.length) {
        await tx.fix.createMany({
          data: fixes.map((f, i) => ({
            brandId: run.brandId,
            runId,
            rank: i + 1,
            kind: f.kind,
            title: f.title,
            why: f.why,
            evidence: f.evidence,
            draft: f.draft,
          })),
        });
      }
      const failedAll = metrics.answered === 0;
      await tx.run.update({
        where: { id: runId },
        data: {
          status: failedAll ? "failed" : "done",
          finishedAt: new Date(),
          error: failedAll ? "No engine returned an answer. Check the Answers tab for the errors." : null,
        },
      });
    },
    { timeout: 60_000 },
  );
}

export async function failRun(userId: string, runId: string, message: string) {
  await asTenant(userId, (tx) =>
    tx.run.update({ where: { id: runId }, data: { status: "failed", finishedAt: new Date(), error: message.slice(0, 300) } }),
  );
}

/** Run a whole scan in this process. Used when Inngest is not configured. */
export async function executeRunInline(userId: string, runId: string) {
  try {
    const { units, demo } = await runUnits(userId, runId);
    let last: Partial<Record<EngineId, number>> = {};
    for (const unit of units) {
      const wait = (last[unit.engine] ?? 0) + PACE_MS[unit.engine] - Date.now();
      if (wait > 0 && !demo) await new Promise((r) => setTimeout(r, wait));
      await executeUnit(userId, runId, unit);
      last = { ...last, [unit.engine]: Date.now() };
    }
    await finishRun(userId, runId);
  } catch (err) {
    console.error("Scan failed", runId, err);
    await failRun(userId, runId, "The scan stopped unexpectedly. Try again.").catch(() => {});
  }
}


/** Samples reduced to what the metrics need. */
export async function loadFacts(tx: Tx, where: { runId: string }): Promise<SampleFacts[]> {
  const rows = await tx.sample.findMany({
    where,
    select: {
      id: true,
      promptId: true,
      engine: true,
      status: true,
      mentions: { select: { isOwn: true, competitorId: true, position: true } },
      citations: { select: { domain: true } },
    },
  });
  return rows.map((r) => ({
    id: r.id,
    promptId: r.promptId,
    engine: r.engine,
    ok: r.status === "ok",
    named: r.mentions.map((m) => ({ key: m.isOwn ? "own" : m.competitorId!, position: m.position })),
    domains: r.citations.map((c) => c.domain),
  }));
}
