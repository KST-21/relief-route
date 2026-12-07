import type { Metadata } from "next";
import { connection } from "next/server";
import { AlertTriangle, Boxes, FileUp, Plus } from "lucide-react";
import {
  ExportCsvButton,
  ImportCsvDialog,
} from "@/components/inventory/import-csv-dialog";
import { ResourceFormDialog } from "@/components/inventory/resource-form-dialog";
import { ResourcesTable } from "@/components/inventory/resources-table";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { formatNumber } from "@/lib/utils/format";
import { listResources } from "@/services/inventory.service";
import { Suspense } from "react";
import Loading from "../loading";

export const metadata: Metadata = { title: "Inventory" };

const InventoryPage = () => {
  return (
    <Suspense fallback={<Loading />}>
      <InventoryPageContent />
    </Suspense>
  );
};

export default InventoryPage;

const InventoryPageContent = async () => {
  await connection(); // read live data at request time
  const resources = await listResources();
  const insufficient = resources.filter((resource) => resource.insufficient);

  const addButton = (
    <ResourceFormDialog
      trigger={
        <Button>
          <Plus /> Add resource
        </Button>
      }
    />
  );

  return (
    <>
      <PageHeader
        title="Inventory"
        actions={
          <>
            <ImportCsvDialog
              resources={resources}
              trigger={
                <Button variant="outline">
                  <FileUp /> Import CSV
                </Button>
              }
            />
            {resources.length > 0 ? <ExportCsvButton /> : null}
            {addButton}
          </>
        }
      />
      {insufficient.length > 0 ? (
        <Alert>
          <AlertTriangle className="text-warning" />
          <AlertTitle>
            Demand exceeds stock for {insufficient.length} resource
            {insufficient.length === 1 ? "" : "s"}
          </AlertTitle>
          <AlertDescription>
            {insufficient
              .map(
                (resource) =>
                  `${resource.name}: short by ${formatNumber(resource.shortfall)} ${resource.unit}`,
              )
              .join(" · ")}
            .
          </AlertDescription>
        </Alert>
      ) : null}
      {resources.length === 0 ? (
        <EmptyState
          icon={Boxes}
          title="No resources"
          description="Add a supply category such as drinking water, food or medicine."
          action={addButton}
        />
      ) : (
        <ResourcesTable resources={resources} />
      )}
    </>
  );
};
