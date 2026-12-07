"use client";

import { formatDateTime } from "@/lib/utils/format";
import { useTimeZone } from "@/lib/time-zone";

/** A date and time in the viewer's chosen time zone (Settings → Time zone). */
export const DateTime = ({ value, className }: { value: Date | string; className?: string }) => {
  const timeZone = useTimeZone();
  const date = new Date(value);
  return (
    <time dateTime={date.toISOString()} className={className}>
      {formatDateTime(date, timeZone)}
    </time>
  );
};
