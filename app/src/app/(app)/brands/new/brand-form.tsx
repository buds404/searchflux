"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { FormError, Hint, Input, Label, Textarea } from "@/components/ui/field";
import { CompetitorRows } from "@/components/competitor-rows";
import { createBrand, type FormState } from "../actions";

export function BrandForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(createBrand, {});
  const f = state.fields ?? {};
  return (
    <form action={action} className="grid gap-10 lg:grid-cols-[1fr_1fr]">
      <fieldset className="space-y-5">
        <legend className="mb-4 text-[13px] font-medium uppercase tracking-[0.08em] text-ink3">Your brand</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <Label htmlFor="name">Brand name</Label>
            <Input id="name" name="name" required maxLength={80} defaultValue={f.name} placeholder="Ledgerly" />
          </div>
          <div>
            <Label htmlFor="domain">Website</Label>
            <Input id="domain" name="domain" required defaultValue={f.domain} placeholder="ledgerly.com" />
          </div>
        </div>
        <div>
          <Label htmlFor="category">What you sell</Label>
          <Input id="category" name="category" required maxLength={80} defaultValue={f.category} placeholder="invoicing software" />
          <Hint>The words a buyer would use. This shapes the suggested prompts.</Hint>
        </div>
        <div>
          <Label htmlFor="audience">Who buys it (optional)</Label>
          <Input id="audience" name="audience" maxLength={120} defaultValue={f.audience} placeholder="freelancers and small agencies" />
        </div>
        <div>
          <Label htmlFor="description">One-line description (optional)</Label>
          <Textarea id="description" name="description" maxLength={400} defaultValue={f.description} />
        </div>
      </fieldset>

      <div className="space-y-5">
        <fieldset>
          <legend className="mb-4 text-[13px] font-medium uppercase tracking-[0.08em] text-ink3">Competitors</legend>
          <p className="mb-4 text-sm text-ink2">Up to five. We track how often each one is named next to you, or instead of you.</p>
          <CompetitorRows />
        </fieldset>
        <FormError message={state.error} />
        <div className="flex items-center gap-4 border-t border-line pt-5">
          <Button type="submit" variant="primary" size="lg" disabled={pending}>
            {pending ? "Writing your prompts..." : "Continue to prompts"}
          </Button>
          <p className="text-[12px] text-ink3">New brands start in demo mode, at no cost.</p>
        </div>
      </div>
    </form>
  );
}
