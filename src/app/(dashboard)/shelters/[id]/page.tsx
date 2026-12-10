import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { History, Pencil } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { ReachabilityBadge, UrgencyBadge } from "@/components/shared/badges";
import { EmptyState } from "@/components/shared/empty-state";
import { DeleteShelterButton } from "@/components/shelters/delete-shelter-button";
import { RequestsEditor } from "@/components/shelters/requests-editor";
import { ShelterFormDialog } from "@/components/shelters/shelter-form-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AppError } from "@/lib/errors";
import { formatMinutes, formatNumber } from "@/lib/utils/format";
import { DateTime } from "@/components/shared/date-time";
import { STRATEGY_LABEL, URGENCY_PRIORITY, RUN_MODE_LABEL } from "@/types/domain";
import { listResources } from "@/services/inventory.service";
import { getRoadNetwork } from "@/services/route.service";
import {
  getShelter,
  getShelterAllocationHistory,
  getShelterLatestUnmetDemand,
} from "@/services/shelter.service";
import { requirePageDepot } from "@/lib/auth/access";
import { Suspense } from "react";
import Loading from "../../loading";

export const metadata: Metadata = { title: "Shelter details" };

const loadShelter = async (depotId: string, id: string) => {
  try {
    return await getShelter(depotId, id);
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    throw error;
  }
};

const ShelterDetailPage = ({ params }: { params: Promise<{ id: string }> }) => {
  return (
    <Suspense fallback={<Loading />}>
      <ShelterDetailPageContent params={params} />
    </Suspense>
  );
};

export default ShelterDetailPage;

const ShelterDetailPageContent = async ({ params }: { params: Promise<{ id: string }> }) => {
  await connection(); // read live data at request time
  const { depot } = await requirePageDepot({ officerOnly: true });
  const { id } = await params;
  const shelter = await loadShelter(depot.id, id);
  const [resources, history, latest, network] = await Promise.all([
    listResources(depot.id),
    getShelterAllocationHistory(depot.id, id),
    getShelterLatestUnmetDemand(depot.id, id),
    getRoadNetwork(depot.id),
  ]);
  const route = network.analysis.routes.find((entry) => entry.shelterId === id);
  const currentRequests = Object.fromEntries(shelter.requests.map((request) => [request.resourceId, request.quantity]));

  return (
    <>
      <PageHeader
        title={`${shelter.code} · ${shelter.name}`}
        description={
          <>
            Registration #{shelter.registrationOrder} · registered <DateTime value={shelter.registeredAt} />
          </>
        }
        actions={
          <>
            <ShelterFormDialog
              shelter={shelter}
              trigger={
                <Button variant="outline">
                  <Pencil /> Edit
                </Button>
              }
            />
            <DeleteShelterButton shelter={shelter} redirectTo="/shelters" />
          </>
        }
      />

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <dt className="text-muted-foreground">Shelter ID</dt>
              <dd className="font-medium">{shelter.code}</dd>
              <dt className="text-muted-foreground">Population</dt>
              <dd className="tabular-nums">{formatNumber(shelter.population)}</dd>
              <dt className="text-muted-foreground">Urgency</dt>
              <dd>
                <UrgencyBadge urgency={shelter.urgency} />
              </dd>
              <dt className="text-muted-foreground">Priority value</dt>
              <dd className="tabular-nums">{URGENCY_PRIORITY[shelter.urgency]}</dd>
              <dt className="text-muted-foreground">Graph node</dt>
              <dd className="font-mono text-xs">{shelter.code}</dd>
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Current delivery route</CardTitle>
            <CardDescription>Dijkstra shortest path from the depot.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {route ? (
              <>
                <ReachabilityBadge reachable={route.reachable} />
                {route.reachable ? (
                  <>
                    <p className="font-medium">{route.pathLabels.join(" → ")}</p>
                    <p className="text-muted-foreground">
                      {formatMinutes(route.totalTravelTime)} · {route.hops} road{route.hops === 1 ? "" : "s"}
                    </p>
                  </>
                ) : (
                  <p className="text-muted-foreground">No open road path connects this shelter to the depot.</p>
                )}
              </>
            ) : null}
            <Button variant="link" className="h-auto p-0" asChild>
              <Link href={`/routes?shelter=${shelter.id}`}>Open in Route Planner</Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Latest unmet demand</CardTitle>
            <CardDescription>
              {latest
                ? `Run #${latest.run.runNumber} · ${RUN_MODE_LABEL[latest.run.mode]}`
                : "No simulation has included this shelter yet."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {latest ? (
              <ul className="space-y-2 text-sm">
                {latest.lines.map((line) => (
                  <li key={line.id} className="flex justify-between gap-2">
                    <span className="text-muted-foreground">
                      {line.resourceName} <span className="text-xs">({STRATEGY_LABEL[line.strategy]})</span>
                    </span>
                    <span className={line.unmet > 0 ? "font-medium text-destructive tabular-nums" : "tabular-nums"}>
                      {formatNumber(line.unmet)} {line.unit}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <Button variant="outline" size="sm" asChild>
                <Link href="/simulation">Run a simulation</Link>
              </Button>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Supply requests</CardTitle>
          <CardDescription>Quantities this shelter needs from the depot, per resource.</CardDescription>
        </CardHeader>
        <CardContent>
          <RequestsEditor shelterId={shelter.id} resources={resources} current={currentRequests} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Previous allocations</CardTitle>
          <CardDescription>Allocation lines recorded for this shelter in past simulation runs.</CardDescription>
        </CardHeader>
        <CardContent>
          {history.length === 0 ? (
            <EmptyState icon={History} title="No allocation history" description="Run a simulation to record allocations." />
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Run</TableHead>
                    <TableHead>Strategy</TableHead>
                    <TableHead>Resource</TableHead>
                    <TableHead className="text-right">Position</TableHead>
                    <TableHead className="text-right">Requested</TableHead>
                    <TableHead className="text-right">Allocated</TableHead>
                    <TableHead className="text-right">Unmet</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {history.map((line) => (
                    <TableRow key={line.id}>
                      <TableCell>
                        <Link href={`/history/${line.run.id}`} className="text-primary hover:underline">
                          #{line.run.runNumber}
                        </Link>
                        <span className="block text-xs text-muted-foreground"><DateTime value={line.run.executedAt} /></span>
                      </TableCell>
                      <TableCell>{STRATEGY_LABEL[line.strategy]}</TableCell>
                      <TableCell>{line.resourceName}</TableCell>
                      <TableCell className="text-right tabular-nums">{line.processingPosition}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatNumber(line.requested)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatNumber(line.allocated)}</TableCell>
                      <TableCell className={`text-right tabular-nums ${line.unmet > 0 ? "text-destructive" : ""}`}>
                        {formatNumber(line.unmet)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
};
