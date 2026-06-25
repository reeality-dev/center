/**
 * Mirrors `resolveWorkspaceDocumentTimeIso` in `modules/center` for browser code
 * without adding a new `@center/center` export surface.
 */
export function resolveWorkspaceDocumentTimeIso(document: {
  time?: string | null;
  currentRevisionCreatedAt?: string | null;
  updatedAt: string;
}): string {
  const raw = typeof document.time === "string" ? document.time.trim() : "";
  if (raw !== "") {
    const ms = new Date(raw).getTime();
    if (!Number.isNaN(ms)) {
      return new Date(ms).toISOString();
    }
  }
  const createdRaw =
    typeof document.currentRevisionCreatedAt === "string"
      ? document.currentRevisionCreatedAt.trim()
      : "";
  if (createdRaw !== "") {
    const ms = new Date(createdRaw).getTime();
    if (!Number.isNaN(ms)) {
      return new Date(ms).toISOString();
    }
  }
  return document.updatedAt;
}

/** Calendar month bucket for sectioned document lists (YYYY-MM, local). */
export function workspaceDocumentMonthSectionKey(document: {
  time?: string | null;
  currentRevisionCreatedAt?: string | null;
  updatedAt: string;
}): string {
  const iso = resolveWorkspaceDocumentTimeIso(document);
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return "unknown";
  }
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/** Sort key for document lists: same precedence as resolved display time. */
export function resolveWorkspaceDocumentSortInstantMs(document: {
  time?: string | null;
  currentRevisionCreatedAt?: string | null;
  updatedAt: string;
}): number {
  const ms = new Date(resolveWorkspaceDocumentTimeIso(document)).getTime();
  return Number.isNaN(ms) ? 0 : ms;
}

/** Newest-first document order for workspace UI lists. */
export function sortWorkspaceDocumentsForDisplay<
  T extends {
    id: string;
    time?: string | null;
    currentRevisionCreatedAt?: string | null;
    updatedAt: string;
  },
>(documents: readonly T[]): T[] {
  return [...documents].sort((left, right) => {
    const rightMs = resolveWorkspaceDocumentSortInstantMs(right);
    const leftMs = resolveWorkspaceDocumentSortInstantMs(left);
    if (rightMs !== leftMs) {
      return rightMs - leftMs;
    }
    return left.id.localeCompare(right.id);
  });
}

/** Local calendar day as `YYYY-MM-DD` (for URL query params). */
export function formatLocalDateYyyyMmDd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function parseLocalDateYyyyMmDdStart(s: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return null;
  }
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(y, m - 1, d, 0, 0, 0, 0);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function endOfLocalDayFromStart(d: Date): Date {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}

/**
 * Inclusive local-date range filter using resolved document time.
 * `dateFrom` / `dateTo` are `YYYY-MM-DD` or null (no bound).
 */
export function workspaceDocumentMatchesLocalDateRange(
  document: {
    time?: string | null;
    currentRevisionCreatedAt?: string | null;
    updatedAt: string;
  },
  dateFrom: string | null,
  dateTo: string | null,
): boolean {
  if (dateFrom == null && dateTo == null) {
    return true;
  }
  const iso = resolveWorkspaceDocumentTimeIso(document);
  const instant = new Date(iso);
  if (Number.isNaN(instant.getTime())) {
    return false;
  }
  if (dateFrom != null) {
    const start = parseLocalDateYyyyMmDdStart(dateFrom);
    if (start == null || instant < start) {
      return false;
    }
  }
  if (dateTo != null) {
    const dayStart = parseLocalDateYyyyMmDdStart(dateTo);
    if (dayStart == null) {
      return false;
    }
    const end = endOfLocalDayFromStart(dayStart);
    if (instant > end) {
      return false;
    }
  }
  return true;
}

/** Short local date for compact toolbar chips (`YYYY-MM-DD` → e.g. "Aug 16, 2025"). */
export function formatWorkspaceDocumentsYmdCompact(ymd: string | null): string | null {
  if (ymd == null) {
    return null;
  }
  const d = parseLocalDateYyyyMmDdStart(ymd);
  if (!d) {
    return ymd;
  }
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(d);
}

