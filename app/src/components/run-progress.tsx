"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Shows scan progress and refreshes the page until the scan finishes. */
export function RunProgress({ completed, planned, demo }: { completed: number; planned: number; demo: boolean }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => router.refresh(), 2500);
    return () => clearInterval(t);
  }, [router]);
  const pct = planned ? Math.min(100, Math.round((completed / planned) * 100)) : 0;
  return (
    <div className="panel p-4" role="status" aria-live="polite">
      <div className="flex items-baseline justify-between gap-4 text-sm">
        <span className="text-ink2">Scanning{demo ? " with sample answers" : ""}</span>
        <span className="num text-ink">
          {completed} / {planned} answers
        </span>
      </div>
      <div className="mt-3 h-1 overflow-hidden rounded-full bg-line">
        <div className="h-full bg-ink2 transition-[width] duration-500" style={{ width: `${pct}%` }} />
      </div>
      {!demo && <p className="mt-2 text-[12px] text-ink3">Live engines are paced to stay inside free-tier limits, so this can take a few minutes.</p>}
    </div>
  );
}
