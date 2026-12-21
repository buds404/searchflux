"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

export function BrandTabs({ id }: { id: string }) {
  const path = usePathname();
  const base = `/brands/${id}`;
  const tabs = [
    { href: base, label: "Overview" },
    { href: `${base}/answers`, label: "Answers" },
    { href: `${base}/fixes`, label: "Fixes" },
    { href: `${base}/prompts`, label: "Prompts" },
    { href: `${base}/settings`, label: "Settings" },
  ];
  return (
    <nav aria-label="Brand sections" className="no-print -mb-px flex gap-1 overflow-x-auto">
      {tabs.map((t) => {
        const active = t.href === base ? path === base : path.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "whitespace-nowrap border-b-2 px-3 py-3 text-sm transition-colors",
              active ? "border-ink text-ink" : "border-transparent text-ink3 hover:text-ink2",
            )}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
