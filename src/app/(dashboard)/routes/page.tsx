import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { Route } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { RoutePlanner } from "@/components/routes/route-planner";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { getRoadNetwork } from "@/services/route.service";

export const metadata: Metadata = { title: "Route Planner" };

export default async function RoutesPage({ searchParams }: { searchParams: Promise<{ shelter?: string }> }) {
  await connection(); // read live data at request time
  const [{ shelter }, network] = await Promise.all([searchParams, getRoadNetwork()]);

  return (
    <>
      <PageHeader
        title="Route Planner"
        description="A schematic, fictional road network stored as an adjacency list. Shortest routes from the depot are computed with Dijkstra's algorithm and a binary min-heap, not with a map service."
      />
      {!network.depot ? (
        <EmptyState
          icon={Route}
          title="No supply depot"
          description="Create the depot in Settings (or restore the demo scenario) to plan routes."
          action={
            <Button asChild>
              <Link href="/settings">Open Settings</Link>
            </Button>
          }
        />
      ) : (
        <RoutePlanner network={network} initialShelterId={shelter ?? null} />
      )}
    </>
  );
}
