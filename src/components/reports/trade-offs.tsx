import { Lightbulb } from "lucide-react";
import type { StoredStrategyResult } from "@/lib/simulation/types";
import { formatNumber, formatPercent } from "@/lib/utils/format";
import { URGENCY_LABEL, URGENCY_LEVELS } from "@/types/domain";

function coverageText(result: StoredStrategyResult, level: (typeof URGENCY_LEVELS)[number]) {
  const bucket = result.summary.coverageByUrgency[level];
  return bucket.requested === 0 ? null : bucket.allocated / bucket.requested;
}

/**
 * Explains the trade-offs between the two strategies using the actual
 * numbers of this run. Observations are generated from the data; nothing
 * is assumed about which strategy is "better".
 */
export function TradeOffs({
  registration,
  urgency,
}: {
  registration: StoredStrategyResult;
  urgency: StoredStrategyResult;
}) {
  const observations: string[] = [];

  const allocatedDiff = urgency.summary.totalAllocated - registration.summary.totalAllocated;
  if (allocatedDiff === 0) {
    observations.push(
      `Both strategies allocated the same total (${formatNumber(registration.summary.totalAllocated)} units). Allocation is greedy and per-resource, so when stock is the binding constraint the strategy changes who receives supplies, not how much is distributed.`,
    );
  } else {
    observations.push(
      `${allocatedDiff > 0 ? "Urgency First" : "Registration Order"} allocated ${formatNumber(Math.abs(allocatedDiff))} more units in total.`,
    );
  }

  for (const level of URGENCY_LEVELS) {
    const a = coverageText(registration, level);
    const b = coverageText(urgency, level);
    if (a === null || b === null || Math.abs(a - b) < 1e-9) continue;
    observations.push(
      `${URGENCY_LABEL[level]} shelters received ${formatPercent(b, 1)} of their demand under Urgency First and ${formatPercent(a, 1)} under Registration Order.`,
    );
  }

  const fullDiff = urgency.summary.fullySatisfied - registration.summary.fullySatisfied;
  if (fullDiff !== 0) {
    observations.push(
      `${fullDiff > 0 ? "Urgency First" : "Registration Order"} fully satisfied ${Math.abs(fullDiff)} more shelter${Math.abs(fullDiff) === 1 ? "" : "s"}.`,
    );
  }

  const sameOrder = registration.processingOrder.join() === urgency.processingOrder.join();
  if (sameOrder) {
    observations.push(
      "Both strategies processed shelters in the same order (registration order already matches urgency order), so their results are identical.",
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="space-y-2">
        <h3 className="flex items-center gap-2 text-sm font-medium">
          <Lightbulb className="size-4 text-warning" aria-hidden /> Observations from this run
        </h3>
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
          {observations.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
      </div>
      <div className="grid gap-3 text-sm sm:grid-cols-2">
        <div className="rounded-lg border p-3">
          <p className="mb-1 font-medium">Registration Order (FIFO)</p>
          <ul className="list-disc space-y-1 pl-4 text-muted-foreground">
            <li>Simple and transparent: first come, first served.</li>
            <li>O(n) ordering with a queue.</li>
            <li>Urgent shelters that register late may receive nothing.</li>
          </ul>
        </div>
        <div className="rounded-lg border p-3">
          <p className="mb-1 font-medium">Urgency First (sorted)</p>
          <ul className="list-disc space-y-1 pl-4 text-muted-foreground">
            <li>Protects the most urgent shelters first.</li>
            <li>O(n log n) ordering with merge sort.</li>
            <li>Low-urgency shelters can be starved regardless of when they registered.</li>
          </ul>
        </div>
        <p className="text-xs text-muted-foreground sm:col-span-2">
          Neither strategy accounts for population size or splits scarce stock proportionally. Both are greedy
          policies, and each serves one shelter fully before moving to the next.
        </p>
      </div>
    </div>
  );
}
