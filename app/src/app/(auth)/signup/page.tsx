import type { Metadata } from "next";
import { AuthForm } from "../auth-form";
import { signUp } from "../actions";

export const metadata: Metadata = { title: "Create account" };

export default function SignupPage() {
  return (
    <>
      <h1 className="mb-1 text-2xl font-semibold">Create your account</h1>
      <p className="mb-7 text-sm text-ink2">Start in demo mode. No API keys or card needed.</p>
      <AuthForm mode="signup" action={signUp} />
    </>
  );
}
