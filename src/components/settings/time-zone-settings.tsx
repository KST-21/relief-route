"use client";

import { useMemo, useSyncExternalStore } from "react";
import { DateTime } from "@/components/shared/date-time";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AUTO_TIME_ZONE,
  getBrowserTimeZone,
  setTimeZonePreference,
  useTimeZonePreference,
} from "@/lib/time-zone";

const subscribe = () => () => {};

let pageLoadedAt: Date | null = null;
const getPageLoadedAt = () => (pageLoadedAt ??= new Date());

export const TimeZoneSettings = () => {
  const preference = useTimeZonePreference();
  const browserZone = useSyncExternalStore(subscribe, getBrowserTimeZone, () => null);
  const zones = useMemo(() => {
    try {
      return Intl.supportedValuesOf("timeZone");
    } catch {
      return ["UTC"];
    }
  }, []);
  // Client-only (no current time during prerender); previews the format.
  const now = useSyncExternalStore(subscribe, getPageLoadedAt, () => null);

  return (
    <Field className="max-w-md">
      <FieldLabel htmlFor="time-zone">Time zone</FieldLabel>
      <Select value={preference ?? undefined} onValueChange={setTimeZonePreference} disabled={preference === null}>
        <SelectTrigger id="time-zone" className="w-full">
          <SelectValue placeholder="Loading…" />
        </SelectTrigger>
        <SelectContent className="max-h-80">
          <SelectItem value={AUTO_TIME_ZONE}>Automatic{browserZone ? ` (${browserZone})` : ""}</SelectItem>
          <SelectSeparator />
          {zones.map((zone) => (
            <SelectItem key={zone} value={zone}>
              {zone.replaceAll("_", " ")}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <FieldDescription>
        Saved in this browser.{now ? <> Now: <DateTime value={now} /></> : null}
      </FieldDescription>
    </Field>
  );
};
