"use client";

import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { resetDemoDataAction } from "@/actions/scenario.actions";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

export const ResetDemoCard = ({ runCount }: { runCount: number }) => {
  const [clearHistory, setClearHistory] = useState(false);

  return (
    <div className="space-y-4">
      <Label className="flex items-start gap-2 font-normal">
        <Checkbox
          checked={clearHistory}
          onCheckedChange={(checked) => setClearHistory(checked === true)}
          className="mt-0.5"
        />
        <span>
          Also delete all simulation history ({runCount} run
          {runCount === 1 ? "" : "s"}) and allocation reports
          <span className="block text-xs text-muted-foreground">
            Off by default. History is kept unless you tick this.
          </span>
        </span>
      </Label>
      <ConfirmDialog
        trigger={
          <Button variant="destructive">
            <RotateCcw /> Reset demo data
          </Button>
        }
        title="Reset to the demo scenario?"
        description={
          <>
            <p>
              All of this depot&apos;s shelters, requests, resources, stock
              adjustments and roads will be replaced. Shelter chief accounts
              linked to a removed shelter lose access to it.
            </p>
            <p>
              {clearHistory ? (
                <strong className="text-destructive">
                  All {runCount} simulation runs and every allocation report
                  will also be permanently deleted.
                </strong>
              ) : (
                "Simulation history and allocation reports will be kept."
              )}
            </p>
          </>
        }
        confirmLabel="Reset data"
        action={() => resetDemoDataAction({ clearHistory })}
        successMessage={
          clearHistory
            ? "Demo data restored and history cleared"
            : "Demo data restored (history kept)"
        }
        onSuccess={() => setClearHistory(false)}
      />
    </div>
  );
};
