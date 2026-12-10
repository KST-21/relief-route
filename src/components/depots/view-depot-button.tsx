"use client";

import { useRouter } from "next/navigation";
import { ArrowRight, Loader2 } from "lucide-react";
import { selectDepotAction } from "@/actions/auth.actions";
import { Button } from "@/components/ui/button";
import { useServerAction } from "@/hooks/use-server-action";

/** Switches the admin's view to this depot and opens its dashboard. */
export const ViewDepotButton = ({ depotId, depotName }: { depotId: string; depotName: string }) => {
  const router = useRouter();
  const { pending, run } = useServerAction();
  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={pending}
      aria-label={`View ${depotName}`}
      onClick={() =>
        run(() => selectDepotAction(depotId), {
          onSuccess: () => {
            router.push("/dashboard");
            router.refresh();
          },
        })
      }
    >
      {pending ? <Loader2 className="animate-spin" /> : null} View <ArrowRight />
    </Button>
  );
};
