import { StatusBadge, UrgencyBadge } from "@/components/shared/badges";
import { ProcessingOrder } from "@/components/simulation/processing-order";
import { ShelterOutcomeChart } from "@/components/reports/report-charts";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { RunReport } from "@/services/simulation.service";
import { formatNumber, formatPercent } from "@/lib/utils/format";

type ReportStrategy = RunReport["strategies"][number];

/** Full breakdown of one strategy: order, per-shelter, per-resource. */
export function StrategyDetail({ strategy }: { strategy: ReportStrategy }) {
  const resourceCodes = strategy.resources.map((resource) => resource.resourceCode);

  return (
    <div className="space-y-6">
      <section className="space-y-2">
        <h3 className="text-sm font-medium">Processing order</h3>
        <ProcessingOrder
          items={strategy.shelters.map((shelter) => ({
            code: shelter.shelterCode,
            urgency: shelter.urgency,
            registrationOrder: shelter.registrationOrder,
          }))}
        />
      </section>

      <section className="space-y-2">
        <h3 className="text-sm font-medium">Shelter-by-shelter results</h3>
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
                    <span className="block text-xs font-normal text-muted-foreground">allocated / requested</span>
                  </TableHead>
                ))}
                <TableHead className="text-right">Unmet</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {strategy.shelters.map((shelter) => (
                <TableRow key={shelter.shelterId}>
                  <TableCell className="tabular-nums">{shelter.processingPosition}</TableCell>
                  <TableCell>
                    <span className="font-medium">{shelter.shelterCode}</span>
                    <span className="block text-xs text-muted-foreground">{shelter.shelterName}</span>
                  </TableCell>
                  <TableCell>
                    <UrgencyBadge urgency={shelter.urgency} />
                  </TableCell>
                  {resourceCodes.map((code) => {
                    const line = shelter.lines.find((entry) => entry.resourceCode === code);
                    if (!line) {
                      return (
                        <TableCell key={code} className="text-right text-muted-foreground">
                          —
                        </TableCell>
                      );
                    }
                    return (
                      <TableCell key={code} className="text-right tabular-nums">
                        <span className={line.unmet > 0 ? "text-destructive" : undefined}>{formatNumber(line.allocated)}</span>
                        <span className="text-muted-foreground"> / {formatNumber(line.requested)}</span>
                      </TableCell>
                    );
                  })}
                  <TableCell className="text-right tabular-nums">{formatNumber(shelter.totalUnmet)}</TableCell>
                  <TableCell>
                    <StatusBadge status={shelter.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-2">
          <h3 className="text-sm font-medium">Resource-by-resource results</h3>
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Resource</TableHead>
                  <TableHead className="text-right">Initial</TableHead>
                  <TableHead className="text-right">Requested</TableHead>
                  <TableHead className="text-right">Allocated</TableHead>
                  <TableHead className="text-right">Remaining</TableHead>
                  <TableHead className="text-right">Utilization</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {strategy.resources.map((resource) => (
                  <TableRow key={resource.resourceCode}>
                    <TableCell>
                      {resource.resourceName}
                      <span className="block text-xs text-muted-foreground">{resource.unit}</span>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatNumber(resource.initialStock)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatNumber(resource.totalRequested)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatNumber(resource.totalAllocated)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatNumber(resource.remainingStock)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatPercent(resource.utilization, 1)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>
        <section className="space-y-2">
          <h3 className="text-sm font-medium">Allocated vs unmet by shelter</h3>
          <ShelterOutcomeChart result={strategy} />
        </section>
      </div>
    </div>
  );
}
