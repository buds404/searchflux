import Link from "next/link";
import type { Metadata } from "next";
import { getOverview } from "@/lib/data";
import { ENGINE_LABELS } from "@/lib/engines/types";
import { fmtTime, fmtUsd, pctText } from "@/lib/format";
import { RateBar, RunDots, Trend } from "@/components/charts";
import { RunProgress } from "@/components/run-progress";
import { ScanButton } from "@/components/scan-button";
import { startScan } from "../actions";

export const metadata: Metadata = { title: "Overview" };

const FIX_LABEL = {
  comparison_page: "Comparison page",
  faq: "FAQ",
  schema: "Structured data",
  outreach: "Outreach",
  content: "Content",
} as const;

export default async function OverviewPage({ params }: PageProps<"/brands/[id]">) {
  const { id } = await params;
  const { brand, active, latest, failed, trend, metrics, fixes } = await getOverview(id);
  const scan = startScan.bind(null, brand.id);
  const promptText = new Map(brand.prompts.map((p) => [p.id, p.text]));
  const compName = new Map(brand.competitors.map((c) => [c.id, c.name]));

  const head = (
    <div className="mt-8 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h2 className="text-lg font-medium">AI search visibility</h2>
        <p className="text-[13px] text-ink3">
          {latest?.finishedAt
            ? `Latest scan ${fmtTime(latest.finishedAt)}, Manila time. Re-runs every Monday at 6 AM.`
            : "No finished scan yet."}
        </p>
      </div>
      {!active && <ScanButton action={scan} primary={!latest} label={latest ? "Run again" : "Run first scan"} />}
    </div>
  );
  const failNote = failed && !active && (
    <p role="alert" className="mt-4 rounded-sm border border-red/30 bg-red/5 px-3 py-2 text-[13px] text-red">
      The last scan failed: {failed.error ?? "unknown error"}
    </p>
  );

  if (!metrics || !latest) {
    return (
      <>
        {head}
        {failNote}
        <div className="mt-6">
          {active ? (
            <RunProgress completed={active.completed} planned={active.planned} demo={brand.demo} />
          ) : (
            <div className="panel p-8 text-sm text-ink2">
              <p>
                Your first scan asks each active prompt on each engine {brand.runsPerPrompt} times. Results show up here when it
                finishes.
              </p>
            </div>
          )}
        </div>
      </>
    );
  }

  const prev = trend.length >= 2 ? trend[trend.length - 2].rate : null;
  const now = metrics.own.overall.rate;
  const delta = now != null && prev != null ? Math.round((now - prev) * 100) : null;
  const promptIds = [...new Set(metrics.cells.map((c) => c.promptId))];
  const engines = latest.engines;
  const rows = [
    { key: "own", name: brand.name, own: true, row: metrics.own },
    ...metrics.entities
      .map((e) => ({ key: e.key, name: compName.get(e.key) ?? "Removed competitor", own: false, row: e }))
      .sort((a, b) => (b.row.overall.rate ?? 0) - (a.row.overall.rate ?? 0)),
  ];

  return (
    <>
      {head}
      {failNote}
      {active && (
        <div className="mt-4">
          <RunProgress completed={active.completed} planned={active.planned} demo={brand.demo} />
        </div>
      )}

      {/* Headline numbers */}
      <section className="mt-6 grid gap-px overflow-hidden rounded border border-line bg-line md:grid-cols-[1.4fr_1fr_1fr_1fr]" aria-label="Summary">
        <div className="bg-bg2 p-5">
          <p className="text-[13px] text-ink3">Mention rate</p>
          <div className="mt-2 flex items-end justify-between gap-4">
            <div>
              <p className="num text-[52px] leading-none text-lime">{pctText(now)}</p>
              <p className="mt-2 text-[13px] text-ink2">
                Named in <span className="num text-ink">{metrics.own.overall.hits}</span> of{" "}
                <span className="num text-ink">{metrics.own.overall.total}</span> answers
              </p>
              {delta != null && (
                <p className="mt-1 text-[12px] text-ink3">
                  <span className="num">
                    {delta > 0 ? "+" : ""}
                    {delta}
                  </span>{" "}
                  points since the last scan
                </p>
              )}
            </div>
            <Trend points={trend.map((t) => t.rate)} className="hidden sm:block" />
          </div>
        </div>
        <Stat label="Average position when named" value={metrics.own.avgPosition ? `#${metrics.own.avgPosition.toFixed(1)}` : "--"} note="1 means named first" />
        <Stat
          label="Answers sampled"
          value={String(metrics.answered)}
          note={`${promptIds.length} prompts × ${engines.length} engines × ${latest.runsPerPrompt} runs${metrics.failed ? `, ${metrics.failed} failed` : ""}`}
        />
        <Stat label="API cost of this scan" value={fmtUsd(latest.costMicros)} note={brand.demo ? "Demo answers cost nothing" : "Estimate from list prices"} />
      </section>

      {/* Competitors by engine */}
      <section className="mt-10" aria-labelledby="cmp">
        <h2 id="cmp" className="text-lg font-medium">
          Who gets named, by engine
        </h2>
        <p className="mb-4 text-[13px] text-ink3">Share of answers that name each brand.</p>
        <div className="overflow-x-auto rounded border border-line">
          <table className="w-full min-w-[640px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-line bg-bg2 text-left text-[12px] text-ink3">
                <th scope="col" className="px-4 py-2.5 font-normal">
                  Brand
                </th>
                {engines.map((e) => (
                  <th key={e} scope="col" className="px-4 py-2.5 font-normal">
                    {ENGINE_LABELS[e]}
                  </th>
                ))}
                <th scope="col" className="px-4 py-2.5 font-normal">
                  All engines
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key} className="border-b border-line last:border-0">
                  <th scope="row" className={`px-4 py-3 text-left font-medium ${r.own ? "text-ink" : "text-ink2"}`}>
                    {r.name}
                    {r.own && <span className="ml-2 text-[11px] font-normal text-ink3">you</span>}
                  </th>
                  {engines.map((e) => (
                    <td key={e} className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <span className={`num w-10 shrink-0 text-[13px] ${r.own ? "text-lime" : "text-ink2"}`}>{pctText(r.row.byEngine[e]?.rate)}</span>
                        <RateBar rate={r.row.byEngine[e]?.rate ?? null} own={r.own} />
                      </div>
                    </td>
                  ))}
                  <td className={`num px-4 py-3 text-[13px] ${r.own ? "text-lime" : "text-ink"}`}>{pctText(r.row.overall.rate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Prompt by engine grid */}
      <section className="mt-10" aria-labelledby="grid">
        <h2 id="grid" className="text-lg font-medium">
          Prompt by prompt
        </h2>
        <p className="mb-4 text-[13px] text-ink3">Each square is one answer. Filled means {brand.name} was named.</p>
        <div className="overflow-x-auto rounded border border-line">
          <table className="w-full min-w-[720px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-line bg-bg2 text-left text-[12px] text-ink3">
                <th scope="col" className="px-4 py-2.5 font-normal">
                  Buyer prompt
                </th>
                {engines.map((e) => (
                  <th key={e} scope="col" className="w-[130px] px-4 py-2.5 font-normal">
                    {ENGINE_LABELS[e]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {promptIds.map((pid) => (
                <tr key={pid} className="border-b border-line last:border-0 hover:bg-bg2">
                  <th scope="row" className="px-4 py-3 text-left font-normal text-ink2">
                    <Link href={`/brands/${brand.id}/answers?prompt=${pid}`} className="hover:text-ink">
                      {promptText.get(pid) ?? "Removed prompt"}
                    </Link>
                  </th>
                  {engines.map((e) => {
                    const c = metrics.cells.find((x) => x.promptId === pid && x.engine === e)?.rate;
                    return (
                      <td key={e} className="px-4 py-3">
                        {c && c.total ? (
                          <Link
                            href={`/brands/${brand.id}/answers?prompt=${pid}&engine=${e}`}
                            className="flex items-center gap-2"
                            aria-label={`${ENGINE_LABELS[e]}: named in ${c.hits} of ${c.total}`}
                          >
                            <RunDots hits={c.hits} total={c.total} />
                            <span className="num text-[12px] text-ink3">
                              {c.hits}/{c.total}
                            </span>
                          </Link>
                        ) : (
                          <span className="text-[12px] text-ink3">no answer</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1.2fr_1fr]">
        {/* Sources */}
        <section aria-labelledby="src">
          <h2 id="src" className="text-lg font-medium">
            Sites the engines cite
          </h2>
          <p className="mb-4 text-[13px] text-ink3">Outreach targets are cited when rivals are named and you are not.</p>
          <div className="overflow-x-auto rounded border border-line">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-line bg-bg2 text-left text-[12px] text-ink3">
                  <th scope="col" className="px-4 py-2.5 font-normal">
                    Site
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right font-normal">
                    Answers
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right font-normal">
                    Names you
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right font-normal">
                    Rivals only
                  </th>
                </tr>
              </thead>
              <tbody>
                {metrics.sources.slice(0, 10).map((s) => (
                  <tr key={s.domain} className="border-b border-line last:border-0">
                    <th scope="row" className="num px-4 py-2.5 text-left text-[13px] font-normal text-ink">
                      {s.domain}
                      {s.outreach && <span className="ml-2 rounded-sm border border-lime/40 px-1 py-px font-sans text-[11px] text-lime">Outreach</span>}
                    </th>
                    <td className="num px-4 py-2.5 text-right text-[13px] text-ink2">{s.answers}</td>
                    <td className="num px-4 py-2.5 text-right text-[13px] text-ink2">{s.withOwn}</td>
                    <td className="num px-4 py-2.5 text-right text-[13px] text-ink2">{s.withRivalOnly}</td>
                  </tr>
                ))}
                {!metrics.sources.length && (
                  <tr>
                    <td colSpan={4} className="px-4 py-6 text-center text-[13px] text-ink3">
                      No citations in this scan.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Fixes preview */}
        <section aria-labelledby="fx">
          <div className="flex items-baseline justify-between">
            <h2 id="fx" className="text-lg font-medium">
              Top fixes
            </h2>
            <Link href={`/brands/${brand.id}/fixes`} className="text-[13px] text-ink2 underline decoration-line2 underline-offset-4 hover:text-ink">
              Open report
            </Link>
          </div>
          <p className="mb-4 text-[13px] text-ink3">Ranked by how many answers they could change. Each has a draft.</p>
          <ol className="divide-y divide-line rounded border border-line">
            {fixes.map((f) => (
              <li key={f.id} className="flex gap-4 p-4">
                <span className="num pt-px text-[13px] text-ink3">{String(f.rank).padStart(2, "0")}</span>
                <div className="min-w-0">
                  <p className="text-[11px] uppercase tracking-[0.08em] text-ink3">{FIX_LABEL[f.kind]}</p>
                  <Link href={`/brands/${brand.id}/fixes#fix-${f.rank}`} className="font-medium hover:underline">
                    {f.title}
                  </Link>
                  <p className="mt-1 text-[13px] text-ink3">{f.evidence}</p>
                </div>
              </li>
            ))}
            {!fixes.length && <li className="p-4 text-[13px] text-ink3">Nothing urgent. You show up in most answers.</li>}
          </ol>
        </section>
      </div>
    </>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="bg-bg2 p-5">
      <p className="text-[13px] text-ink3">{label}</p>
      <p className="num mt-2 text-[30px] leading-none text-ink">{value}</p>
      <p className="mt-2 text-[12px] text-ink3">{note}</p>
    </div>
  );
}
