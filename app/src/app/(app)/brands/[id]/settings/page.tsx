import type { Metadata } from "next";
import { getBrand } from "@/lib/data";
import { engineStatuses } from "@/lib/engines";
import { deleteBrand, updateSettings } from "../../actions";
import { SettingsForm } from "./settings-form";
import { DeleteForm } from "./delete-form";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage({ params }: PageProps<"/brands/[id]/settings">) {
  const { id } = await params;
  const { brand } = await getBrand(id);
  return (
    <div className="pt-8">
      <SettingsForm
        brand={{
          name: brand.name,
          domain: brand.domain,
          category: brand.category,
          audience: brand.audience,
          description: brand.description,
          demo: brand.demo,
          engines: brand.engines,
          runsPerPrompt: brand.runsPerPrompt,
          competitors: brand.competitors.map((c) => ({ name: c.name, domain: c.domain })),
        }}
        engines={engineStatuses()}
        action={updateSettings.bind(null, brand.id)}
      />
      <section className="mt-16 border-t border-line pt-8" aria-labelledby="danger">
        <h3 id="danger" className="mb-4 text-[13px] font-medium uppercase tracking-[0.08em] text-red">
          Delete
        </h3>
        <DeleteForm name={brand.name} action={deleteBrand.bind(null, brand.id)} />
      </section>
    </div>
  );
}
