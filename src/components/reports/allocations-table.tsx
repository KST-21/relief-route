import Link from "next/link";
import { FileText } from "lucide-react";
import { DateTime } from "@/components/shared/date-time";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatNumber } from "@/lib/utils/format";
import { STRATEGY_LABEL, type AllocationStrategy } from "@/types/domain";

export interface AllocationRow {
  id: string;
  allocationNumber: number;
  strategy: AllocationStrategy | null;
  note: string | null;
  allocatedAt: Date;
  totalQuantity: number;
  shelterCount: number;
}

export const AllocationsTable = ({ allocations }: { allocations: AllocationRow[] }) => {
  return (
    <div className="overflow-x-auto rounded-lg border bg-card">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>Allocation</TableHead>
            <TableHead>Allocated</TableHead>
            <TableHead>Drafted with</TableHead>
            <TableHead className="text-right">Shelters</TableHead>
            <TableHead className="text-right">Units</TableHead>
            <TableHead>
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {allocations.map((allocation) => (
            <TableRow key={allocation.id}>
              <TableCell>
                <Link href={`/reports/${allocation.id}`} className="font-medium text-primary hover:underline">
                  #{allocation.allocationNumber}
                </Link>
                {allocation.note ? (
                  <span className="block max-w-64 truncate text-xs text-muted-foreground">{allocation.note}</span>
                ) : null}
              </TableCell>
              <TableCell className="text-xs text-muted-foreground">
                <DateTime value={allocation.allocatedAt} />
              </TableCell>
              <TableCell>
                <Badge variant="secondary">{allocation.strategy ? STRATEGY_LABEL[allocation.strategy] : "Manual"}</Badge>
              </TableCell>
              <TableCell className="text-right tabular-nums">{allocation.shelterCount}</TableCell>
              <TableCell className="text-right tabular-nums">{formatNumber(allocation.totalQuantity)}</TableCell>
              <TableCell>
                <div className="flex justify-end">
                  <Button variant="ghost" size="icon-sm" asChild>
                    <Link href={`/reports/${allocation.id}`} aria-label={`Open allocation #${allocation.allocationNumber}`}>
                      <FileText />
                    </Link>
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
};
