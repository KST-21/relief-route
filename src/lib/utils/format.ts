const numberFormat = new Intl.NumberFormat("en-US");
const dateTimeFormats = new Map<string, Intl.DateTimeFormat>();

const dateTimeFormat = (timeZone: string) => {
  let format = dateTimeFormats.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone,
      timeZoneName: "short",
    });
    dateTimeFormats.set(timeZone, format);
  }
  return format;
};

export const formatNumber = (value: number) => numberFormat.format(value);

export const formatPercent = (ratio: number, digits = 0) => `${(ratio * 100).toFixed(digits)}%`;

/**
 * Formats a date in the given IANA time zone, e.g. "7 Dec 2026, 14:05 GMT+6:30".
 * In UI, render dates with `<DateTime>`, which applies the viewer's preferred zone.
 */
export const formatDateTime = (value: Date | string, timeZone = "UTC") =>
  dateTimeFormat(timeZone).format(new Date(value));

export const formatMinutes = (minutes: number | null) => (minutes === null ? "—" : `${minutes} min`);

export const formatMs = (ms: number) => (ms < 1 ? `${(ms * 1000).toFixed(0)} µs` : `${ms.toFixed(2)} ms`);
