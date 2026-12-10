import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { PackageCheck } from "lucide-react";
import {
  AllocationPlanner,
  type PlanSource,
} from "@/components/allocation/allocation-planner";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { getAllocationWorkspace } from "@/services/allocation.service";
import { STRATEGIES } from "@/types/domain";
import { requirePageDepot } from "@/lib/auth/access";
import { Suspense } from "react";
import Loading from "../loading";

export const metadata: Metadata = { title: "Allocate" };

const parseSource = (value: string | undefined): PlanSource =>
  value === "MANUAL" ||
  STRATEGIES.includes(value as (typeof STRATEGIES)[number])
    ? (value as PlanSource)
    : "URGENCY_FIRST";

const AllocatePage = ({
  searchParams,
}: {
  searchParams: Promise<{ strategy?: string }>;
}) => {
  return (
    <Suspense fallback={<Loading />}>
      <AllocatePageContent searchParams={searchParams} />
    </Suspense>
  );
};

export default AllocatePage;

const AllocatePageContent = async ({
  searchParams,
}: {
  searchParams: Promise<{ strategy?: string }>;
}) => {
  await connection(); // read live data at request time
  const { depot } = await requirePageDepot({ officerOnly: true });
  const { strategy } = await searchParams;
  const workspace = await getAllocationWorkspace(depot.id);
  const hasDemand = workspace.shelters.some((shelter) =>
    workspace.resources.some(
      (resource) => (shelter.requests[resource.code] ?? 0) > 0,
    ),
  );

  return (
    <>
      <PageHeader title="Allocate supplies" />
      {workspace.resources.length === 0 || !hasDemand ? (
        <EmptyState
          icon={PackageCheck}
          title={
            workspace.resources.length === 0
              ? "No resources in stock"
              : "No outstanding requests"
          }
          description={
            workspace.resources.length === 0
              ? "Add resources in Inventory before allocating."
              : "Every shelter's requests are fully met. New requests can be added on each shelter's page."
          }
          action={
            <Button variant="outline" asChild>
              <Link
                href={
                  workspace.resources.length === 0 ? "/inventory" : "/shelters"
                }
              >
                {workspace.resources.length === 0
                  ? "Open inventory"
                  : "Open shelters"}
              </Link>
            </Button>
          }
        />
      ) : (
        <AllocationPlanner
          key={strategy ?? ""}
          workspace={workspace}
          initialSource={parseSource(strategy)}
        />
      )}
    </>
  );
};
