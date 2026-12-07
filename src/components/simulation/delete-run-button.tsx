"use client";

import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { deleteRunAction } from "@/actions/simulation.actions";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";

export const DeleteRunButton = ({ run, redirectTo, compact = false }: { run: { id: string; runNumber: number }; redirectTo?: string; compact?: boolean }) => {
  const router = useRouter();
  return (
    <ConfirmDialog
      trigger={
        compact ? (
          <Button variant="ghost" size="icon-sm" aria-label={`Delete run #${run.runNumber}`}>
            <Trash2 className="text-destructive" />
          </Button>
        ) : (
          <Button variant="outline">
            <Trash2 /> Delete run
          </Button>
        )
      }
      title={`Delete simulation run #${run.runNumber}?`}
      description={<p>The saved snapshot, allocation results and route results of this run will be permanently removed.</p>}
      confirmLabel="Delete run"
      action={() => deleteRunAction(run.id)}
      successMessage={`Run #${run.runNumber} deleted`}
      onSuccess={() => redirectTo && router.push(redirectTo)}
    />
  );
};
