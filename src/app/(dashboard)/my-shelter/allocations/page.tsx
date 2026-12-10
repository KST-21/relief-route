import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { History, PackageCheck, Truck } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { DateTime } from "@/components/shared/date-time";
import { EmptyState } from "@/components/shared/empty-state";
import { StatCard } from "@/components/shared/stat-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requirePageUser } from "@/lib/auth/access";
import { formatNumber } from "@/lib/utils/format";
import { listShelterAllocationItems } from "@/services/allocation.service";
import { getChiefShelter } from "@/services/shelter.service";
import Loading from "../../loading";

export const metadata: Metadata = { title: "Allocation History" };

const MyAllocationsPage = () => {
  return (
    <Suspense fallback={<Loading />}>
      <MyAllocationsContent />
    </Suspense>
  );
};

export default MyAllocationsPage;

const MyAllocationsContent = async () => {
  await connection(); // read live data at request time
  const user = await requirePageUser(["SHELTER_CHIEF"]);
  const shelter = user.shelterId ? await getChiefShelter(user.shelterId) : null;
  if (!shelter) {
    return (
      <>
        <PageHeader title="Allocation History" />
        <EmptyState
          icon={History}
          title="No verified shelter yet"
          description="Supplies your shelter receives will be listed here once the depot has verified it."
        />
      </>
    );
  }

  // Only this shelter's lines: the shelter id comes from the session.
  const items = await listShelterAllocationItems(shelter.depotId, shelter.id);
  const deliveries = new Set(items.map((item) => item.allocation.id)).size;
  const totals = new Map<string, { name: string; unit: string; quantity: number }>();
  for (const item of items) {
    const total = totals.get(item.resourceCode) ?? { name: item.resourceName, unit: item.unit, quantity: 0 };
    total.quantity += item.quantity;
    totals.set(item.resourceCode, total);
  }

  return (
    <>
      <PageHeader title="Allocation History" description={`Supplies ${shelter.code} has received from ${shelter.depot.name}.`} />
      {items.length === 0 ? (
        <EmptyState
          icon={Truck}
          title="Nothing received yet"
          description="When the depot allocates supplies to your shelter, each delivery appears here."
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <StatCard label="Allocations received" value={formatNumber(deliveries)} icon={Truck} />
            <StatCard
              label="Supplies received"
              value={[...totals.values()].map((total) => `${formatNumber(total.quantity)} ${total.unit}`).join(" · ")}
              hint={[...totals.values()].map((total) => total.name).join(" · ")}
              icon={PackageCheck}
            />
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Deliveries</CardTitle>
              <CardDescription>Newest first. “Requested” is what your shelter still needed at the time.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Allocation</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Supply</TableHead>
                      <TableHead className="text-right">Requested</TableHead>
                      <TableHead className="text-right">Received</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className="tabular-nums">#{item.allocation.allocationNumber}</TableCell>
                        <TableCell className="text-muted-foreground">
                          <DateTime value={item.allocation.allocatedAt} />
                        </TableCell>
                        <TableCell>
                          {item.resourceName} <span className="text-xs text-muted-foreground">({item.unit})</span>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{formatNumber(item.requestedBefore)}</TableCell>
                        <TableCell
                          className={`text-right font-medium tabular-nums ${item.quantity < item.requestedBefore ? "text-warning" : ""}`}
                        >
                          {formatNumber(item.quantity)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </>
  );
};
