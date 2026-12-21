import "server-only";
import { notFound } from "next/navigation";
import { asTenant } from "./db";
import { requireUser } from "./auth";
import { loadFacts } from "./scan";
import { computeMetrics } from "./analysis/metrics";

// Data access layer. Every read starts from the verified session and runs
// under row-level security, so pages cannot ask for another tenant's data.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function assertId(id: string) {
  if (!UUID.test(id)) notFound();
  return id;
}

export async function listBrands() {
  const user = await requireUser();
  return asTenant(user.id, async (tx) => {
    const brands = await tx.brand.findMany({
      orderBy: { createdAt: "asc" },
      include: {
        _count: { select: { competitors: true, prompts: { where: { active: true } } } },
        runs: { where: { status: "done" }, orderBy: { createdAt: "desc" }, take: 1 },
      },
    });
    return Promise.all(
      brands.map(async (b) => {
        const run = b.runs[0];
        if (!run) return { ...b, rate: null as number | null, lastRun: null as Date | null };
        const [ok, own] = await Promise.all([
          tx.sample.count({ where: { runId: run.id, status: "ok" } }),
          tx.mention.count({ where: { isOwn: true, sample: { runId: run.id, status: "ok" } } }),
        ]);
        return { ...b, rate: ok ? own / ok : null, lastRun: run.finishedAt };
      }),
    );
  });
}

export async function getBrand(id: string) {
  assertId(id);
  const user = await requireUser();
  const brand = await asTenant(user.id, (tx) =>
    tx.brand.findUnique({
      where: { id },
      include: {
        competitors: { orderBy: { name: "asc" } },
        prompts: { orderBy: [{ active: "desc" }, { createdAt: "asc" }] },
      },
    }),
  );
  if (!brand) notFound();
  return { user, brand };
}

export async function getOverview(brandId: string) {
  const { user, brand } = await getBrand(brandId);
  return asTenant(user.id, async (tx) => {
    const runs = await tx.run.findMany({ where: { brandId }, orderBy: { createdAt: "desc" }, take: 12 });
    const active = runs.find((r) => r.status === "queued" || r.status === "running") ?? null;
    const latest = runs.find((r) => r.status === "done") ?? null;
    const failed = runs[0]?.status === "failed" ? runs[0] : null;

    // Mention rate per finished run, oldest first, for the trend line.
    const trend = await Promise.all(
      runs
        .filter((r) => r.status === "done")
        .reverse()
        .map(async (r) => {
          const [ok, own] = await Promise.all([
            tx.sample.count({ where: { runId: r.id, status: "ok" } }),
            tx.mention.count({ where: { isOwn: true, sample: { runId: r.id, status: "ok" } } }),
          ]);
          return { runId: r.id, at: r.finishedAt ?? r.createdAt, rate: ok ? own / ok : null };
        }),
    );

    if (!latest) return { brand, active, latest, failed, trend, metrics: null, fixes: [] };
    const facts = await loadFacts(tx, { runId: latest.id });
    const metrics = computeMetrics(facts, brand.competitors.map((c) => c.id), latest.engines);
    const fixes = await tx.fix.findMany({ where: { runId: latest.id }, orderBy: { rank: "asc" } });
    return { brand, active, latest, failed, trend, metrics, fixes };
  });
}

export async function getAnswers(brandId: string, filter: { engine?: string; promptId?: string; named?: string; page: number }) {
  const { user, brand } = await getBrand(brandId);
  const PAGE = 20;
  return asTenant(user.id, async (tx) => {
    const latest = await tx.run.findFirst({ where: { brandId, status: { in: ["done", "running"] } }, orderBy: { createdAt: "desc" } });
    if (!latest) return { brand, latest: null, rows: [], total: 0, page: 1, pages: 1 };
    const where = {
      runId: latest.id,
      ...(filter.engine && latest.engines.includes(filter.engine as never) ? { engine: filter.engine as never } : {}),
      ...(filter.promptId && UUID.test(filter.promptId) ? { promptId: filter.promptId } : {}),
      ...(filter.named === "yes" ? { mentions: { some: { isOwn: true } } } : {}),
      ...(filter.named === "no" ? { mentions: { none: { isOwn: true } } } : {}),
    };
    const total = await tx.sample.count({ where });
    const pages = Math.max(1, Math.ceil(total / PAGE));
    const page = Math.min(Math.max(1, filter.page), pages);
    const rows = await tx.sample.findMany({
      where,
      orderBy: [{ askedAt: "asc" }],
      skip: (page - 1) * PAGE,
      take: PAGE,
      include: {
        mentions: { orderBy: { position: "asc" }, include: { competitor: { select: { name: true } } } },
        citations: { orderBy: { position: "asc" } },
      },
    });
    return { brand, latest, rows, total, page, pages };
  });
}

export async function getReport(brandId: string) {
  return getOverview(brandId);
}
