"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { asTenant } from "@/lib/db";
import { assertId } from "@/lib/data";
import { inngestConfigured } from "@/lib/env";
import { normalizeDomain } from "@/lib/analysis/extract";
import { suggestPrompts } from "@/lib/prompts/server";
import { createRun, executeRunInline, ScanError } from "@/lib/scan";
import { inngest } from "@/inngest/client";
import { ENGINE_IDS, type EngineId } from "@/lib/engines/types";

export type FormState = { error?: string; fields?: Record<string, string> };

const MAX_COMPETITORS = 5;
const MAX_PROMPTS = 25;

const text = (max: number) => z.string().trim().max(max);

const brandSchema = z.object({
  name: text(80).min(1, "Add your brand name."),
  domain: z.string().transform((v, ctx) => {
    const d = normalizeDomain(v);
    if (!d) ctx.addIssue({ code: "custom", message: "Enter your website, like acme.com." });
    return d;
  }),
  category: text(80).min(2, "Say what you sell, like 'invoicing software'."),
  audience: text(120),
  description: text(400),
});

function readCompetitors(form: FormData) {
  const names = form.getAll("competitorName").map((v) => String(v).trim());
  const domains = form.getAll("competitorDomain").map((v) => String(v));
  const out: { name: string; domain: string }[] = [];
  for (let i = 0; i < names.length; i++) {
    if (!names[i]) continue;
    const domain = normalizeDomain(domains[i] ?? "");
    if (!domain) throw new ScanError(`Add a website for ${names[i].slice(0, 40)}.`);
    out.push({ name: names[i].slice(0, 80), domain });
  }
  if (out.length > MAX_COMPETITORS) throw new ScanError(`Track up to ${MAX_COMPETITORS} competitors.`);
  return out;
}

export async function createBrand(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const fields = Object.fromEntries(["name", "domain", "category", "audience", "description"].map((k) => [k, String(form.get(k) ?? "")]));
  const parsed = brandSchema.safeParse(fields);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message, fields };

  let competitors;
  try {
    competitors = readCompetitors(form);
  } catch (err) {
    return { error: (err as Error).message, fields };
  }
  if (competitors.some((c) => c.domain === parsed.data.domain)) {
    return { error: "A competitor can't share your website.", fields };
  }

  const { prompts } = await suggestPrompts({ ...parsed.data, competitors });
  const id = await asTenant(user.id, async (tx) => {
    const count = await tx.brand.count();
    if (count >= 10) throw new ScanError("You can track up to 10 brands.");
    const brand = await tx.brand.create({
      data: {
        ...parsed.data,
        ownerId: user.id,
        competitors: { create: competitors },
        prompts: { create: prompts.slice(0, MAX_PROMPTS).map((p, i) => ({ ...p, active: i < 10 })) },
      },
    });
    return brand.id;
  }).catch((err) => (err instanceof ScanError ? err : Promise.reject(err)));
  if (id instanceof ScanError) return { error: id.message, fields };

  redirect(`/brands/${id}/prompts?welcome=1`);
}

export async function savePrompts(brandId: string, _: FormState, form: FormData): Promise<FormState> {
  assertId(brandId);
  const user = await requireUser();
  const activeIds = new Set(form.getAll("active").map(String));
  const custom = String(form.get("custom") ?? "")
    .split("\n")
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter((s) => s.length >= 8)
    .map((s) => s.slice(0, 200));
  const intent = form.get("intent") === "start" ? "start" : "save";

  try {
    await asTenant(user.id, async (tx) => {
      const prompts = await tx.prompt.findMany({ where: { brandId }, select: { id: true } });
      if (prompts.length + custom.length > MAX_PROMPTS * 2) throw new ScanError("That's too many prompts for one brand.");
      const on = prompts.filter((p) => activeIds.has(p.id)).length + custom.length;
      if (on > MAX_PROMPTS) throw new ScanError(`Track up to ${MAX_PROMPTS} prompts at a time.`);
      await tx.prompt.updateMany({ where: { brandId }, data: { active: false } });
      await tx.prompt.updateMany({ where: { brandId, id: { in: [...activeIds].filter((id) => /^[0-9a-f-]{36}$/i.test(id)) } }, data: { active: true } });
      if (custom.length) {
        await tx.prompt.createMany({ data: custom.map((t) => ({ brandId, text: t, source: "custom" as const, intent: "custom" })) });
      }
    });
  } catch (err) {
    if (err instanceof ScanError) return { error: err.message };
    throw err;
  }
  revalidatePath(`/brands/${brandId}`, "layout");
  if (intent === "start") return startScanFor(user.id, brandId);
  return {};
}

