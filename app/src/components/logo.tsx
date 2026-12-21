export function Mark({ className = "size-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={className}>
      <path d="M52.38 26.92 A21 21 0 1 1 37.08 11.62" fill="none" stroke="currentColor" strokeWidth="4.4" strokeLinecap="round" />
      <circle cx="46.85" cy="17.15" r="4.4" className="fill-lime" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5 text-[17px] font-medium tracking-[-0.02em]">
      <Mark />
      searchflux
    </span>
  );
}
