import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { AlertTriangle, FlaskConical } from "lucide-react";
import { compareByRegistration, mergeSort, sortByUrgency } from "@/algorithms/sorting";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { UrgencyBadge } from "@/components/shared/badges";
import { ProcessingOrder } from "@/components/simulation/processing-order";
import { RunSimulationPanel } from "@/components/simulation/run-simulation-panel";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatNumber } from "@/lib/utils/format";
import { analyseRoutes } from "@/lib/simulation/route-analysis";
import { captureScenarioSnapshot } from "@/services/scenario.service";

export const metadata: Metadata = { title: "Allocation Simulator" };

export default async function SimulationPage() {
  await connection(); // read live data at request time
  const snapshot = await captureScenarioSnapshot();
  const { resources, shelters } = snapshot;

  // Live previews of each strategy's processing order (same algorithms the run uses).
  const registrationOrder = mergeSort(shelters, compareByRegistration).sorted;
  const urgencyOrder = sortByUrgency(shelters).sorted;

  const routes = analyseRoutes({
    depotNodeId: snapshot.depot?.nodeId ?? null,
    nodes: snapshot.nodes,
    roads: snapshot.roads,
    shelters,
  });

  const warnings: string[] = [];
  const sheltersWithoutRequests = shelters.filter((shelter) =>
    Object.values(shelter.requests).every((quantity) => quantity === 0),
  );
  if (sheltersWithoutRequests.length > 0) {
    warnings.push(
      `${sheltersWithoutRequests.map((s) => s.code).join(", ")} ${sheltersWithoutRequests.length === 1 ? "has" : "have"} no supply requests and will be listed as "No request".`,
    );
  }
  if (routes.unreachableCount > 0 && snapshot.depot) {
    warnings.push(
      `${routes.unreachableCount} shelter${routes.unreachableCount === 1 ? " is" : "s are"} currently unreachable from the depot. Allocation still runs; the route report will flag them.`,
    );
  }

  const disabledReason =
    resources.length === 0
      ? "Add at least one resource in Inventory first."
      : shelters.length === 0
        ? "Register at least one shelter first."
        : !snapshot.depot
          ? "Configure the supply depot in Settings first."
          : null;

  if (shelters.length === 0 && resources.length === 0) {
    return (
      <>
        <PageHeader title="Allocation Simulator" />
        <EmptyState
          icon={FlaskConical}
          title="Nothing to simulate yet"
          description="Add resources and register shelters, or restore the demo scenario from Settings."
          action={
            <Button asChild>
              <Link href="/settings">Open Settings</Link>
            </Button>
          }
        />
      </>
    );
  }

  const totalRequestedFor = (code: string) =>
    shelters.reduce((total, shelter) => total + (shelter.requests[code] ?? 0), 0);

  return (
    <>
      <PageHeader
        title="Allocation Simulator"
        description={
          <>
            Scenario: <strong className="text-foreground">{snapshot.scenarioName}</strong>. Each run captures an
            immutable snapshot of the data below, then allocates each resource independently:{" "}
            <code className="rounded bg-muted px-1 text-xs">allocated = min(requested, remaining stock)</code>.
          </>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>Run a simulation</CardTitle>
          <CardDescription>Choose a strategy, or compare both on identical inputs.</CardDescription>
        </CardHeader>
        <CardContent>
          <RunSimulationPanel disabledReason={disabledReason} />
        </CardContent>
      </Card>

      {warnings.length > 0 ? (
        <Alert>
          <AlertTriangle className="text-warning" />
          <AlertTitle>Check before running</AlertTitle>
          <AlertDescription>
            <ul className="list-disc pl-4">
              {warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Scenario input</CardTitle>
          <CardDescription>
            Depot inventory and shelter requests that the next run will use, in registration order.
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Reg. #</TableHead>
                <TableHead>Shelter</TableHead>
                <TableHead>Urgency</TableHead>
                {resources.map((resource) => (
                  <TableHead key={resource.code} className="text-right">
                    {resource.name}
                    <span className="block text-xs font-normal text-muted-foreground">{resource.unit}</span>
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {shelters.map((shelter) => (
                <TableRow key={shelter.id}>
                  <TableCell className="tabular-nums text-muted-foreground">#{shelter.registrationOrder}</TableCell>
                  <TableCell>
                    <span className="font-medium">{shelter.code}</span>{" "}
                    <span className="text-muted-foreground">{shelter.name}</span>
                  </TableCell>
                  <TableCell>
                    <UrgencyBadge urgency={shelter.urgency} />
                  </TableCell>
                  {resources.map((resource) => (
                    <TableCell key={resource.code} className="text-right tabular-nums">
                      {formatNumber(shelter.requests[resource.code] ?? 0)}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell colSpan={3}>Total requested</TableCell>
                {resources.map((resource) => (
                  <TableCell key={resource.code} className="text-right tabular-nums">
                    {formatNumber(totalRequestedFor(resource.code))}
                  </TableCell>
                ))}
              </TableRow>
              <TableRow>
                <TableCell colSpan={3}>Depot stock</TableCell>
                {resources.map((resource) => {
                  const short = totalRequestedFor(resource.code) > resource.available;
                  return (
                    <TableCell
                      key={resource.code}
                      className={`text-right tabular-nums ${short ? "text-destructive" : "text-success"}`}
                    >
                      {formatNumber(resource.available)}
                      <span className="sr-only">{short ? " (insufficient)" : " (sufficient)"}</span>
                    </TableCell>
                  );
                })}
              </TableRow>
            </TableFooter>
          </Table>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Strategy A · Registration Order</CardTitle>
            <CardDescription>
              Shelters are enqueued in registration order and dequeued one at a time (FIFO). Enqueue and dequeue
              are O(1) amortised, so ordering is O(n).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ProcessingOrder items={registrationOrder} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Strategy B · Urgency First</CardTitle>
            <CardDescription>
              Stable merge sort, Critical &gt; High &gt; Medium &gt; Low, ties broken by registration order.
              O(n log n) comparisons.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ProcessingOrder items={urgencyOrder} />
          </CardContent>
        </Card>
      </div>
    </>
  );
}
