import { ChevronRight } from "lucide-react";
import { UrgencyBadge } from "@/components/shared/badges";
import type { UrgencyLevel } from "@/types/domain";

/** Displays a strategy's processing order as a numbered sequence. */
export const ProcessingOrder = ({
  items,
}: {
  items: { code: string; urgency: UrgencyLevel; registrationOrder: number }[];
}) => {
  if (items.length === 0) return <p className="text-sm text-muted-foreground">No shelters.</p>;
  return (
    <ol className="flex flex-wrap items-center gap-1.5" aria-label="Processing order">
      {items.map((item, index) => (
        <li key={item.code} className="flex items-center gap-1.5">
          <span className="flex items-center gap-1.5 rounded-lg border bg-card px-2 py-1 text-sm">
            <span className="flex size-5 items-center justify-center rounded-full bg-primary text-[0.7rem] font-semibold text-primary-foreground">
              {index + 1}
            </span>
            <span className="font-medium">{item.code}</span>
            <UrgencyBadge urgency={item.urgency} />
            <span className="text-xs text-muted-foreground">reg #{item.registrationOrder}</span>
          </span>
          {index < items.length - 1 ? <ChevronRight className="size-4 text-muted-foreground" aria-hidden /> : null}
        </li>
      ))}
    </ol>
  );
};
