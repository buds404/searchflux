import Link from "next/link";
import { Logo } from "@/components/logo";
import { requireUser } from "@/lib/auth";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <div className="min-h-dvh">
      <header className="no-print sticky top-0 z-20 border-b border-line bg-bg/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1240px] items-center gap-6 px-4 sm:px-6">
          <Link href="/brands" aria-label="SearchFlux, your brands">
            <Logo />
          </Link>
          <div className="ml-auto flex items-center gap-3 text-[13px] text-ink3">
            <span className="hidden max-w-[220px] truncate sm:inline">{user.email}</span>
            <form action="/auth/signout" method="post">
              <button className="rounded-sm px-2 py-1.5 text-ink2 hover:bg-bg3 hover:text-ink">Sign out</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1240px] px-4 pb-24 sm:px-6">{children}</main>
    </div>
  );
}
