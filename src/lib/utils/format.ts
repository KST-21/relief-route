const numberFormat = new Intl.NumberFormat("en-US");
const dateTimeFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export const formatNumber = (value: number) => numberFormat.format(value);

export const formatPercent = (ratio: number, digits = 0) => `${(ratio * 100).toFixed(digits)}%`;

/** Dates are shown in UTC so server and client render identical text. */
export const formatDateTime = (value: Date | string) => `${dateTimeFormat.format(new Date(value))} UTC`;

export const formatMinutes = (minutes: number | null) => (minutes === null ? "—" : `${minutes} min`);

export const formatMs = (ms: number) => (ms < 1 ? `${(ms * 1000).toFixed(0)} µs` : `${ms.toFixed(2)} ms`);
