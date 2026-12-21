import type { Metadata } from "next";
import { getBrand } from "@/lib/data";
import { Steps } from "@/components/steps";
import { savePrompts } from "../../actions";
import { PromptForm } from "./prompt-form";

export const metadata: Metadata = { title: "Prompts" };

export default async function PromptsPage({ params, searchParams }: PageProps<"/brands/[id]/prompts">) {
  const { id } = await params;
  const welcome = (await searchParams).welcome === "1";
  const { brand } = await getBrand(id);
  const action = savePrompts.bind(null, brand.id);

  return (
    <div className="pt-8">
      {welcome && <Steps current={2} />}
      <h2 className="text-lg font-medium">Buyer prompts</h2>
      <p className="mb-6 mt-1 max-w-[64ch] text-[13px] text-ink3">
        These are the questions we put to each engine, {brand.runsPerPrompt} times each per scan. We suggested a starting list from
        your brand details. Keep the ones a real buyer would ask, and add your own.
      </p>
      <PromptForm
        prompts={brand.prompts.map((p) => ({ id: p.id, text: p.text, intent: p.intent, source: p.source, active: p.active }))}
        action={action}
        firstRun={welcome}
        max={25}
      />
    </div>
  );
}
