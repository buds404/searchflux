import { Logo } from "@/components/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative grid min-h-dvh place-items-center px-4 py-16">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 [background-image:linear-gradient(to_right,rgba(237,238,240,.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(237,238,240,.035)_1px,transparent_1px)] [background-size:48px_48px] [mask-image:radial-gradient(80%_60%_at_50%_0%,#000_30%,transparent_80%)]"
      />
      <div className="w-full max-w-[380px]">
        <div className="mb-10 flex justify-center">
          <Logo />
        </div>
        {children}
      </div>
    </main>
  );
}
