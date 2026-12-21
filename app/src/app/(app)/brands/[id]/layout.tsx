import Link from "next/link";
import { getBrand } from "@/lib/data";
import { BrandTabs } from "@/components/brand-tabs";

export default async function BrandLayout({ children, params }: LayoutProps<"/brands/[id]">) {
  const { id } = await params;
  const { brand } = await getBrand(id);
  return (
    <>
      <div className="border-b border-line pt-8 print:hidden">
        <div className="no-print mb-3 text-[13px] text-ink3">
          <Link href="/brands" className="hover:text-ink2">
            Brands
          </Link>
          <span className="px-2">/</span>
          <span className="text-ink2">{brand.name}</span>
        </div>
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h1 className="text-[28px] font-semibold leading-tight">{brand.name}</h1>
          <span className="num text-[13px] text-ink3">{brand.domain}</span>
          {brand.demo && (
            <span className="rounded-sm border border-line2 px-1.5 py-0.5 text-[11px] text-ink2" title="Answers are generated samples, not real engine output.">
              Demo mode
            </span>
          )}
        </div>
        <div className="mt-4">
          <BrandTabs id={brand.id} />
        </div>
      </div>
      {brand.demo && (
        <p className="no-print mt-4 rounded-sm border border-line bg-bg2 px-3 py-2 text-[13px] text-ink3">
          Demo mode: every answer here is a generated sample built from your brand details. No AI engine was called. Switch to
          live in Settings once an engine key is added.
        </p>
      )}
      {children}
    </>
  );
}
