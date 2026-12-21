import { cn } from "@/lib/cn";

/** Mention rate over past scans. Lime line, last point marked. */
export function Trend({ points, className }: { points: (number | null)[]; className?: string }) {
  const vals = points.map((p) => p ?? 0);
  if (vals.length < 2) return null;
  const w = 220;
  const h = 56;
  const pad = 4;
  const x = (i: number) => pad + (i * (w - pad * 2)) / (vals.length - 1);
  const y = (v: number) => h - pad - v * (h - pad * 2);
  const d = vals.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const last = vals.length - 1;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={cn("h-14 w-full max-w-[220px]", className)} role="img" aria-label={`Mention rate over the last ${vals.length} scans`}>
      <line x1={pad} x2={w - pad} y1={y(0)} y2={y(0)} className="stroke-line" />
      <path d={d} fill="none" className="stroke-lime" strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx={x(last)} cy={y(vals[last])} r="3" className="fill-lime" />
    </svg>
  );
}

/** A horizontal rate bar. Lime only for the user's own brand. */
export function RateBar({ rate, own }: { rate: number | null; own?: boolean }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-[1px] bg-line" aria-hidden="true">
      <div className={cn("h-full", own ? "bg-lime" : "bg-rival")} style={{ width: `${Math.round((rate ?? 0) * 100)}%` }} />
    </div>
  );
}

/** One square per answer: filled when the brand was named. */
export function RunDots({ hits, total }: { hits: number; total: number }) {
  return (
    <span className="inline-flex gap-[3px]" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={cn("size-2 rounded-[1px]", i < hits ? "bg-lime" : "border border-line2")} />
      ))}
    </span>
  );
}
