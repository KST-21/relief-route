import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { Plus, Warehouse } from "lucide-react";
import { CreateDepotDialog } from "@/components/depots/create-depot-dialog";
import { ViewDepotButton } from "@/components/depots/view-depot-button";
import { PageHeader } from "@/components/layout/page-header";
import { DateTime } from "@/components/shared/date-time";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requirePageUser } from "@/lib/auth/access";
import { formatNumber } from "@/lib/utils/format";
import { listDepotsOverview } from "@/services/account.service";
import Loading from "../loading";

export const metadata: Metadata = { title: "Depots" };

const DepotsPage = () => {
  return (
    <Suspense fallback={<Loading />}>
      <DepotsContent />
    </Suspense>
  );
};

export default DepotsPage;

const DepotsContent = async () => {
  await connection(); // read live data at request time
  await requirePageUser(["ADMIN"]);
  const depots = await listDepotsOverview();

  const createButton = (
    <CreateDepotDialog
      trigger={
        <Button>
          <Plus /> Create depot account
        </Button>
      }
    />
  );

  return (
    <>
      <PageHeader title="Depots" actions={createButton} />
      {depots.length === 0 ? (
        <EmptyState
          icon={Warehouse}
          title="No depots yet"
          description="Create a depot account to start managing inventory and shelters."
          action={createButton}
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Depot</TableHead>
                <TableHead>Officer account</TableHead>
                <TableHead className="text-right">Shelters</TableHead>
                <TableHead className="text-right">Resources</TableHead>
                <TableHead className="text-right">Allocations</TableHead>
                <TableHead>Registrations</TableHead>
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {depots.map((depot) => (
                <TableRow key={depot.id}>
                  <TableCell>
                    <span className="font-medium">{depot.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      Created <DateTime value={depot.createdAt} />
                    </span>
                  </TableCell>
                  <TableCell>
                    {depot.officer ? (
                      <>
                        {depot.officer.name}
                        <span className="block text-xs text-muted-foreground">
                          {depot.officer.email}
                        </span>
                      </>
                    ) : (
                      <span className="text-muted-foreground">
                        No officer account
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatNumber(depot.shelterCount)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatNumber(depot.resourceCount)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatNumber(depot.allocationCount)}
                  </TableCell>
                  <TableCell>
                    {depot.pendingRegistrations > 0 ? (
                      <Badge variant="secondary">
                        {depot.pendingRegistrations} pending
                      </Badge>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <ViewDepotButton
                      depotId={depot.id}
                      depotName={depot.name}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
};
