"use client";

import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { deleteResourceAction } from "@/actions/inventory.actions";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";

export const DeleteResourceButton = ({
  resource,
  requestCount,
  redirectTo,
  compact = false,
}: {
  resource: { id: string; code: string; name: string };
  requestCount: number;
  redirectTo?: string;
  compact?: boolean;
}) => {
  const router = useRouter();
  return (
    <ConfirmDialog
      trigger={
        compact ? (
          <Button variant="ghost" size="icon-sm" aria-label={`Delete resource ${resource.code}`}>
            <Trash2 className="text-destructive" />
          </Button>
        ) : (
          <Button variant="outline">
            <Trash2 /> Delete
          </Button>
        )
      }
      title={`Delete ${resource.name}?`}
      description={
        <>
          <p>
            The resource and its stock-adjustment log will be removed.
            {requestCount > 0 ? (
              <>
                {" "}
                <strong className="text-foreground">
                  {requestCount} shelter request{requestCount === 1 ? "" : "s"}
                </strong>{" "}
                for this resource will also be deleted.
              </>
            ) : null}
          </p>
          <p>Past simulation results are kept unchanged. This cannot be undone.</p>
        </>
      }
      confirmLabel="Delete resource"
      action={() => deleteResourceAction(resource.id)}
      successMessage={`Resource ${resource.code} deleted`}
      onSuccess={() => redirectTo && router.push(redirectTo)}
    />
  );
};
