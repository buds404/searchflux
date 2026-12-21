"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { FormError, Hint, Input, Label } from "@/components/ui/field";
import type { AuthState } from "./actions";

type Props = {
  mode: "login" | "signup";
  action: (state: AuthState, form: FormData) => Promise<AuthState>;
};

export function AuthForm({ mode, action }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const login = mode === "login";

  if (state.notice) {
    return <p className="rounded-sm border border-line2 bg-bg3 px-4 py-3 text-sm text-ink2">{state.notice}</p>;
  }

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <div>
        <Label htmlFor="email">Work email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required defaultValue={state.email} />
      </div>
      <div>
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete={login ? "current-password" : "new-password"}
          minLength={10}
          required
        />
        {!login && <Hint>At least 10 characters.</Hint>}
      </div>
      <FormError message={state.error} />
      <Button type="submit" variant="primary" size="lg" className="w-full" disabled={pending}>
        {pending ? "One moment..." : login ? "Sign in" : "Create account"}
      </Button>
      <p className="text-center text-[13px] text-ink3">
        {login ? "New to SearchFlux? " : "Already have an account? "}
        <Link href={login ? "/signup" : "/login"} className="text-ink underline decoration-line2 underline-offset-4 hover:decoration-ink">
          {login ? "Create an account" : "Sign in"}
        </Link>
      </p>
    </form>
  );
}
