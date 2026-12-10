"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Loader2, RotateCcw, Truck } from "lucide-react";
import { commitAllocationAction } from "@/actions/allocation.actions";
import { runStrategy } from "@/algorithms/allocation";
import { ReachabilityBadge, UrgencyBadge } from "@/components/shared/badges";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useServerAction } from "@/hooks/use-server-action";
import { cn } from "@/lib/utils";
import { formatNumber } from "@/lib/utils/format";
import type { AllocationWorkspace } from "@/services/allocation.service";
import {
  STRATEGIES,
  STRATEGY_LABEL,
  type AllocationStrategy,
} from "@/types/domain";

export type PlanSource = AllocationStrategy | "MANUAL";

const PLAN_LABEL: Record<PlanSource, string> = {
  ...STRATEGY_LABEL,
  MANUAL: "Manual (start empty)",
};

type Quantities = Record<string, number>;
const key = (shelterId: string, resourceId: string) =>
  `${shelterId}:${resourceId}`;

interface Draft {
  quantities: Quantities;
  /** Shelter ids in the order they should be listed. */
  order: string[];
}

/** Runs the chosen strategy on live data to pre-fill the plan. */
const buildDraft = (
  workspace: AllocationWorkspace,
  source: PlanSource,
  skipUnreachable: boolean,
): Draft => {
  const registrationOrder = workspace.shelters.map((shelter) => shelter.id);
  if (source === "MANUAL") return { quantities: {}, order: registrationOrder };

  const eligible = workspace.shelters.filter(
    (shelter) => !skipUnreachable || shelter.reachable,
  );
  const result = runStrategy(source, {
    resources: workspace.resources,
    shelters: eligible,
  });
  const quantities: Quantities = {};
  for (const shelter of result.shelters) {
    for (const line of shelter.lines) {
      if (line.allocated > 0)
        quantities[key(shelter.shelterId, line.resourceId)] = line.allocated;
    }
  }
  const processed = result.shelters.map((shelter) => shelter.shelterId);
  const rest = registrationOrder.filter((id) => !processed.includes(id));
  return { quantities, order: [...processed, ...rest] };
};

