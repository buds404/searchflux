const dateFmt = new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", year: "numeric", timeZone: "Asia/Manila" });
const timeFmt = new Intl.DateTimeFormat("en-PH", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Manila",
});

export const fmtDate = (d: Date) => dateFmt.format(d);
export const fmtTime = (d: Date) => timeFmt.format(d);

export function fmtUsd(micros: number) {
  const usd = micros / 1_000_000;
  return usd === 0 ? "$0.00" : usd < 0.01 ? "<$0.01" : `$${usd.toFixed(2)}`;
}

export function pctText(rate: number | null | undefined) {
  return rate == null ? "--" : `${Math.round(rate * 100)}%`;
}
