import type { Metadata } from "next";
import { connection } from "next/server";
import { Plus, Tent } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { ShelterFormDialog } from "@/components/shelters/shelter-form-dialog";
import { SheltersTable, type ShelterRow } from "@/components/shelters/shelters-table";
import { Button } from "@/components/ui/button";
import { listShelters } from "@/services/shelter.service";
import { requirePageDepot } from "@/lib/auth/access";
import { Suspense } from "react";
import Loading from "../loading";

export const metadata: Metadata = { title: "Shelters" };

const SheltersPage = () => {
  return (
    <Suspense fallback={<Loading />}>
      <SheltersPageContent />
    </Suspense>
  );
};

export default SheltersPage;

const SheltersPageContent = async () => {
  await connection(); // read live data at request time
  const { depot } = await requirePageDepot({ officerOnly: true });
  const shelters = await listShelters(depot.id);
  const rows: ShelterRow[] = shelters.map((shelter) => ({
    id: shelter.id,
    code: shelter.code,
    name: shelter.name,
    population: shelter.population,
    urgency: shelter.urgency,
    registrationOrder: shelter.registrationOrder,
    registeredAt: shelter.registeredAt,
    requests: shelter.requests.map((request) => ({
      resourceCode: request.resource.code,
      unit: request.resource.unit,
      quantity: request.quantity,
    })),
    totalRequested: shelter.requests.reduce((total, request) => total + request.quantity, 0),
  }));

  const createButton = (
    <ShelterFormDialog
      trigger={
        <Button>
          <Plus /> Register shelter
        </Button>
      }
    />
  );

  return (
    <>
      <PageHeader title="Shelters" actions={createButton} />
      {rows.length === 0 ? (
        <EmptyState
          icon={Tent}
          title="No shelters registered"
          description="Register a shelter to start configuring supply requests, or restore the demo scenario from Settings."
          action={createButton}
        />
      ) : (
        <SheltersTable shelters={rows} />
      )}
    </>
  );
};
