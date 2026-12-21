"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { FormError, Hint, Input, Label, Textarea } from "@/components/ui/field";
import { CompetitorRows } from "@/components/competitor-rows";
import type { EngineStatus } from "@/lib/engines/types";
import type { FormState } from "../../actions";

type Brand = {
  name: string;
  domain: string;
  category: string;
  audience: string;
  description: string;
  demo: boolean;
  engines: string[];
  runsPerPrompt: number;
  competitors: { name: string; domain: string }[];
};

export function SettingsForm({
  brand,
  engines,
  action,
}: {
  brand: Brand;
  engines: EngineStatus[];
  action: (s: FormState, f: FormData) => Promise<FormState>;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="grid gap-12 lg:grid-cols-2">
      <div className="space-y-5">
        <h3 className="text-[13px] font-medium uppercase tracking-[0.08em] text-ink3">Brand</h3>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <Label htmlFor="name">Brand name</Label>
            <Input id="name" name="name" defaultValue={brand.name} maxLength={80} required />
          </div>
          <div>
            <Label htmlFor="domain">Website</Label>
            <Input id="domain" name="domain" defaultValue={brand.domain} required />
          </div>
        </div>
        <div>
          <Label htmlFor="category">What you sell</Label>
          <Input id="category" name="category" defaultValue={brand.category} maxLength={80} required />
        </div>
        <div>
          <Label htmlFor="audience">Who buys it</Label>
          <Input id="audience" name="audience" defaultValue={brand.audience} maxLength={120} />
        </div>
        <div>
          <Label htmlFor="description">Description</Label>
          <Textarea id="description" name="description" defaultValue={brand.description} maxLength={400} />
        </div>
        <div>
          <h3 className="mb-3 mt-8 text-[13px] font-medium uppercase tracking-[0.08em] text-ink3">Competitors</h3>
          <CompetitorRows initial={brand.competitors} />
          <Hint>Removing a competitor also removes its history.</Hint>
        </div>
      </div>

      <div className="space-y-8">
        <fieldset>
          <legend className="mb-3 text-[13px] font-medium uppercase tracking-[0.08em] text-ink3">Answers come from</legend>
          <div className="space-y-2">
            <label className="flex cursor-pointer gap-3 rounded-sm border border-line p-3 has-[:checked]:border-ink3">
              <input type="radio" name="mode" value="demo" defaultChecked={brand.demo} className="mt-1 accent-[#b4f23e]" />
              <span>
                <span className="block text-sm font-medium">Demo samples</span>
                <span className="block text-[13px] text-ink3">Generated answers. No engine is called and nothing is billed.</span>
              </span>
            </label>
            <label className="flex cursor-pointer gap-3 rounded-sm border border-line p-3 has-[:checked]:border-ink3">
              <input type="radio" name="mode" value="live" defaultChecked={!brand.demo} className="mt-1 accent-[#b4f23e]" />
              <span>
                <span className="block text-sm font-medium">Live engines</span>
                <span className="block text-[13px] text-ink3">Real answers from the engines switched on below. Engines that are off are skipped.</span>
              </span>
            </label>
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-3 text-[13px] font-medium uppercase tracking-[0.08em] text-ink3">Engines to track</legend>
          <ul className="divide-y divide-line rounded border border-line">
            {engines.map((e) => (
              <li key={e.id}>
                <label className="flex cursor-pointer items-start gap-3 p-3">
                  <input type="checkbox" name="engines" value={e.id} defaultChecked={brand.engines.includes(e.id)} className="mt-1 accent-[#b4f23e]" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 text-sm font-medium">
                      {e.label}
                      <span className={`text-[11px] font-normal ${e.enabled ? "text-lime" : "text-ink3"}`}>{e.enabled ? "Live" : "Off"}</span>
                      {e.paid && <span className="text-[11px] font-normal text-ink3">Paid API</span>}
                    </span>
                    <span className="block text-[12px] text-ink3">{e.note}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>

        <div>
          <Label htmlFor="runsPerPrompt">Runs per prompt</Label>
          <select
            id="runsPerPrompt"
            name="runsPerPrompt"
            defaultValue={brand.runsPerPrompt}
            className="h-10 w-full rounded-sm border border-line2 bg-bg px-3 text-sm text-ink"
          >
            {[3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n} times each
              </option>
            ))}
          </select>
          <Hint>More runs give a steadier mention rate, and cost more on paid engines.</Hint>
        </div>

        <FormError message={state.error} />
        <div className="flex items-center gap-3 border-t border-line pt-5">
          <Button type="submit" disabled={pending}>
            {pending ? "Saving..." : "Save settings"}
          </Button>
          {state.fields?.saved && <span className="text-[13px] text-ink3">Saved</span>}
        </div>
      </div>
    </form>
  );
}
