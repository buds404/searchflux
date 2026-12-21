import { Fragment } from "react";

/** Answer text with brand names marked. Plain text only; nothing is rendered as HTML. */
export function AnswerText({ text, own, rivals }: { text: string; own: string; rivals: string[] }) {
  const clean = text.replace(/\*\*(.+?)\*\*/g, "$1");
  const names = [own, ...rivals].filter((n) => n.trim().length >= 2);
  if (!names.length) return <>{clean}</>;
  const esc = names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).sort((a, b) => b.length - a.length);
  const re = new RegExp(`(?<![\\p{L}\\p{N}])(${esc.join("|")})(?![\\p{L}\\p{N}])`, "giu");
  const parts = clean.split(re);
  const ownLower = own.toLowerCase();
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <mark
            key={i}
            className={part.toLowerCase() === ownLower ? "rounded-[2px] bg-lime/15 px-0.5 text-lime" : "rounded-[2px] bg-ink3/20 px-0.5 text-ink"}
          >
            {part}
          </mark>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}
