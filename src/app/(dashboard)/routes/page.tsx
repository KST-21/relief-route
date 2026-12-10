import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { Route } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { RoutePlanner } from "@/components/routes/route-planner";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { getRoadNetwork } from "@/services/route.service";
import { requirePageDepot } from "@/lib/auth/access";
import { Suspense } from "react";
import Loading from "../loading";

export const metadata: Metadata = { title: "Route Planner" };

const RoutesPage = ({
  searchParams,
}: {
  searchParams: Promise<{ shelter?: string }>;
}) => {
  return (
    <Suspense fallback={<Loading />}>
      <RoutesPageContent searchParams={searchParams} />
    </Suspense>
  );
};

export default RoutesPage;

const RoutesPageContent = async ({
  searchParams,
}: {
  searchParams: Promise<{ shelter?: string }>;
}) => {
  await connection(); // read live data at request time
  const { depot } = await requirePageDepot({ officerOnly: true });
  const [{ shelter }, network] = await Promise.all([
    searchParams,
    getRoadNetwork(depot.id),
  ]);

  return (
    <>
      <PageHeader title="Route Planner" />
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
};