async function startScanFor(userId: string, brandId: string): Promise<FormState> {
  let runId: string;
  try {
    runId = await createRun(userId, brandId, "manual");
  } catch (err) {
    if (err instanceof ScanError) return { error: err.message };
    throw err;
  }
  if (inngestConfigured()) {
    await inngest.send({ name: "scan/requested", data: { runId, userId } });
  } else {
    // No scheduler configured (local or demo): run after the response is sent.
    after(() => executeRunInline(userId, runId));
  }
  revalidatePath(`/brands/${brandId}`, "layout");
  redirect(`/brands/${brandId}`);
}

export async function startScan(brandId: string): Promise<FormState> {
  assertId(brandId);
  const user = await requireUser();
  return startScanFor(user.id, brandId);
}

const settingsSchema = z.object({
  runsPerPrompt: z.coerce.number().int().min(3).max(5),
  demo: z.boolean(),
  engines: z.array(z.enum(ENGINE_IDS as [EngineId, ...EngineId[]])).min(1, "Pick at least one engine."),
});

export async function updateSettings(brandId: string, _: FormState, form: FormData): Promise<FormState> {
  assertId(brandId);
  const user = await requireUser();
  const fields = Object.fromEntries(["name", "domain", "category", "audience", "description"].map((k) => [k, String(form.get(k) ?? "")]));
  const parsed = brandSchema.safeParse(fields);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const settings = settingsSchema.safeParse({
    runsPerPrompt: form.get("runsPerPrompt"),
    demo: form.get("mode") !== "live",
    engines: form.getAll("engines").map(String),
  });
  if (!settings.success) return { error: settings.error.issues[0]?.message };
  let competitors;
  try {
    competitors = readCompetitors(form);
  } catch (err) {
    return { error: (err as Error).message };
  }

  await asTenant(user.id, async (tx) => {
    await tx.brand.update({ where: { id: brandId }, data: { ...parsed.data, ...settings.data } });
    // Keep competitors that still exist (by domain) so their history stays linked.
    const existing = await tx.competitor.findMany({ where: { brandId } });
    const keep = new Set(competitors.map((c) => c.domain));
    await tx.competitor.deleteMany({ where: { brandId, domain: { notIn: [...keep] } } });
    for (const c of competitors) {
      const match = existing.find((e) => e.domain === c.domain);
      if (match) await tx.competitor.update({ where: { id: match.id }, data: { name: c.name } });
      else await tx.competitor.create({ data: { ...c, brandId } });
    }
  });
  revalidatePath(`/brands/${brandId}`, "layout");
  return { error: undefined, fields: { saved: "1" } };
}

export async function deleteBrand(brandId: string, _: FormState, form: FormData): Promise<FormState> {
  assertId(brandId);
  const user = await requireUser();
  const typed = String(form.get("confirm") ?? "").trim();
  const ok = await asTenant(user.id, async (tx) => {
    const brand = await tx.brand.findUnique({ where: { id: brandId }, select: { name: true } });
    if (!brand || brand.name !== typed) return false;
    await tx.brand.delete({ where: { id: brandId } });
    return true;
  });
  if (!ok) return { error: "Type the brand name exactly to confirm." };
  revalidatePath("/brands");
  redirect("/brands");
}

export async function setFixStatus(brandId: string, fixId: string, status: "open" | "approved" | "dismissed") {
  assertId(brandId);
  assertId(fixId);
  if (!["open", "approved", "dismissed"].includes(status)) return;
  const user = await requireUser();
  await asTenant(user.id, (tx) => tx.fix.updateMany({ where: { id: fixId, brandId }, data: { status } }));
  revalidatePath(`/brands/${brandId}`, "layout");
}

export async function saveFixDraft(brandId: string, fixId: string, _: FormState, form: FormData): Promise<FormState> {
  assertId(brandId);
  assertId(fixId);
  const user = await requireUser();
  const draft = String(form.get("draft") ?? "").slice(0, 20_000);
  await asTenant(user.id, (tx) => tx.fix.updateMany({ where: { id: fixId, brandId }, data: { draft } }));
  revalidatePath(`/brands/${brandId}/fixes`);
  return { fields: { saved: "1" } };
}
