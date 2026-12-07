import { StatusBadge, UrgencyBadge } from "@/components/shared/badges";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { RunReport } from "@/services/simulation.service";
import { formatNumber } from "@/lib/utils/format";

type ReportStrategy = RunReport["strategies"][number];

/** Per-shelter results of one strategy, in processing order. */
export const StrategyDetail = ({ strategy }: { strategy: ReportStrategy }) => {
  const resourceCodes = strategy.resources.map(
    (resource) => resource.resourceCode,
  );

  return (
    <div className="overflow-x-auto rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>#</TableHead>
            <TableHead>Shelter</TableHead>
            <TableHead>Urgency</TableHead>
            {strategy.resources.map((resource) => (
              <TableHead key={resource.resourceCode} className="text-right">
                {resource.resourceName}
                <span className="block text-xs font-normal text-muted-foreground">
                  allocated / requested
                </span>
              </TableHead>
            ))}
            <TableHead className="text-right">Unmet</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {strategy.shelters.map((shelter) => (
            <TableRow key={shelter.shelterId}>
              <TableCell className="tabular-nums">
                {shelter.processingPosition}
              </TableCell>
              <TableCell>
                <span className="font-medium">{shelter.shelterCode}</span>
                <span className="block text-xs text-muted-foreground">
                  {shelter.shelterName}
                </span>
              </TableCell>
              <TableCell>
                <UrgencyBadge urgency={shelter.urgency} />
              </TableCell>
              {resourceCodes.map((code) => {
                const line = shelter.lines.find(
                  (entry) => entry.resourceCode === code,
                );
                if (!line) {
                  return (
                    <TableCell
                      key={code}
                      className="text-right text-muted-foreground"
                    >
                      —
                    </TableCell>
                  );
                }
                return (
                  <TableCell key={code} className="text-right tabular-nums">
                    <span
                      className={
                        line.unmet > 0 ? "text-destructive" : undefined
                      }
                    >
                      {formatNumber(line.allocated)}
                    </span>
                    <span className="text-muted-foreground">
                      {" "}
                      / {formatNumber(line.requested)}
                    </span>
                  </TableCell>
                );
              })}
              <TableCell className="text-right tabular-nums">
                {formatNumber(shelter.totalUnmet)}
              </TableCell>
              <TableCell>
                <StatusBadge status={shelter.status} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
};
