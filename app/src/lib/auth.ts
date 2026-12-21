import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { supabaseServer } from "./supabase/server";

export type User = { id: string; email: string };

/** The signed-in user, verified against Supabase Auth. Null when signed out. */
export const currentUser = cache(async (): Promise<User | null> => {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.getClaims();
  const sub = data?.claims?.sub;
  if (error || !sub) return null;
  return { id: sub, email: String(data.claims.email ?? "") };
});

export async function requireUser(): Promise<User> {
  const user = await currentUser();
  if (!user) redirect("/login");
  return user;
}
