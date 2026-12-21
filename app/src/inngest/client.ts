import { Inngest } from "inngest";

export const inngest = new Inngest({ id: "searchflux" });

export type ScanEvent = { name: "scan/requested"; data: { runId: string; userId: string } };
