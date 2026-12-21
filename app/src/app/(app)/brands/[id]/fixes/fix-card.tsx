"use client";

import { useActionState, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import type { FormState } from "../../actions";

type Fix = { id: string; rank: number; kind: string; title: string; why: string; evidence: string; draft: string; status: string };

const LABEL: Record<string, string> = {
  comparison_page: "Comparison page",
  faq: "FAQ and structured data",
  schema: "Structured data",
  outreach: "Outreach",
  content: "Content",
};

export function FixCard({
  fix,
  save,
  setStatus,
}: {
  fix: Fix;
  save: (s: FormState, f: FormData) => Promise<FormState>;
  setStatus: (status: "open" | "approved" | "dismissed") => Promise<void>;
}) {
  const [state, saveAction, saving] = useActionState(save, {});
  const [pending, start] = useTransition();
  const [copied, setCopied] = useState(false);
  const [dirty, setDirty] = useState(false);

  return (
    <article id={`fix-${fix.rank}`} className={`panel print-light scroll-mt-20 break-inside-avoid ${fix.status === "dismissed" ? "opacity-50" : ""}`}>
      <header className="flex flex-wrap items-start gap-4 border-b border-line p-5">
        <span className="num text-[13px] text-ink3">{String(fix.rank).padStart(2, "0")}</span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] uppercase tracking-[0.08em] text-ink3">{LABEL[fix.kind] ?? fix.kind}</p>
          <h3 className="mt-0.5 text-[17px] font-medium">{fix.title}</h3>
          <p className="mt-2 max-w-[70ch] text-sm text-ink2">{fix.why}</p>
          <p className="num mt-2 text-[12px] text-ink3">{fix.evidence}</p>
        </div>
        <div className="no-print flex items-center gap-2">
          {fix.status === "approved" ? (
            <span className="rounded-sm border border-lime/40 px-2 py-1 text-[12px] text-lime">Approved</span>
          ) : fix.status === "dismissed" ? (
            <span className="text-[12px] text-ink3">Dismissed</span>
          ) : null}
          {fix.status !== "approved" && (
            <Button size="sm" disabled={pending} onClick={() => start(() => setStatus("approved"))}>
              Approve
            </Button>
          )}
          {fix.status === "open" ? (
            <Button size="sm" variant="ghost" disabled={pending} onClick={() => start(() => setStatus("dismissed"))}>
              Dismiss
            </Button>
          ) : (
            <Button size="sm" variant="ghost" disabled={pending} onClick={() => start(() => setStatus("open"))}>
              Reopen
            </Button>
          )}
        </div>
      </header>
      <form action={saveAction} className="p-5">
        <label htmlFor={`draft-${fix.id}`} className="mb-2 block text-[12px] text-ink3">
          Draft. Fill in the [bracketed] parts before you publish.
        </label>
        <textarea
          id={`draft-${fix.id}`}
          name="draft"
          defaultValue={fix.draft}
          onChange={() => setDirty(true)}
          rows={Math.min(22, fix.draft.split("\n").length + 1)}
          spellCheck={false}
          className="no-print num w-full resize-y rounded-sm border border-line bg-bg p-3 text-[12.5px] leading-relaxed text-ink outline-none focus:border-ink3"
        />
        <pre className="hidden whitespace-pre-wrap font-mono text-[11px] print:block">{fix.draft}</pre>
        <div className="no-print mt-3 flex items-center gap-2">
          <Button type="submit" size="sm" disabled={saving || !dirty}>
            {saving ? "Saving..." : "Save edits"}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={async (e) => {
              const area = (e.currentTarget.form?.elements.namedItem("draft") as HTMLTextAreaElement | null)?.value ?? fix.draft;
              await navigator.clipboard.writeText(area);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
          >
            {copied ? "Copied" : "Copy"}
          </Button>
          {state.fields?.saved && !dirty && <span className="text-[12px] text-ink3">Saved</span>}
        </div>
      </form>
    </article>
  );
}
