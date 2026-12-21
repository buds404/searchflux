"use client";

import { useState } from "react";
import { Input } from "@/components/ui/field";
import { Button } from "@/components/ui/button";

type Row = { key: number; name: string; domain: string };

export function CompetitorRows({ initial, max = 5 }: { initial?: { name: string; domain: string }[]; max?: number }) {
  const [rows, setRows] = useState<Row[]>(() => {
    const start = initial?.length ? initial : [{ name: "", domain: "" }, { name: "", domain: "" }];
    return start.map((r, i) => ({ ...r, key: i }));
  });
  const [next, setNext] = useState(rows.length);

  return (
    <div>
      <div className="mb-1.5 hidden grid-cols-[1fr_1fr_auto] gap-2 text-[13px] text-ink2 sm:grid">
        <span id="cn">Competitor</span>
        <span id="cd">Website</span>
        <span className="w-16" />
      </div>
      <ul className="space-y-2">
        {rows.map((r, i) => (
          <li key={r.key} className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <Input name="competitorName" aria-label={`Competitor ${i + 1} name`} defaultValue={r.name} placeholder="Name" maxLength={80} />
            <Input name="competitorDomain" aria-label={`Competitor ${i + 1} website`} defaultValue={r.domain} placeholder="rival.com" maxLength={200} />
            <Button
              type="button"
              variant="ghost"
              className="w-16"
              onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}
              aria-label={`Remove competitor ${i + 1}`}
            >
              Remove
            </Button>
          </li>
        ))}
      </ul>
      {rows.length < max && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="mt-2 -ml-3"
          onClick={() => {
            setRows((rs) => [...rs, { key: next, name: "", domain: "" }]);
            setNext((n) => n + 1);
          }}
        >
          + Add competitor
        </Button>
      )}
    </div>
  );
}
