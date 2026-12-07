"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FileText, GitCompareArrows } from "lucide-react";
import { DeleteRunButton } from "@/components/simulation/delete-run-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatMs, formatNumber, formatPercent } from "@/lib/utils/format";
import { DateTime } from "@/components/shared/date-time";
import { RUN_MODE_LABEL, STRATEGY_LABEL, type AllocationStrategy, type RunMode } from "@/types/domain";

export interface RunRow {
  id: string;
  runNumber: number;
  scenarioName: string;
  mode: RunMode;
  executedAt: Date;
  totalRequested: number;
  shelterCount: number;
  durationMs: number;
  strategies: { strategy: AllocationStrategy; totalAllocated: number; totalUnmet: number; fullySatisfied: number; utilization: number }[];
}

/** Run list with optional selection of two runs for comparison. */
export const RunsTable = ({ runs, selectable = false }: { runs: RunRow[]; selectable?: boolean }) => {
  const [selected, setSelected] = useState<string[]>([]);
  const router = useRouter();

  const toggle = (id: string, checked: boolean) =>
    setSelected((current) => (checked ? [...current, id].slice(-2) : current.filter((entry) => entry !== id)));

  return (
    <div className="space-y-3">
      {selectable ? (
        <div className="flex flex-col gap-2 rounded-lg border bg-muted/40 p-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            Select two runs to compare their results side by side ({selected.length}/2 selected).
          </p>
          <Button
            size="sm"
            disabled={selected.length !== 2}
            onClick={() => router.push(`/history/compare?a=${selected[0]}&b=${selected[1]}`)}
          >
            <GitCompareArrows /> Compare selected
          </Button>
        </div>
      ) : null}
      <div className="overflow-x-auto rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              {selectable ? <TableHead className="w-8"><span className="sr-only">Select</span></TableHead> : null}
              <TableHead>Run</TableHead>
              <TableHead>Mode</TableHead>
              <TableHead>Executed</TableHead>
              <TableHead className="text-right">Requested</TableHead>
              <TableHead>Allocated · fully satisfied · utilization</TableHead>
              <TableHead className="text-right">Time</TableHead>
              <TableHead>
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {runs.map((run) => (
              <TableRow key={run.id} data-state={selected.includes(run.id) ? "selected" : undefined}>
                {selectable ? (
                  <TableCell>
                    <Checkbox
                      checked={selected.includes(run.id)}
                      onCheckedChange={(checked) => toggle(run.id, checked === true)}
                      aria-label={`Select run #${run.runNumber} for comparison`}
                    />
                  </TableCell>
                ) : null}
                <TableCell>
                  <Link href={`/history/${run.id}`} className="font-medium text-primary hover:underline">
                    #{run.runNumber}
                  </Link>
                  <span className="block max-w-48 truncate text-xs text-muted-foreground">{run.scenarioName}</span>
                </TableCell>
                <TableCell>
                  <Badge variant="secondary">{RUN_MODE_LABEL[run.mode]}</Badge>
                </TableCell>
                <TableCell className="text-xs text-muted-foreground"><DateTime value={run.executedAt} /></TableCell>
                <TableCell className="text-right tabular-nums">{formatNumber(run.totalRequested)}</TableCell>
                <TableCell>
                  <ul className="space-y-0.5 text-xs">
                    {run.strategies.map((strategy) => (
                      <li key={strategy.strategy} className="tabular-nums">
                        <span className="text-muted-foreground">{STRATEGY_LABEL[strategy.strategy]}:</span>{" "}
                        {formatNumber(strategy.totalAllocated)} · {strategy.fullySatisfied}/{run.shelterCount} ·{" "}
                        {formatPercent(strategy.utilization)}
                      </li>
                    ))}
                  </ul>
                </TableCell>
                <TableCell className="text-right text-xs tabular-nums text-muted-foreground">{formatMs(run.durationMs)}</TableCell>
                <TableCell>
                  <div className="flex justify-end gap-0.5">
                    <Button variant="ghost" size="icon-sm" asChild>
                      <Link href={`/history/${run.id}`} aria-label={`Open run #${run.runNumber}`}>
                        <FileText />
                      </Link>
                    </Button>
                    <DeleteRunButton run={run} compact />
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
};