/** Long local date for expanded filter details. */
export function formatWorkspaceDocumentsYmdExpanded(ymd: string | null): string | null {
  if (ymd == null) {
    return null;
  }
  const d = parseLocalDateYyyyMmDdStart(ymd);
  if (!d) {
    return ymd;
  }
  return new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(d);
}

/** Human-readable label for the documents list date filter banner. */
export function formatDocumentsDateRangeBannerLabel(dateFrom: string | null, dateTo: string | null): string {
  if (dateFrom != null && dateTo != null && dateFrom === dateTo) {
    const d = parseLocalDateYyyyMmDdStart(dateFrom);
    if (d) {
      return new Intl.DateTimeFormat(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
      }).format(d);
    }
  }
  const opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" };
  if (dateFrom != null && dateTo != null) {
    const a = parseLocalDateYyyyMmDdStart(dateFrom);
    const b = parseLocalDateYyyyMmDdStart(dateTo);
    if (a && b) {
      return `${new Intl.DateTimeFormat(undefined, opts).format(a)} – ${new Intl.DateTimeFormat(undefined, opts).format(b)}`;
    }
  }
  if (dateFrom != null) {
    const a = parseLocalDateYyyyMmDdStart(dateFrom);
    if (a) {
      return `From ${new Intl.DateTimeFormat(undefined, opts).format(a)}`;
    }
  }
  if (dateTo != null) {
    const b = parseLocalDateYyyyMmDdStart(dateTo);
    if (b) {
      return `Until ${new Intl.DateTimeFormat(undefined, opts).format(b)}`;
    }
  }
  return "Date filter";
}

export function formatWorkspaceDocumentMonthSectionLabel(sectionKey: string): string {
  if (sectionKey === "unknown") {
    return "Unknown date";
  }
  const parts = sectionKey.split("-");
  if (parts.length < 2) {
    return sectionKey;
  }
  const y = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isFinite(y) || !Number.isFinite(m)) {
    return sectionKey;
  }
  return new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(
    new Date(y, m - 1, 1),
  );
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function startOfLocalCalendarDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Local calendar day the session started — `YYYY-MM-DD` for list section grouping. */
export function workspaceAgentSessionDaySectionKey(session: { createdAt: string }): string {
  const d = new Date(session.createdAt);
  if (Number.isNaN(d.getTime())) {
    return "unknown";
  }
  return formatLocalDateYyyyMmDd(d);
}

export function formatWorkspaceAgentSessionDaySectionLabel(sectionKey: string): string {
  if (sectionKey === "unknown") {
    return "Unknown date";
  }
  const sessionDay = parseLocalDateYyyyMmDdStart(sectionKey);
  if (!sessionDay) {
    return sectionKey;
  }
  const now = new Date();
  const offset = Math.round(
    (startOfLocalCalendarDay(now).getTime() - startOfLocalCalendarDay(sessionDay).getTime()) / MS_PER_DAY,
  );
  if (offset === 0) {
    return "Today";
  }
  if (offset === 1) {
    return "Yesterday";
  }
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(sessionDay);
}

/**
 * Whole calendar days from `date`'s local day to `now`'s local day (positive when `date` is strictly before `now`'s day).
 */
function localCalendarDayOffsetFromNow(date: Date, now: Date): number {
  return Math.round((startOfLocalCalendarDay(now).getTime() - startOfLocalCalendarDay(date).getTime()) / MS_PER_DAY);
}

/**
 * “Recent” window for list secondary lines: this local day and up to 7 local calendar
 * days in either direction (|offset| ≤ 7). Kept in sync with
 * {@link formatWorkspaceDate}’s `dayOffset` branches for 1–7 and −1 to −7.
 */
const WORKSPACE_LIST_ITEM_RECENT_CALENDAR_DAYS = 7;

function englishOrdinalDayOfMonth(day: number): string {
  const mod100 = day % 100;
  const mod10 = day % 10;
  const suffix =
    mod10 === 1 && mod100 !== 11
      ? "st"
      : mod10 === 2 && mod100 !== 12
        ? "nd"
        : mod10 === 3 && mod100 !== 13
          ? "rd"
          : "th";
  return `${day}${suffix}`;
}

