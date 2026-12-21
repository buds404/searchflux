"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { FormError, Input, Label } from "@/components/ui/field";
import type { FormState } from "../../actions";

export function DeleteForm({ name, action }: { name: string; action: (s: FormState, f: FormData) => Promise<FormState> }) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="max-w-md space-y-3">
      <Label htmlFor="confirm">
        Type <span className="font-medium text-ink">{name}</span> to delete this brand, its prompts and every stored answer.
      </Label>
      <Input id="confirm" name="confirm" autoComplete="off" />
      <FormError message={state.error} />
      <Button type="submit" variant="danger" disabled={pending}>
        Delete brand
      </Button>
    </form>
  );
}
