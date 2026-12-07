"use client";

import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { deleteShelterAction } from "@/actions/shelter.actions";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";

export const DeleteShelterButton = ({
  shelter,
  redirectTo,
  compact = false,
}: {
  shelter: { id: string; code: string; name: string };
  redirectTo?: string;
  compact?: boolean;
}) => {
  const router = useRouter();
  return (
    <ConfirmDialog
      trigger={
        compact ? (
          <Button variant="ghost" size="icon-sm" aria-label={`Delete shelter ${shelter.code}`}>
            <Trash2 className="text-destructive" />
          </Button>
        ) : (
          <Button variant="destructive">
            <Trash2 /> Delete
          </Button>
        )
      }
      title={`Delete shelter ${shelter.code}?`}
      description={
        <>
          <p>
            <strong className="text-foreground">{shelter.name}</strong> will be removed together with its supply
            requests, its road-network node and every road connected to it.
          </p>
          <p>Past simulation results are kept unchanged. This cannot be undone.</p>
        </>
      }
      confirmLabel="Delete shelter"
      action={() => deleteShelterAction(shelter.id)}
      successMessage={`Shelter ${shelter.code} deleted`}
      onSuccess={() => redirectTo && router.push(redirectTo)}
    />
  );
};
