import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { listBrands } from "@/lib/data";
import { buttonVariants } from "@/components/ui/button";
import { fmtDate } from "@/lib/format";

export const metadata: Metadata = { title: "Brands" };

export default async function BrandsPage() {
  const brands = await listBrands();
  if (!brands.length) redirect("/brands/new");

  return (
    <div className="pt-10">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight">Brands</h1>
          <p className="mt-1 text-sm text-ink2">Mention rate from each brand&apos;s latest scan.</p>
        </div>
        {brands.length < 10 && (
          <Link href="/brands/new" className={buttonVariants({ variant: "secondary" })}>
            Add a brand
          </Link>
        )}
      </div>
      <ul className="grid gap-px overflow-hidden rounded border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
        {brands.map((b) => (
          <li key={b.id} className="bg-bg2">
            <Link href={`/brands/${b.id}`} className="block p-5 transition-colors hover:bg-bg3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-medium">{b.name}</p>
                  <p className="num truncate text-[12px] text-ink3">{b.domain}</p>
                </div>
                {b.demo && <span className="rounded-sm border border-line2 px-1.5 py-0.5 text-[11px] text-ink3">Demo</span>}
              </div>
              <p className="num mt-6 text-[34px] leading-none text-lime">
                {b.rate == null ? <span className="text-ink3">--</span> : `${Math.round(b.rate * 100)}%`}
              </p>
              <p className="mt-2 text-[12px] text-ink3">
                {b.lastRun ? `Scanned ${fmtDate(b.lastRun)}` : "Not scanned yet"} · {b._count.prompts} prompts ·{" "}
                {b._count.competitors} competitors
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
