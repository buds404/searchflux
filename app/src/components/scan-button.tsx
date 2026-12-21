"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import type { FormState } from "@/app/(app)/brands/actions";

export function ScanButton({
  action,
  label = "Run scan now",
  primary = true,
}: {
  action: (state: FormState) => Promise<FormState>;
  label?: string;
  primary?: boolean;
}) {
  const [state, run, pending] = useActionState(action, {});
  return (
    <form action={run} className="flex flex-col items-end gap-1">
      <Button type="submit" variant={primary ? "primary" : "secondary"} disabled={pending}>
        {pending ? "Starting..." : label}
      </Button>
      {state.error && (
        <p role="alert" className="max-w-[280px] text-right text-[12px] text-red">
          {state.error}
        </p>
      )}
    </form>
  );
}