export const AllocationPlanner = ({
  workspace,
  initialSource,
}: {
  workspace: AllocationWorkspace;
  initialSource: PlanSource;
}) => {
  const router = useRouter();
  const { pending, run } = useServerAction();
  const [source, setSource] = useState<PlanSource>(initialSource);
  const [skipUnreachable, setSkipUnreachable] = useState(true);
  const [draft, setDraft] = useState(() =>
    buildDraft(workspace, initialSource, true),
  );
  const [quantities, setQuantities] = useState<Quantities>(draft.quantities);
  const [note, setNote] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);

  const { resources } = workspace;
  const shelterById = useMemo(
    () => new Map(workspace.shelters.map((shelter) => [shelter.id, shelter])),
    [workspace],
  );
  const rows = draft.order
    .map((id) => shelterById.get(id)!)
    .filter((shelter) =>
      resources.some((resource) => (shelter.requests[resource.code] ?? 0) > 0),
    );

  const redraft = (nextSource: PlanSource, nextSkip: boolean) => {
    const next = buildDraft(workspace, nextSource, nextSkip);
    setDraft(next);
    setQuantities(next.quantities);
  };

  const setQuantity = (
    shelterId: string,
    resourceId: string,
    value: number,
    max: number,
  ) => {
    const clamped = Number.isFinite(value)
      ? Math.min(Math.max(Math.trunc(value), 0), max)
      : 0;
    setQuantities((current) => {
      const next = { ...current };
      if (clamped > 0) next[key(shelterId, resourceId)] = clamped;
      else delete next[key(shelterId, resourceId)];
      return next;
    });
  };

  const totals = resources.map((resource) => {
    const allocated = rows.reduce(
      (total, shelter) =>
        total + (quantities[key(shelter.id, resource.id)] ?? 0),
      0,
    );
    return { resource, allocated, remaining: resource.available - allocated };
  });
  const overStock = totals.filter((entry) => entry.remaining < 0);
  const items = rows.flatMap((shelter) =>
    resources
      .map((resource) => ({
        shelterId: shelter.id,
        resourceId: resource.id,
        quantity: quantities[key(shelter.id, resource.id)] ?? 0,
      }))
      .filter((item) => item.quantity > 0),
  );
  const totalUnits = items.reduce((total, item) => total + item.quantity, 0);
  const receivingShelters = new Set(items.map((item) => item.shelterId)).size;
  const unreachableReceiving = rows.filter(
    (shelter) =>
      !shelter.reachable && items.some((item) => item.shelterId === shelter.id),
  );

  const commit = () =>
    run(
      () =>
        commitAllocationAction({
          strategy: source === "MANUAL" ? null : source,
          note,
          items,
        }),
      {
        onSuccess: (data) => {
          setConfirmOpen(false);
          router.push(`/reports/${data.id}`);
        },
        success: "Allocation committed",
      },
    );

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Draft the plan</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-[minmax(0,18rem)_1fr] md:items-end">
          <Field>
            <Select
              value={source}
              onValueChange={(value) => {
                setSource(value as PlanSource);
                redraft(value as PlanSource, skipUnreachable);
              }}
            >
              <SelectTrigger id="plan-source" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[...STRATEGIES, "MANUAL" as const].map((option) => (
                  <SelectItem key={option} value={option}>
                    {PLAN_LABEL[option]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
            <div className="flex shrink-0 items-center gap-3">
              {source !== "MANUAL" && workspace.hasDepot ? (
                <Label className="font-normal">
                  <Checkbox
                    checked={skipUnreachable}
                    onCheckedChange={(checked) => {
                      setSkipUnreachable(checked === true);
                      redraft(source, checked === true);
                    }}
                  />
                  Skip unreachable shelters
                </Label>
              ) : null}
              <Button
                variant="outline"
                size="sm"
                onClick={() => redraft(source, skipUnreachable)}
              >
                <RotateCcw /> Reset
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {overStock.length > 0 ? (
        <Alert variant="destructive">
          <AlertTriangle />
          <AlertTitle>More than the depot holds</AlertTitle>
          <AlertDescription>
            {overStock
              .map(
                (entry) =>
                  `${entry.resource.name}: over by ${formatNumber(-entry.remaining)} ${entry.resource.unit}`,
              )
              .join(" · ")}
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="overflow-x-auto rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="min-w-48">Shelter</TableHead>
              {resources.map((resource) => (
                <TableHead key={resource.id} className="min-w-32 text-right">
                  {resource.name}
                  <span className="block text-xs font-normal text-muted-foreground">
                    {resource.unit}
                  </span>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((shelter) => (
              <TableRow key={shelter.id}>
                <TableCell>
                  <p className="font-medium">
                    {shelter.code}{" "}
                    <span className="font-normal text-muted-foreground">
                      · {shelter.name}
                    </span>
                  </p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    <UrgencyBadge urgency={shelter.urgency} />
                    {!shelter.reachable ? (
                      <ReachabilityBadge reachable={false} />
                    ) : null}
                  </div>
                </TableCell>
                {resources.map((resource) => {
                  const outstanding = shelter.requests[resource.code] ?? 0;
                  if (outstanding === 0) {
                    return (
                      <TableCell
                        key={resource.id}
                        className="text-right text-muted-foreground"
                      >
                        —
                      </TableCell>
                    );
                  }
                  const value = quantities[key(shelter.id, resource.id)] ?? 0;
                  return (
                    <TableCell key={resource.id} className="text-right">
                      <Input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={outstanding}
                        step={1}
                        value={value === 0 ? "" : value}
                        placeholder="0"
                        onChange={(event) =>
                          setQuantity(
                            shelter.id,
                            resource.id,
                            event.target.valueAsNumber,
                            outstanding,
                          )
                        }
                        className="ml-auto h-8 w-24 text-right tabular-nums"
                        aria-label={`${resource.name} for ${shelter.code} (needs ${outstanding})`}
                      />
                      <span className="mt-0.5 block text-xs text-muted-foreground tabular-nums">
                        of {formatNumber(outstanding)}
                      </span>
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow className="hover:bg-transparent">
              <TableCell className="font-medium">
                Allocated / in stock
              </TableCell>
              {totals.map(({ resource, allocated, remaining }) => (
                <TableCell
                  key={resource.id}
                  className="text-right tabular-nums"
                >
                  <span
                    className={cn(
                      "font-medium",
                      remaining < 0 && "text-destructive",
                    )}
                  >
                    {formatNumber(allocated)} /{" "}
                    {formatNumber(resource.available)}
                  </span>
                  <span
                    className={cn(
                      "block text-xs",
                      remaining < 0
                        ? "text-destructive"
                        : "text-muted-foreground",
                    )}
                  >
                    {formatNumber(remaining)} left
                  </span>
                </TableCell>
              ))}
            </TableRow>
          </TableFooter>
        </Table>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <Field className="md:max-w-md">
            <FieldLabel htmlFor="allocation-note">Note</FieldLabel>
            <Textarea
              id="allocation-note"
              rows={2}
              maxLength={300}
              placeholder="Optional, e.g. truck or convoy reference"
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </Field>
          <div className="flex flex-col items-start gap-2 md:items-end">
            <p className="text-sm text-muted-foreground tabular-nums">
              {formatNumber(totalUnits)} units to {receivingShelters} shelter
              {receivingShelters === 1 ? "" : "s"}
            </p>
            <Button
              disabled={items.length === 0 || overStock.length > 0 || pending}
              onClick={() => setConfirmOpen(true)}
            >
              <Truck /> Review and allocate
            </Button>
          </div>
        </CardContent>
      </Card>

      <AlertDialog
        open={confirmOpen}
        onOpenChange={(next) => !pending && setConfirmOpen(next)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Allocate {formatNumber(totalUnits)} units?
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3 text-sm text-muted-foreground">
                <p>
                  Stock leaves the depot and each shelter&apos;s outstanding
                  request goes down by what it receives. This is recorded as a
                  report and cannot be undone.
                </p>
                <ul className="space-y-0.5 tabular-nums">
                  {totals
                    .filter((entry) => entry.allocated > 0)
                    .map(({ resource, allocated, remaining }) => (
                      <li key={resource.id}>
                        {resource.name}: {formatNumber(allocated)}{" "}
                        {resource.unit} ({formatNumber(remaining)} left)
                      </li>
                    ))}
                </ul>
                {unreachableReceiving.length > 0 ? (
                  <p className="text-destructive">
                    {unreachableReceiving
                      .map((shelter) => shelter.code)
                      .join(", ")}{" "}
                    {unreachableReceiving.length === 1 ? "is" : "are"} currently
                    unreachable by road. Remove{" "}
                    {unreachableReceiving.length === 1 ? "its" : "their"}{" "}
                    quantities to continue.
                  </p>
                ) : null}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
            <Button
              disabled={pending || unreachableReceiving.length > 0}
              onClick={commit}
            >
              {pending ? <Loader2 className="animate-spin" /> : <Truck />}
              Confirm allocation
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
