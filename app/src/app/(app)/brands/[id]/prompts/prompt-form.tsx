"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { FormError, Hint, Label, Textarea } from "@/components/ui/field";
import type { FormState } from "../../actions";

type P = { id: string; text: string; intent: string; source: string; active: boolean };

const INTENT: Record<string, string> = {
  discovery: "Discovery",
  problem: "Problem",
  alternatives: "Alternatives",
  comparison: "Comparison",
  brand: "Your brand",
  custom: "Yours",
};

export function PromptForm({
  prompts,
  action,
  firstRun,
  max,
}: {
  prompts: P[];
  action: (s: FormState, f: FormData) => Promise<FormState>;
  firstRun: boolean;
  max: number;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const [count, setCount] = useState(prompts.filter((p) => p.active).length);

  return (
    <form
      action={formAction}
      onChange={(e) => setCount(new FormData(e.currentTarget).getAll("active").length)}
      className="grid gap-10 lg:grid-cols-[1.5fr_1fr]"
    >
      <fieldset>
        <legend className="sr-only">Prompts to track</legend>
        <div className="mb-3 flex items-baseline justify-between text-[13px]">
          <span className="text-ink3">Tracking</span>
          <span className={`num ${count > max ? "text-red" : "text-ink2"}`}>
            {count} / {max}
          </span>
        </div>
        <ul className="divide-y divide-line rounded border border-line">
          {prompts.map((p) => (
            <li key={p.id}>
              <label className="flex cursor-pointer items-start gap-3 px-4 py-3 hover:bg-bg2">
                <input
                  type="checkbox"
                  name="active"
                  value={p.id}
                  defaultChecked={p.active}
                  className="mt-1 size-4 shrink-0 accent-[#b4f23e]"
                />
                <span className="min-w-0 flex-1 text-sm text-ink">{p.text}</span>
                <span className="shrink-0 text-[11px] text-ink3">{INTENT[p.intent] ?? p.intent}</span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>

      <div className="space-y-5">
        <div>
          <Label htmlFor="custom">Add your own (one per line)</Label>
          <Textarea id="custom" name="custom" rows={5} placeholder="best invoicing app for Philippine freelancers" />
          <Hint>Write them the way a buyer would type them. New prompts are tracked right away.</Hint>
        </div>
        <FormError message={state.error} />
        <div className="flex flex-wrap gap-3 border-t border-line pt-5">
          <Button type="submit" name="intent" value="start" variant={firstRun ? "primary" : "secondary"} disabled={pending}>
            {pending ? "Saving..." : firstRun ? "Save and run first scan" : "Save and scan now"}
          </Button>
          <Button type="submit" name="intent" value="save" variant="ghost" disabled={pending}>
            Save only
          </Button>
        </div>
      </div>
    </form>
  );
}
