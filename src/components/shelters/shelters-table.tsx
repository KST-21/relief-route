"use client";

import Link from "next/link";
import { Eye, Pencil } from "lucide-react";
import { UrgencyBadge } from "@/components/shared/badges";
import { createDataTableColumns, DataTable } from "@/components/shared/data-table";
import { DeleteShelterButton } from "@/components/shelters/delete-shelter-button";
import { ShelterFormDialog } from "@/components/shelters/shelter-form-dialog";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatNumber } from "@/lib/utils/format";
import { DateTime } from "@/components/shared/date-time";
import { URGENCY_PRIORITY, type UrgencyLevel } from "@/types/domain";

export interface ShelterRow {
  id: string;
  code: string;
  name: string;
  population: number;
  urgency: UrgencyLevel;
  registrationOrder: number;
  registeredAt: Date;
  requests: { resourceCode: string; unit: string; quantity: number }[];
  totalRequested: number;
}

const columns = createDataTableColumns<ShelterRow>();

const shelterColumns = columns.columns([
  columns.accessor("registrationOrder", {
    header: "Reg. #",
    cell: (info) => <span className="text-muted-foreground tabular-nums">#{info.getValue()}</span>,
  }),
  columns.accessor("code", {
    header: "Shelter ID",
    cell: (info) => (
      <Link href={`/shelters/${info.row.original.id}`} className="font-medium text-primary hover:underline">
        {info.getValue()}
      </Link>
    ),
  }),
  columns.accessor("name", { header: "Name" }),
  columns.accessor("population", {
    header: "Population",
    cell: (info) => <span className="tabular-nums">{formatNumber(info.getValue())}</span>,
  }),
  columns.accessor((row) => URGENCY_PRIORITY[row.urgency], {
    id: "urgency",
    header: "Urgency",
    cell: (info) => <UrgencyBadge urgency={info.row.original.urgency} />,
  }),
  columns.accessor("totalRequested", {
    header: "Requests",
    enableGlobalFilter: false,
    cell: (info) => {
      const { requests } = info.row.original;
      if (requests.length === 0) return <span className="text-muted-foreground">None</span>;
      return (
        <div className="flex flex-wrap gap-1">
          {requests.map((request) => (
            <span key={request.resourceCode} className="rounded bg-muted px-1.5 py-0.5 text-xs tabular-nums">
              {request.resourceCode} {formatNumber(request.quantity)}
            </span>
          ))}
        </div>
      );
    },
  }),
  columns.accessor("registeredAt", {
    header: "Registered",
    enableGlobalFilter: false,
    sortFn: "datetime",
    cell: (info) => <span className="text-xs text-muted-foreground"><DateTime value={info.getValue()} /></span>,
  }),
  columns.display({
    id: "actions",
    header: () => <span className="sr-only">Actions</span>,
    cell: ({ row }) => {
      const shelter = row.original;
      return (
        <div className="flex justify-end gap-0.5">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon-sm" asChild>
                <Link href={`/shelters/${shelter.id}`} aria-label={`View shelter ${shelter.code}`}>
                  <Eye />
                </Link>
              </Button>
            </TooltipTrigger>
            <TooltipContent>View details and requests</TooltipContent>
          </Tooltip>
          <ShelterFormDialog
            shelter={shelter}
            trigger={
              <Button variant="ghost" size="icon-sm" aria-label={`Edit shelter ${shelter.code}`}>
                <Pencil />
              </Button>
            }
          />
          <DeleteShelterButton shelter={shelter} compact />
        </div>
      );
    },
  }),
]);

export const SheltersTable = ({ shelters }: { shelters: ShelterRow[] }) => {
  return (
    <DataTable
      columns={shelterColumns}
      data={shelters}
      getRowId={(row) => row.id}
      searchPlaceholder="Search shelters…"
      emptyMessage="No shelters registered yet."
    />
  );
};
