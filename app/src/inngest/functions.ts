import "server-only";
import { inngest } from "./client";
import { system } from "@/lib/db";
import { createRun, executeUnit, failRun, finishRun, PACE_MS, runUnits, ScanError } from "@/lib/scan";

// Durable scan: each prompt on each engine is its own step, so a timeout or a
// rate limit retries that one step instead of the whole scan.
export const runScan = inngest.createFunction(
  {
    id: "run-scan",
    triggers: [{ event: "scan/requested" }],
    retries: 3,
    concurrency: [{ key: "event.data.userId", limit: 1 }],
    onFailure: async ({ event }) => {
      const { runId, userId } = event.data.event.data as { runId: string; userId: string };
      await failRun(userId, runId, "The scan failed after several retries.");
    },
  },
  async ({ event, step }) => {
    const { runId, userId } = event.data as { runId: string; userId: string };
    const { units, demo } = await step.run("start", () => runUnits(userId, runId));
    for (const [i, unit] of units.entries()) {
      await step.run(`ask-${unit.engine}-${unit.promptId}`, () => executeUnit(userId, runId, unit));
      if (!demo && i < units.length - 1) await step.sleep(`pace-${i}`, `${Math.ceil(PACE_MS[unit.engine] / 1000)}s`);
    }
    await step.run("finish", () => finishRun(userId, runId));
    return { runId, units: units.length };
  },
);

// Weekly re-run for every brand, Monday 06:00 Asia/Manila.
export const weeklyScans = inngest.createFunction(
  { id: "weekly-scans", triggers: [{ cron: "TZ=Asia/Manila 0 6 * * 1" }] },
  async ({ step }) => {
    const brands = await step.run("list-brands", () => system.brandsForScheduledScan());
    let started = 0;
    for (const b of brands) {
      const runId = await step.run(`create-${b.id}`, async () => {
        try {
          return await createRun(b.ownerId, b.id, "scheduled");
        } catch (err) {
          if (err instanceof ScanError) return null;
          throw err;
        }
      });
      if (runId) {
        await step.sendEvent(`send-${b.id}`, { name: "scan/requested", data: { runId, userId: b.ownerId } });
        started++;
      }
    }
    return { started };
  },
);

export const functions = [runScan, weeklyScans];
