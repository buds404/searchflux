// Numbers for the dashboard, computed from stored samples only.

import type { EngineId } from "../engines/types";

export type SampleFacts = {
  id: string;
  promptId: string;
  engine: EngineId;
  ok: boolean;
  /** Keys of entities named, in order. "own" is the brand itself. */
  named: { key: string; position: number }[];
  domains: string[];
};

export type Rate = { hits: number; total: number; rate: number | null };

function rate(hits: number, total: number): Rate {
  return { hits, total, rate: total ? hits / total : null };
}

export type EntityRow = { key: string; byEngine: Partial<Record<EngineId, Rate>>; overall: Rate; avgPosition: number | null };
export type SourceRow = { domain: string; answers: number; withOwn: number; withRivalOnly: number; outreach: boolean };
export type Cell = { promptId: string; engine: EngineId; rate: Rate };

export type Metrics = {
  answered: number;
  failed: number;
  own: EntityRow;
  entities: EntityRow[];
  cells: Cell[];
  sources: SourceRow[];
};

export function computeMetrics(samples: SampleFacts[], entityKeys: string[], engines: EngineId[]): Metrics {
  const ok = samples.filter((s) => s.ok);

  const entityRow = (key: string): EntityRow => {
    const byEngine: Partial<Record<EngineId, Rate>> = {};
    for (const e of engines) {
      const set = ok.filter((s) => s.engine === e);
      byEngine[e] = rate(set.filter((s) => s.named.some((n) => n.key === key)).length, set.length);
    }
    const positions = ok.flatMap((s) => s.named.filter((n) => n.key === key).map((n) => n.position));
    return {
      key,
      byEngine,
      overall: rate(positions.length, ok.length),
      avgPosition: positions.length ? positions.reduce((a, b) => a + b, 0) / positions.length : null,
    };
  };

  const promptIds = [...new Set(ok.map((s) => s.promptId))];
  const cells: Cell[] = [];
  for (const p of promptIds) {
    for (const e of engines) {
      const set = ok.filter((s) => s.promptId === p && s.engine === e);
      cells.push({ promptId: p, engine: e, rate: rate(set.filter((s) => s.named.some((n) => n.key === "own")).length, set.length) });
    }
  }

  const byDomain = new Map<string, SourceRow>();
  for (const s of ok) {
    const own = s.named.some((n) => n.key === "own");
    const rival = s.named.some((n) => n.key !== "own");
    for (const d of new Set(s.domains)) {
      const row = byDomain.get(d) ?? { domain: d, answers: 0, withOwn: 0, withRivalOnly: 0, outreach: false };
      row.answers++;
      if (own) row.withOwn++;
      else if (rival) row.withRivalOnly++;
      byDomain.set(d, row);
    }
  }
  // Outreach list: sites cited in "rivals but not you" answers clearly more often
  // than answers in general are. A site that is cited everywhere says little.
  const rivalOnlyAll = ok.filter((s) => !s.named.some((n) => n.key === "own") && s.named.length > 0).length;
  const baseline = ok.length ? rivalOnlyAll / ok.length : 0;
  const sources = [...byDomain.values()]
    .map((r) => ({
      ...r,
      outreach: r.withRivalOnly >= 2 && r.withRivalOnly > r.withOwn && r.withRivalOnly / r.answers >= baseline + 0.15,
    }))
    .sort((a, b) => b.answers - a.answers || a.domain.localeCompare(b.domain));

  return {
    answered: ok.length,
    failed: samples.length - ok.length,
    own: entityRow("own"),
    entities: entityKeys.map(entityRow),
    cells,
    sources,
  };
}

export function pct(r: Rate | null | undefined): string {
  return r?.rate == null ? "n/a" : `${Math.round(r.rate * 100)}%`;
}