function formatCompactOrdinalMonthShortYearApostrophe(date: Date): string {
  const mmm = new Intl.DateTimeFormat(undefined, { month: "short" }).format(date);
  const y2 = String(date.getFullYear()).slice(-2);
  return `${mmm} ${englishOrdinalDayOfMonth(date.getDate())} '${y2}`;
}

/**
 * Secondary line and full `title` string for document revision / list rows.
 *
 * - **|local calendar day offset| ≤ 7** (today through ±7 local days, same “week” window as
 *   `formatWorkspaceDate`): for **days before today** local day, the visible `line` is
 *   medium **date only**; for today and **future** days, `line` = medium date + short time.
 *   `title` is always the full absolute datetime.
 * - **Further out** (“long ago”): one line = compact `Jun 1st '24` (no time in the label);
 *   `title` is always the full absolute datetime (time available on row hover for pointers).
 */
export function formatWorkspaceListItemSecondaryDatetime(
  value: string | Date,
  now?: Date,
): { line: string; title: string } {
  const date = typeof value === "string" ? new Date(value) : value;
  const ref = now ?? new Date();
  if (Number.isNaN(date.getTime())) {
    return { line: "Unknown time", title: "Unknown time" };
  }
  const fullTitle = new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
  const dayOffset = localCalendarDayOffsetFromNow(date, ref);
  if (Math.abs(dayOffset) <= WORKSPACE_LIST_ITEM_RECENT_CALENDAR_DAYS) {
    if (dayOffset > 0) {
      const lineDateOnly = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date);
      return { line: lineDateOnly, title: fullTitle };
    }
    return { line: fullTitle, title: fullTitle };
  }
  return { line: formatCompactOrdinalMonthShortYearApostrophe(date), title: fullTitle };
}

/**
 * Default relative/absolute datetime label for workspace lists and chrome.
 *
 * - **Same local day as “now”:** relative time (`Intl.RelativeTimeFormat`: seconds / minutes / hours).
 * - **1–7 local calendar days away:** relative days (e.g. yesterday / 3 days ago / tomorrow).
 * - **Further out in the past (before today, more than 7 days ago):** `MMM d` or `MMM d, YYYY` with **no time**.
 * - **Further out in the future:** `MMM d` + time, or with year, same as before.
 */
export function formatWorkspaceDate(value: string | Date, now?: Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  const ref = now ?? new Date();
  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  const dayOffset = localCalendarDayOffsetFromNow(date, ref);

  if (dayOffset === 0) {
    const diffSeconds = Math.round((date.getTime() - ref.getTime()) / 1000);
    const diffMinutes = Math.round(diffSeconds / 60);
    const diffHours = Math.round(diffMinutes / 60);
    if (Math.abs(diffSeconds) < 60) {
      return rtf.format(diffSeconds, "second");
    }
    if (Math.abs(diffMinutes) < 60) {
      return rtf.format(diffMinutes, "minute");
    }
    if (Math.abs(diffHours) < 24) {
      return rtf.format(diffHours, "hour");
    }
    return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(date);
  }

  if (dayOffset >= 1 && dayOffset <= 7) {
    return rtf.format(-dayOffset, "day");
  }
  if (dayOffset <= -1 && dayOffset >= -7) {
    return rtf.format(-dayOffset, "day");
  }

  const sameYear = date.getFullYear() === ref.getFullYear();
  // Days strictly before today: never show time (only the calendar date / relative strings above).
  if (dayOffset > 7) {
    if (sameYear) {
      return new Intl.DateTimeFormat(undefined, {
        month: "short",
        day: "numeric",
      }).format(date);
    }
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(date);
  }

  if (sameYear) {
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(date);
  }
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

/** Short alias for {@link formatWorkspaceDate}. */
export const formatDate = formatWorkspaceDate;

export function isoStringToDatetimeLocalValue(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return isoStringToDatetimeLocalValue(new Date().toISOString());
  }
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}

export function datetimeLocalValueToIsoString(value: string): string {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}
