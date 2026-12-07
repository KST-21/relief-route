"use client";

import { useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Clock, Milestone, Route as RouteIcon, Signpost } from "lucide-react";
import { NetworkGraph } from "@/components/routes/network-graph";
import { AddRoadForm } from "@/components/routes/add-road-form";
import { RoadsTable } from "@/components/routes/roads-table";
import { RouteResultsTable } from "@/components/simulation/route-results-table";
import { ReachabilityBadge, UrgencyBadge } from "@/components/shared/badges";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatMinutes } from "@/lib/utils/format";
import type { RoadNetwork } from "@/services/route.service";

/**
 * Interactive route planner. Shortest routes are computed on the server
 * (Dijkstra over the adjacency list) and passed in. Any road edit runs a
 * server action, which revalidates this page and recomputes them.
 */
export const RoutePlanner = ({
  network,
  initialShelterId,
}: {
  network: RoadNetwork;
  initialShelterId: string | null;
}) => {
  const { analysis } = network;
  const router = useRouter();
  const pathname = usePathname();
  const [selectedShelterId, setSelectedShelterId] = useState<string | null>(
    initialShelterId ?? analysis.routes[0]?.shelterId ?? null,
  );

  const selectedRoute =
    analysis.routes.find((route) => route.shelterId === selectedShelterId) ??
    null;
  const highlightedRoadIds = useMemo(
    () => new Set(selectedRoute?.roadIds ?? []),
    [selectedRoute],
  );
  const highlightedNodeIds = useMemo(
    () => new Set(selectedRoute?.pathNodeIds ?? []),
    [selectedRoute],
  );
  const distances = useMemo(
    () =>
      new Map(
        analysis.routes.map((route) => [route.nodeId, route.totalTravelTime]),
      ),
    [analysis.routes],
  );
  const selectedShelter =
    network.nodes.find((node) => node.shelter?.id === selectedShelterId)
      ?.shelter ?? null;

  const select = (shelterId: string) => {
    setSelectedShelterId(shelterId);
    router.replace(`${pathname}?shelter=${shelterId}`, { scroll: false });
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 xl:grid-cols-[1fr_20rem]">
        <Card className="gap-3">
          <CardHeader>
            <CardTitle>Road network</CardTitle>
            <CardDescription>
              Drag nodes to rearrange the schematic map. Click a shelter to
              highlight its shortest route. Dashed red roads are blocked.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <NetworkGraph
              nodes={network.nodes}
              roads={network.roads}
              distances={distances}
              highlightedRoadIds={highlightedRoadIds}
              highlightedNodeIds={highlightedNodeIds}
              selectedNodeId={selectedRoute?.nodeId ?? null}
              onSelectShelterNode={(nodeId) => {
                const route = analysis.routes.find(
                  (entry) => entry.nodeId === nodeId,
                );
                if (route) select(route.shelterId);
              }}
            />
          </CardContent>
        </Card>

        <Card className="gap-4">
          <CardHeader>
            <CardTitle>Selected route</CardTitle>
            <CardDescription>
              From {network.depot?.name ?? "the depot"}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Select
              value={selectedShelterId ?? undefined}
              onValueChange={select}
            >
              <SelectTrigger className="w-full" aria-label="Select shelter">
                <SelectValue placeholder="Select a shelter" />
              </SelectTrigger>
              <SelectContent>
                {analysis.routes.map((route) => (
                  <SelectItem key={route.shelterId} value={route.shelterId}>
                    {route.shelterCode} · {route.shelterName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {selectedRoute ? (
              <dl className="space-y-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted-foreground">Shelter</dt>
                  <dd className="flex items-center gap-1.5 font-medium">
                    {selectedRoute.shelterCode}
                    {selectedShelter ? (
                      <UrgencyBadge urgency={selectedShelter.urgency} />
                    ) : null}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted-foreground">Status</dt>
                  <dd>
                    <ReachabilityBadge reachable={selectedRoute.reachable} />
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="flex items-center gap-1.5 text-muted-foreground">
                    <Clock className="size-3.5" aria-hidden /> Total travel time
                  </dt>
                  <dd className="font-semibold tabular-nums">
                    {formatMinutes(selectedRoute.totalTravelTime)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="flex items-center gap-1.5 text-muted-foreground">
                    <Milestone className="size-3.5" aria-hidden /> Road
                    connections
                  </dt>
                  <dd className="tabular-nums">
                    {selectedRoute.reachable ? selectedRoute.hops : "—"}
                  </dd>
                </div>
                <div className="space-y-1.5">
                  <dt className="flex items-center gap-1.5 text-muted-foreground">
                    <Signpost className="size-3.5" aria-hidden /> Route sequence
                  </dt>
                  <dd>
                    {selectedRoute.reachable ? (
                      <ol className="space-y-1">
                        {selectedRoute.pathLabels.map((label, index) => (
                          <li
                            key={`${label}-${index}`}
                            className="flex items-center gap-2"
                          >
                            <span className="flex size-5 items-center justify-center rounded-full bg-primary text-[0.7rem] font-semibold text-primary-foreground">
                              {index + 1}
                            </span>
                            {label}
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <p className="text-destructive">
                        No open path from the depot. Restore or add a road.
                      </p>
                    )}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="text-sm text-muted-foreground">
                No shelters registered.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Shortest routes from the depot</CardTitle>
          <CardDescription>
            Each shelter&apos;s route is computed independently from one
            Dijkstra run. Select a row to highlight it.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RouteResultsTable
            routes={analysis.routes}
            selectedShelterId={selectedShelterId}
            onSelect={select}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Manage roads</CardTitle>
          <CardDescription>
            Roads are two-way, with non-negative travel times in minutes. Every
            change recalculates the shortest routes.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <AddRoadForm
            nodes={network.nodes.map((node) => ({
              id: node.id,
              label: node.label,
            }))}
          />
          <RoadsTable
            roads={network.roads}
            highlightedRoadIds={highlightedRoadIds}
          />
        </CardContent>
      </Card>
    </div>
  );
};
