"use client";

import Link from "next/link";
import { ArrowDownUp, Pencil } from "lucide-react";
import { AdjustStockDialog } from "@/components/inventory/adjust-stock-dialog";
import { DeleteResourceButton } from "@/components/inventory/delete-resource-button";
import { ResourceFormDialog } from "@/components/inventory/resource-form-dialog";
import { StockBadge } from "@/components/shared/badges";
import { createDataTableColumns, DataTable } from "@/components/shared/data-table";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatNumber, formatPercent } from "@/lib/utils/format";

export interface ResourceRow {
  id: string;
  code: string;
  name: string;
  unit: string;
  description: string | null;
  availableQuantity: number;
  totalRequested: number;
  requestCount: number;
  shortfall: number;
  insufficient: boolean;
}

const columns = createDataTableColumns<ResourceRow>();

const resourceColumns = columns.columns([
  columns.accessor("code", {
    header: "Resource ID",
    cell: (info) => (
      <Link href={`/inventory/${info.row.original.id}`} className="font-medium text-primary hover:underline">
        {info.getValue()}
      </Link>
    ),
  }),
  columns.accessor("name", {
    header: "Name",
    cell: (info) => (
      <div>
        <p>{info.getValue()}</p>
        <p className="text-xs text-muted-foreground">{info.row.original.unit}</p>
      </div>
    ),
  }),
  columns.accessor("availableQuantity", {
    header: "Available",
    cell: (info) => <span className="font-medium tabular-nums">{formatNumber(info.getValue())}</span>,
  }),
  columns.accessor("totalRequested", {
    header: "Requested",
    cell: (info) => <span className="tabular-nums">{formatNumber(info.getValue())}</span>,
  }),
  columns.accessor((row) => (row.totalRequested === 0 ? 1 : row.availableQuantity / row.totalRequested), {
    id: "coverage",
    header: "Stock coverage",
    enableGlobalFilter: false,
    cell: (info) => {
      const ratio = Math.min(info.getValue(), 1);
      return (
        <div className="flex min-w-32 items-center gap-2">
          <Progress value={ratio * 100} className="h-1.5" aria-label="Stock coverage of demand" />
          <span className="w-10 text-right text-xs tabular-nums text-muted-foreground">{formatPercent(ratio)}</span>
        </div>
      );
    },
  }),
  columns.accessor("shortfall", {
    header: "Status",
    enableGlobalFilter: false,
    cell: (info) => (
      <div className="space-y-0.5">
        <StockBadge insufficient={info.row.original.insufficient} />
        {info.row.original.insufficient ? (
          <p className="text-xs text-muted-foreground tabular-nums">short by {formatNumber(info.getValue())}</p>
        ) : null}
      </div>
    ),
  }),
  columns.display({
    id: "actions",
    header: () => <span className="sr-only">Actions</span>,
    cell: ({ row }) => {
      const resource = row.original;
      return (
        <div className="flex justify-end gap-0.5">
          <AdjustStockDialog
            resource={resource}
            trigger={
              <Button variant="ghost" size="sm">
                <ArrowDownUp /> Adjust
              </Button>
            }
          />
          <Tooltip>
            <TooltipTrigger asChild>
              <span>
                <ResourceFormDialog
                  resource={resource}
                  trigger={
                    <Button variant="ghost" size="icon-sm" aria-label={`Edit resource ${resource.code}`}>
                      <Pencil />
                    </Button>
                  }
                />
              </span>
            </TooltipTrigger>
            <TooltipContent>Edit details</TooltipContent>
          </Tooltip>
          <DeleteResourceButton resource={resource} requestCount={resource.requestCount} compact />
        </div>
      );
    },
  }),
]);

/** Without the actions column, for read-only viewers (admins). */
const readOnlyColumns = resourceColumns.filter((column) => column.id !== "actions");

export const ResourcesTable = ({ resources, readOnly = false }: { resources: ResourceRow[]; readOnly?: boolean }) => {
  return (
    <DataTable
      columns={readOnly ? readOnlyColumns : resourceColumns}
      data={resources}
      getRowId={(row) => row.id}
      searchPlaceholder="Search resources…"
      emptyMessage="No resources yet."
    />
  );
};
