import { ReachabilityBadge } from "@/components/shared/badges";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatMinutes } from "@/lib/utils/format";

export interface RouteRow {
  shelterId: string;
  shelterCode: string;
  shelterName: string;
  reachable: boolean;
  totalTravelTime: number | null;
  hops: number;
  pathLabels: string[];
}

export const RouteResultsTable = ({
  routes,
  selectedShelterId,
  onSelect,
}: {
  routes: RouteRow[];
  selectedShelterId?: string | null;
  onSelect?: (shelterId: string) => void;
}) => {
  const reachable = routes.filter((route) => route.reachable);
  const total = reachable.reduce((sum, route) => sum + (route.totalTravelTime ?? 0), 0);

  return (
    <div className="overflow-x-auto rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>Shelter</TableHead>
            <TableHead>Shortest route</TableHead>
            <TableHead className="text-right">Travel time</TableHead>
            <TableHead className="text-right">Roads</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {routes.map((route) => {
            const selected = route.shelterId === selectedShelterId;
            return (
              <TableRow
                key={route.shelterId}
                data-state={selected ? "selected" : undefined}
                className={onSelect ? "cursor-pointer" : undefined}
                onClick={onSelect ? () => onSelect(route.shelterId) : undefined}
              >
                <TableCell>
                  {onSelect ? (
                    <button
                      type="button"
                      className="text-left font-medium hover:underline focus-visible:underline focus-visible:outline-none"
                      aria-pressed={selected}
                      onClick={(event) => {
                        event.stopPropagation();
                        onSelect(route.shelterId);
                      }}
                    >
                      {route.shelterCode}
                    </button>
                  ) : (
                    <span className="font-medium">{route.shelterCode}</span>
                  )}
                  <span className="block text-xs text-muted-foreground">{route.shelterName}</span>
                </TableCell>
                <TableCell className="text-sm">
                  {route.reachable ? route.pathLabels.join(" → ") : <span className="text-muted-foreground">No path</span>}
                </TableCell>
                <TableCell className="text-right tabular-nums">{formatMinutes(route.totalTravelTime)}</TableCell>
                <TableCell className="text-right tabular-nums">{route.reachable ? route.hops : "—"}</TableCell>
                <TableCell>
                  <ReachabilityBadge reachable={route.reachable} />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell colSpan={2}>
              Total travel time ({reachable.length} of {routes.length} reachable)
            </TableCell>
            <TableCell className="text-right tabular-nums">{formatMinutes(total)}</TableCell>
            <TableCell colSpan={2} />
          </TableRow>
        </TableFooter>
      </Table>
    </div>
  );
};
