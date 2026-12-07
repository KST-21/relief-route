"use client";

import { useState } from "react";
import { Check, Loader2, Trash2 } from "lucide-react";
import { deleteRoadAction, updateRoadAction } from "@/actions/route.actions";
import { RoadStatusBadge } from "@/components/shared/badges";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useServerAction } from "@/hooks/use-server-action";
import type { NetworkRoad } from "@/services/route.service";

const RoadRow = ({ road, onPath }: { road: NetworkRoad; onPath: boolean }) => {
  const [travelTime, setTravelTime] = useState(String(road.travelTime));
  const [error, setError] = useState<string | null>(null);
  const timeAction = useServerAction();
  const blockAction = useServerAction();
  const dirty = travelTime !== String(road.travelTime);

  const saveTime = () => {
    const value = Number(travelTime);
    if (travelTime.trim() === "" || !Number.isInteger(value) || value < 0) {
      setError("Enter whole minutes ≥ 0");
      return;
    }
    setError(null);
    timeAction.run(() => updateRoadAction(road.id, { travelTime: value }), {
      success: `Travel time updated. Routes recalculated.`,
    });
  };

  return (
    <TableRow data-state={onPath ? "selected" : undefined}>
      <TableCell className="font-medium whitespace-nowrap">
        {road.fromLabel} ↔ {road.toLabel}
      </TableCell>
      <TableCell>
        <form
          className="flex items-center gap-1"
          onSubmit={(event) => {
            event.preventDefault();
            saveTime();
          }}
        >
          <Input
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            value={travelTime}
            onChange={(event) => setTravelTime(event.target.value)}
            className="h-8 w-20 text-right tabular-nums"
            aria-label={`Travel time in minutes for ${road.fromLabel} to ${road.toLabel}`}
            aria-invalid={!!error}
          />
          {dirty ? (
            <Button type="submit" size="icon-sm" variant="outline" disabled={timeAction.pending} aria-label="Save travel time">
              {timeAction.pending ? <Loader2 className="animate-spin" /> : <Check />}
            </Button>
          ) : null}
        </form>
        {error ? <p className="mt-1 text-xs text-destructive">{error}</p> : null}
      </TableCell>
      <TableCell>
        <div className="flex items-center gap-2">
          <Switch
            checked={road.blocked}
            disabled={blockAction.pending}
            onCheckedChange={(blocked) =>
              blockAction.run(() => updateRoadAction(road.id, { blocked }), {
                success: blocked ? "Road blocked. Routes recalculated." : "Road restored. Routes recalculated.",
              })
            }
            aria-label={`${road.blocked ? "Restore" : "Block"} road ${road.fromLabel} to ${road.toLabel}`}
          />
          <RoadStatusBadge blocked={road.blocked} />
        </div>
      </TableCell>
      <TableCell className="text-right">
        <ConfirmDialog
          trigger={
            <Button variant="ghost" size="icon-sm" aria-label={`Remove road ${road.fromLabel} to ${road.toLabel}`}>
              <Trash2 className="text-destructive" />
            </Button>
          }
          title="Remove this road?"
          description={
            <p>
              The connection between <strong className="text-foreground">{road.fromLabel}</strong> and{" "}
              <strong className="text-foreground">{road.toLabel}</strong> will be removed and shortest routes recalculated.
            </p>
          }
          confirmLabel="Remove road"
          action={() => deleteRoadAction(road.id)}
          successMessage="Road removed. Routes recalculated."
        />
      </TableCell>
    </TableRow>
  );
};

export const RoadsTable = ({ roads, highlightedRoadIds }: { roads: NetworkRoad[]; highlightedRoadIds: Set<string> }) => {
  if (roads.length === 0) {
    return <p className="text-sm text-muted-foreground">No roads yet. Add one above to connect the depot and shelters.</p>;
  }
  return (
    <div className="overflow-x-auto rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>Road</TableHead>
            <TableHead>Travel time (min)</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {roads.map((road) => (
            // Key includes values so the row's local input resets after server updates.
            <RoadRow key={`${road.id}-${road.travelTime}`} road={road} onPath={highlightedRoadIds.has(road.id)} />
          ))}
        </TableBody>
      </Table>
    </div>
  );
};
