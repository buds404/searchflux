import Link from "next/link";
import type { Metadata } from "next";
import { getAnswers } from "@/lib/data";
import { ENGINE_LABELS, type EngineId } from "@/lib/engines/types";
import { fmtTime, fmtUsd } from "@/lib/format";
import { AnswerText } from "@/components/answer-text";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Answers" };

function one(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

export default async function AnswersPage({ params, searchParams }: PageProps<"/brands/[id]/answers">) {
  const { id } = await params;
  const sp = await searchParams;
  const filter = {
    engine: one(sp.engine),
    promptId: one(sp.prompt),
    named: one(sp.named),
    page: Number(one(sp.page)) || 1,
  };
  const { brand, latest, rows, total, page, pages } = await getAnswers(id, filter);
  const rivals = brand.competitors.map((c) => c.name);

  const href = (patch: Record<string, string | undefined>) => {
    const q = new URLSearchParams();
    const merged = { engine: filter.engine, prompt: filter.promptId, named: filter.named, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) q.set(k, v);
    const s = q.toString();
    return `/brands/${brand.id}/answers${s ? `?${s}` : ""}`;
  };

  if (!latest) {
    return <p className="panel mt-8 p-8 text-sm text-ink2">Answers appear here after your first scan.</p>;
  }

  const chip = (active: boolean) =>
    cn("rounded-sm border px-2.5 py-1 text-[13px]", active ? "border-ink3 bg-bg3 text-ink" : "border-line text-ink3 hover:text-ink2");

  return (
    <div className="pt-8">
      <h2 className="text-lg font-medium">Every answer, as returned</h2>
      <p className="mb-5 mt-1 max-w-[70ch] text-[13px] text-ink3">
        Stored word for word with the query, engine, model and time, so any number on the overview can be checked. Scan started{" "}
        {fmtTime(latest.createdAt)}.
      </p>

      <div className="mb-6 flex flex-wrap items-center gap-2" role="group" aria-label="Filter answers">
        <Link href={href({ engine: undefined, page: undefined })} className={chip(!filter.engine)}>
          All engines
        </Link>
        {latest.engines.map((e) => (
          <Link key={e} href={href({ engine: e, page: undefined })} className={chip(filter.engine === e)}>
            {ENGINE_LABELS[e]}
          </Link>
        ))}
        <span className="mx-2 h-4 w-px bg-line" />
        <Link href={href({ named: filter.named === "yes" ? undefined : "yes", page: undefined })} className={chip(filter.named === "yes")}>
          Names {brand.name}
        </Link>
        <Link href={href({ named: filter.named === "no" ? undefined : "no", page: undefined })} className={chip(filter.named === "no")}>
          Leaves {brand.name} out
        </Link>
        {filter.promptId && (
          <Link href={href({ prompt: undefined, page: undefined })} className={chip(true)}>
            One prompt ×
          </Link>
        )}
        <span className="num ml-auto text-[12px] text-ink3">{total} answers</span>
      </div>

      <ol className="space-y-4">
        {rows.map((s) => (
          <li key={s.id} className="panel">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line px-4 py-2.5 text-[12px] text-ink3">
              <span className="font-medium text-ink">{ENGINE_LABELS[s.engine as EngineId]}</span>
              <span className="num">run {s.attempt}</span>
              <span className="num">{fmtTime(s.askedAt)}</span>
              <span className="num">{s.model}</span>
              <span className="num">{s.latencyMs} ms</span>
              {s.costMicros > 0 && <span className="num">{fmtUsd(s.costMicros)}</span>}
              {s.simulated && <span className="rounded-sm border border-line2 px-1.5 text-[11px]">sample</span>}
              <span className="ml-auto">
                {s.status !== "ok" ? (
                  <span className="text-red">{s.status === "rate_limited" ? "Rate limited" : "Failed"}</span>
                ) : s.mentions.some((m) => m.isOwn) ? (
                  <span className="text-lime">Named #{s.mentions.find((m) => m.isOwn)!.position}</span>
                ) : (
                  <span>Not named</span>
                )}
              </span>
            </div>
            <div className="px-4 py-3">
              <p className="mb-2 text-[13px] text-ink3">
                Query: <span className="text-ink2">{s.query}</span>
              </p>
              {s.status === "ok" ? (
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink">
                  {s.answer ? <AnswerText text={s.answer} own={brand.name} rivals={rivals} /> : <span className="text-ink3">No AI answer was shown for this query.</span>}
                </p>
              ) : (
                <p className="text-sm text-red">{s.error}</p>
              )}
              {s.citations.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {s.citations.map((c) => (
                    <li key={c.id}>
                      <a
                        href={c.url}
                        target="_blank"
                        rel="noopener noreferrer nofollow"
                        className="num inline-block rounded-sm border border-line px-2 py-0.5 text-[12px] text-ink2 hover:border-line2 hover:text-ink"
                        title={c.title || c.url}
                      >
                        {c.position}. {c.domain}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </li>
        ))}
        {!rows.length && <li className="panel p-6 text-center text-sm text-ink3">No answers match these filters.</li>}
      </ol>

      {pages > 1 && (
        <nav className="mt-6 flex items-center justify-between text-sm" aria-label="Pages">
          {page > 1 ? <Link href={href({ page: String(page - 1) })} className="text-ink2 hover:text-ink">Previous</Link> : <span />}
          <span className="num text-[12px] text-ink3">
            Page {page} of {pages}
          </span>
          {page < pages ? <Link href={href({ page: String(page + 1) })} className="text-ink2 hover:text-ink">Next</Link> : <span />}
        </nav>
      )}
    </div>
  );
}
