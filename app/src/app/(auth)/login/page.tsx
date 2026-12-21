import type { Metadata } from "next";
import { AuthForm } from "../auth-form";
import { signIn } from "../actions";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <>
      <h1 className="mb-1 text-2xl font-semibold">Sign in</h1>
      <p className="mb-7 text-sm text-ink2">See how AI search talks about your brand this week.</p>
      <AuthForm mode="login" action={signIn} />
    </>
  );
}
