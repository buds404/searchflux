const STEPS = ["Brand and competitors", "Buyer prompts", "First scan"];

export function Steps({ current }: { current: 1 | 2 | 3 }) {
  return (
    <ol className="mb-8 flex flex-wrap gap-x-6 gap-y-2 text-[13px]" aria-label="Setup steps">
      {STEPS.map((s, i) => {
        const n = i + 1;
        const state = n < current ? "done" : n === current ? "now" : "later";
        return (
          <li key={s} className="flex items-center gap-2" aria-current={state === "now" ? "step" : undefined}>
            <span
              className={`num grid size-5 place-items-center rounded-sm border text-[11px] ${
                state === "now" ? "border-lime text-lime" : state === "done" ? "border-line2 text-ink2" : "border-line text-ink3"
              }`}
            >
              {n}
            </span>
            <span className={state === "later" ? "text-ink3" : "text-ink2"}>{s}</span>
          </li>
        );
      })}
    </ol>
  );
}
