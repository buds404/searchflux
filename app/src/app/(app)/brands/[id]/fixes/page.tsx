import type { Metadata } from "next";
import { getReport } from "@/lib/data";
import { fmtDate, pctText } from "@/lib/format";
import { ENGINE_LABELS } from "@/lib/engines/types";
import { PrintButton } from "@/components/print-button";
import { Mark } from "@/components/logo";
import { saveFixDraft, setFixStatus } from "../../actions";
import { FixCard } from "./fix-card";

export const metadata: Metadata = { title: "Fixes report" };

export default async function FixesPage({ params }: PageProps<"/brands/[id]/fixes">) {
  const { id } = await params;
  const { brand, latest, metrics, fixes } = await getReport(id);

  if (!latest || !metrics) {
    return <p className="panel mt-8 p-8 text-sm text-ink2">The fixes report is written after your first scan.</p>;
  }

  const engines = latest.engines;
  const topRival = [...metrics.entities].sort((a, b) => (b.overall.rate ?? 0) - (a.overall.rate ?? 0))[0];
  const rivalName = topRival ? brand.competitors.find((c) => c.id === topRival.key)?.name : undefined;

  return (
    <div className="pt-8">
      {/* Print header */}
      <div className="mb-6 hidden items-center gap-3 print:flex">
        <Mark className="size-6 text-black" />
        <span className="font-medium">SearchFlux report: {brand.name}</span>
        <span className="ml-auto text-sm">{fmtDate(latest.finishedAt ?? latest.createdAt)}</span>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-medium">Weekly report and top fixes</h2>
          <p className="mt-1 text-[13px] text-ink3">From the scan finished {fmtDate(latest.finishedAt ?? latest.createdAt)}.</p>
        </div>
        <div className="no-print">
          <PrintButton />
        </div>
      </div>

      <section className="print-light mt-6 grid gap-px overflow-hidden rounded border border-line bg-line sm:grid-cols-3" aria-label="Summary">
        <div className="bg-bg2 p-5">
          <p className="text-[13px] text-ink3">Mention rate</p>
          <p className="num mt-2 text-[34px] leading-none text-lime">{pctText(metrics.own.overall.rate)}</p>
          <p className="num mt-2 text-[12px] text-ink3">
            {metrics.own.overall.hits} of {metrics.own.overall.total} answers
          </p>
        </div>
        <div className="bg-bg2 p-5">
          <p className="text-[13px] text-ink3">By engine</p>
          <ul className="mt-2 space-y-1 text-[13px]">
            {engines.map((e) => (
              <li key={e} className="flex justify-between gap-3">
                <span className="text-ink2">{ENGINE_LABELS[e]}</span>
                <span className="num text-ink">{pctText(metrics.own.byEngine[e]?.rate)}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="bg-bg2 p-5">
          <p className="text-[13px] text-ink3">Most named rival</p>
          <p className="mt-2 text-[17px] font-medium">{rivalName ?? "--"}</p>
          <p className="num mt-1 text-[12px] text-ink3">{topRival ? `${pctText(topRival.overall.rate)} of answers` : ""}</p>
        </div>
      </section>

      <div className="mt-8 space-y-5">
        {fixes.map((f) => (
          <FixCard
            key={f.id}
            fix={f}
            save={saveFixDraft.bind(null, brand.id, f.id)}
            setStatus={setFixStatus.bind(null, brand.id, f.id)}
          />
        ))}
        {!fixes.length && <p className="panel p-6 text-sm text-ink2">Nothing urgent this week. You show up in most answers.</p>}
      </div>
    </div>
  );
}
