import Link from "next/link";

/**
 * The reason column of a stock change. Changes made by an allocation link to
 * its report and show the note written when it was confirmed.
 */
export const AdjustmentReason = ({
  reason,
  allocation,
  linkAllocation = true,
}: {
  reason: string | null;
  allocation: { id: string; allocationNumber: number; note: string | null } | null;
  /** Admins and officers can open reports; pass false where they cannot. */
  linkAllocation?: boolean;
}) => {
  if (!allocation) return <span className="text-muted-foreground">{reason ?? "—"}</span>;
  const label = `Allocation #${allocation.allocationNumber}`;
  return (
    <>
      {linkAllocation ? (
        <Link href={`/reports/${allocation.id}`} className="text-primary hover:underline">
          {label}
        </Link>
      ) : (
        <span className="text-muted-foreground">{label}</span>
      )}
      {allocation.note ? (
        <span className="block max-w-80 truncate text-xs text-muted-foreground" title={allocation.note}>
          {allocation.note}
        </span>
      ) : null}
    </>
  );
};
