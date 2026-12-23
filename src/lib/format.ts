/** Display formatting helpers (server + client safe). */

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(date);
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(date);
}

/**
 * Deadlines are set and shown in Ghana time, which is GMT (UTC+0, no daylight
 * saving), so UTC formatting is exact.
 */
export function formatDeadline(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  const text = new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "UTC",
  }).format(date);
  return `${text} GMT`;
}

/** "yyyy-mm-ddThh:mm" in GMT, for <input type="datetime-local">. */
export function toDateTimeInputValue(value: string | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 16);
}

/** ISO date (yyyy-mm-dd) for <input type="date"> values. */
export function toDateInputValue(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

/** How late a submission was, e.g. "45 min", "3 h 10 min", "2 days 4 h". */
export function formatLateBy(
  submittedAt: string | Date,
  deadline: string | Date | null | undefined,
): string {
  if (!deadline) return "";
  const mins = Math.max(0, Math.floor((new Date(submittedAt).getTime() - new Date(deadline).getTime()) / 60000));
  if (mins < 60) return `${Math.max(1, mins)} min`;
  const days = Math.floor(mins / 1440);
  const hours = Math.floor((mins % 1440) / 60);
  const rest = mins % 60;
  if (days > 0) return `${days} day${days === 1 ? "" : "s"}${hours ? ` ${hours} h` : ""}`;
  return `${hours} h${rest ? ` ${rest} min` : ""}`;
}
