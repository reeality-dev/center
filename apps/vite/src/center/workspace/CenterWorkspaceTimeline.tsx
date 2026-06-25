import { useActionQuery, useActionQueryRootKey } from "@center/center";
import { runAction } from "@center/center/action-client";
import { useQueryClient } from "@tanstack/react-query";
import {
  CENTER_PLATFORM_MODEL_VOLATILE_KEYS,
  platformModelsEqual,
} from "@center/center/workspace/platformModelDiff";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type WheelEvent,
} from "react";

import { WorkspaceButton } from "@/core/components/Button.js";
import { WorkspaceErrorToast } from "./workspaceErrorToast.js";

import { buildWorkspaceTimelinePath } from "./parseWorkspacePath.js";
import { useCenterSession } from "./CenterSessionContext.js";
import {
  WorkspaceDocumentsEditorStyles,
  type WorkspaceDocument,
} from "./CenterWorkspaceDocuments.js";
import { WorkspaceInlineLoading } from "./WorkspaceInlineLoading.js";
import { useModal, useWorkspaceModalRenderer } from "./WorkspaceModalState.js";
import { WorkspaceSlider } from "./WorkspaceSlider.js";
import { CenterWidget } from "./UserComponent.js";
import {
  TIMELINE_ZOOM_MAX,
  TIMELINE_ZOOM_MIN,
  splitUnifiedTimelineZoom,
  TimelineMonths,
  TimelineMonthsCell,
  TimelineWeeks,
  TimelineWeeksCell,
  TimelineWeeksRow,
  TimelineYears,
  TimelineYearsCell,
  TimelineYearsSection,
} from "./WorkspaceTimelineUi.js";
import {
  WORKSPACE_DOCUMENT_SURFACE_PREVIEW_DOCUMENT_ID_PARAM,
  WORKSPACE_DOCUMENT_SURFACE_PREVIEW_MODAL_ID,
  WORKSPACE_DOCUMENT_SURFACE_PREVIEW_MODAL_PARAM_KEYS,
  WorkspaceDocumentSurfacePreviewView,
} from "./WorkspaceDocumentSurfacePreview.js";
import { formatLocalDateYyyyMmDd, resolveWorkspaceDocumentTimeIso } from "./workspaceDocumentTime.js";
import type { WorkspaceDockLayoutNode } from "./workspaceDockLayoutModel.js";
import { useWorkspaceAssistantContext } from "./WorkspaceAssistantContext.js";
import { buildWorkspaceEntitySelectionItem } from "./WorkspaceEntityBoundary.js";
import { useWorkspaceTimelineTopBar } from "./WorkspaceTimelineTopBarContext.js";
import { useWorkspaceProtectedFieldAccess } from "./WorkspaceProtectedFields.js";
import {
  workspaceSelectionModifierIntent,
  type WorkspaceSelectionModifierEvent,
} from "./workspaceMetaHeld.js";

type DocumentsPayload = {
  exists: boolean;
  documents: WorkspaceDocument[];
  layout?: WorkspaceDockLayoutNode<string> | null;
};

type WidgetView = {
  id: string;
  componentName: string;
  targetSurface: string;
  status: string;
};

type WidgetCacheEntry = {
  id: string;
  viewId: string;
  componentName: string;
  targetSurface: string;
  scopeKey: string;
  status: string;
  props?: Record<string, unknown> | null;
};

type WidgetLibraryPayload = {
  views?: WidgetView[];
  cacheEntries?: WidgetCacheEntry[];
};

const shellStyle: CSSProperties = {
  flex: 1,
  minHeight: 0,
  width: "100%",
  display: "flex",
  flexDirection: "column",
  overflow: "hidden",
};

const toolbarStyle: CSSProperties = {
  flexShrink: 0,
  display: "flex",
  flexDirection: "column",
  alignItems: "stretch",
  gap: "0.65rem",
  padding: "0 0 0.75rem",
  borderBottom: "1px solid rgba(148, 163, 184, 0.18)",
  marginBottom: "0.5rem",
};

/** Date-range row + slider row: column stack, each row horizontally centered. */
const timelineToolbarStackStyle: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  width: "100%",
  gap: "0.65rem",
};

/** Fixed min height so year / month / week tiers keep the same toolbar stack height. */
const timelineDateRangeRowStyle: CSSProperties = {
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
  width: "100%",
  flexWrap: "wrap",
  gap: "0.35rem",
  minHeight: "2.15rem",
  boxSizing: "border-box",
};

const periodNavLabelStyle: CSSProperties = {
  color: "#e2e8f0",
  fontSize: "0.88rem",
  fontWeight: 600,
};

const timelineCenterSliderStackStyle: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  width: "100%",
  maxWidth: "min(100%, 440px)",
};

const periodNavArrowRowStyle: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: "0.35rem",
};

/** Matches slider: year ≈ first third, month ≈ middle two thirds, week label at far right. */
const tierLabelRowStyle: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "1fr 2fr minmax(2.5rem, auto)",
  alignItems: "center",
  width: "100%",
  marginTop: "0.2rem",
  boxSizing: "border-box",
};

const timelineChartFillStyle: CSSProperties = {
  flex: 1,
  minHeight: 0,
  display: "flex",
  flexDirection: "column",
  width: "100%",
  alignSelf: "stretch",
};

const tierLabelStyle: CSSProperties = {
  color: "#64748b",
  fontSize: "0.58rem",
  fontWeight: 600,
  letterSpacing: "0.1em",
  textTransform: "uppercase",
};

const scrollStyle: CSSProperties = {
  flex: 1,
  minHeight: 0,
  overflow: "auto",
  display: "flex",
  flexDirection: "column",
  padding: "0.35rem 0 0.5rem",
  width: "100%",
};

const muted: CSSProperties = { color: "#94a3b8", fontSize: "0.78rem" };

/** Cmd/Ctrl + wheel: nudge unified timeline zoom [TIMELINE_ZOOM_MIN, TIMELINE_ZOOM_MAX] (same as slider). */
const META_WHEEL_TIMELINE_ZOOM_SENS = 0.0035;
const TIMELINE_ZOOM_STORAGE_KEY = "center.workspace.timeline.zoom";
const TIMELINE_DAY_CONTRIBUTION_PATH = "timeline.month.day";
const TIMELINE_DAY_TARGET_SURFACE = "timeline.day";
const TIMELINE_WIDGET_GENERATE_TARGET_LIMIT = 64;

function wheelDeltaYPixels(e: WheelEvent): number {
  let d = e.deltaY;
  if (e.deltaMode === 1) {
    d *= 16;
  } else if (e.deltaMode === 2) {
    d *= 800;
  }
  return d;
}

function readPersistedTimelineZoom(): number {
  if (typeof window === "undefined") {
    return 1.45;
  }
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(TIMELINE_ZOOM_STORAGE_KEY);
  } catch {
    return 1.45;
  }
  if (raw == null) {
    return 1.45;
  }
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) {
    return 1.45;
  }
  return Math.min(TIMELINE_ZOOM_MAX, Math.max(TIMELINE_ZOOM_MIN, parsed));
}

function stripHtmlToPreview(html: string, maxLen: number): string {
  if (typeof html !== "string" || html.trim() === "") {
    return "";
  }
  const text = html
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/p>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= maxLen) {
    return text;
  }
  return `${text.slice(0, Math.max(0, maxLen - 1)).trim()}…`;
}

type ResolvedDoc = {
  id: string;
  title: string;
  preview: string;
  instant: Date;
  timeLabel: string;
};

function resolveDocuments(docs: WorkspaceDocument[], canReadDocumentContent: boolean): ResolvedDoc[] {
  const active = docs.filter((d) => d.archivedAt == null);
  const out: ResolvedDoc[] = [];
  for (const d of active) {
    const iso = resolveWorkspaceDocumentTimeIso(d);
    const instant = new Date(iso);
    if (Number.isNaN(instant.getTime())) {
      continue;
    }
    out.push({
      id: d.id,
      title: d.title.trim() || "Untitled",
      preview: canReadDocumentContent
        ? stripHtmlToPreview(typeof d.bodyHtml === "string" ? d.bodyHtml : "", 160)
        : "",
      instant,
      timeLabel: new Intl.DateTimeFormat(undefined, {
        hour: "numeric",
        minute: "2-digit",
      }).format(instant),
    });
  }
  return out.sort((a, b) => b.instant.getTime() - a.instant.getTime());
}

function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1, 12, 0, 0, 0);
}

function addMonths(d: Date, delta: number): Date {
  return new Date(d.getFullYear(), d.getMonth() + delta, 1, 12, 0, 0, 0);
}

/** Monday 00:00 local for the ISO week containing `d` */
function startOfIsoWeek(d: Date): Date {
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  const x = new Date(d);
  x.setDate(d.getDate() + diff);
  x.setHours(0, 0, 0, 0);
  return x;
}

function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function selectionDateKey(d: Date): string {
  return formatLocalDateYyyyMmDd(d);
}

function dateFromSelectionDateKey(dateKey: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day, 12, 0, 0, 0);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

function localDayDateRange(day: Date): { startIso: string; endIso: string } {
  const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, 0, 0, 0);
  const end = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 23, 59, 59, 999);
  return {
    startIso: start.toISOString(),
    endIso: end.toISOString(),
  };
}

function dateKeysBetweenInclusive(fromKey: string, toKey: string): string[] {
  const from = dateFromSelectionDateKey(fromKey);
  const to = dateFromSelectionDateKey(toKey);
  if (!from || !to) {
    return [toKey];
  }
  const start = from.getTime() <= to.getTime() ? from : to;
  const end = from.getTime() <= to.getTime() ? to : from;
  const keys: string[] = [];
  for (let cursor = new Date(start); cursor.getTime() <= end.getTime(); cursor = addDays(cursor, 1)) {
    keys.push(selectionDateKey(cursor));
  }
  return keys;
}

function isoWeekLabel(weekStart: Date): string {
  const end = addDays(weekStart, 6);
  const fmt: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" };
  return `${new Intl.DateTimeFormat(undefined, fmt).format(weekStart)} – ${new Intl.DateTimeFormat(
    undefined,
    fmt,
  ).format(end)}, ${weekStart.getFullYear()}`;
}

type YearStructure = {
  year: number;
  months: { monthIndex: number; key: string; label: string; count: number; docs: ResolvedDoc[] }[];
};

function buildYearStructure(resolved: ResolvedDoc[]): YearStructure[] {
  const byYear = new Map<number, Map<number, ResolvedDoc[]>>();
  for (const r of resolved) {
    const y = r.instant.getFullYear();
    const m = r.instant.getMonth();
    let ym = byYear.get(y);
    if (!ym) {
      ym = new Map();
      byYear.set(y, ym);
    }
    const list = ym.get(m);
    if (list) {
      list.push(r);
    } else {
      ym.set(m, [r]);
    }
  }
  const years = [...byYear.keys()].sort((a, b) => b - a);
  return years.map((year) => {
    const ym = byYear.get(year)!;
    const months = [];
    for (let monthIndex = 0; monthIndex < 12; monthIndex++) {
      const docs = [...(ym.get(monthIndex) ?? [])].sort(
        (a, b) => b.instant.getTime() - a.instant.getTime(),
      );
      const label = new Intl.DateTimeFormat(undefined, { month: "long" }).format(
        new Date(year, monthIndex, 1),
      );
      months.push({
        monthIndex,
        key: `${year}-${monthIndex}`,
        label,
        count: docs.length,
        docs,
      });
    }
    return { year, months };
  });
}

function buildCalendarCells(
  focusMonth: Date,
  resolved: ResolvedDoc[],
): { day: Date | null; docs: ResolvedDoc[] }[] {
  const first = startOfMonth(focusMonth);
  const year = first.getFullYear();
  const month = first.getMonth();
  const lastDate = new Date(year, month + 1, 0).getDate();
  const startPad = (() => {
    const dow = new Date(year, month, 1).getDay();
    return dow === 0 ? 6 : dow - 1;
  })();
  const cells: { day: Date | null; docs: ResolvedDoc[] }[] = [];
  for (let i = 0; i < startPad; i++) {
    cells.push({ day: null, docs: [] });
  }
  for (let d = 1; d <= lastDate; d++) {
    const day = new Date(year, month, d, 12, 0, 0, 0);
    const docs = resolved.filter((r) => sameDay(r.instant, day));
    cells.push({ day, docs });
  }
  while (cells.length % 7 !== 0) {
    cells.push({ day: null, docs: [] });
  }
  return cells;
}

function groupByIsoWeek(resolved: ResolvedDoc[]): { weekStart: Date; docs: ResolvedDoc[] }[] {
  const map = new Map<number, { weekStart: Date; docs: ResolvedDoc[] }>();
  for (const r of resolved) {
    const ws = startOfIsoWeek(r.instant);
    const k = ws.getTime();
    const cur = map.get(k);
    if (cur) {
      cur.docs.push(r);
    } else {
      map.set(k, { weekStart: new Date(ws), docs: [r] });
    }
  }
  return [...map.values()]
    .map((w) => ({
      weekStart: w.weekStart,
      docs: [...w.docs].sort((a, b) => {
        const dayDiff = a.instant.getDate() - b.instant.getDate();
        if (dayDiff !== 0) {
          return a.instant.getTime() - b.instant.getTime();
        }
        return b.instant.getTime() - a.instant.getTime();
      }),
    }))
    .sort((a, b) => b.weekStart.getTime() - a.weekStart.getTime());
}

/** Monday = 0 … Sunday = 6 */
function dayIndexMondayStart(d: Date): number {
  return (d.getDay() + 6) % 7;
}

function splitWeekIntoDays(docs: ResolvedDoc[]): ResolvedDoc[][] {
  const days: ResolvedDoc[][] = Array.from({ length: 7 }, () => []);
  for (const r of docs) {
    days[dayIndexMondayStart(r.instant)]!.push(r);
  }
  for (const d of days) {
    d.sort((a, b) => b.instant.getTime() - a.instant.getTime());
  }
  return days;
}

function firstDocInMonth(resolved: ResolvedDoc[], monthStart: Date): ResolvedDoc | null {
  const y = monthStart.getFullYear();
  const m = monthStart.getMonth();
  const inMonth = resolved.filter((r) => r.instant.getFullYear() === y && r.instant.getMonth() === m);
  if (inMonth.length === 0) {
    return null;
  }
  return [...inMonth].sort((a, b) => b.instant.getTime() - a.instant.getTime())[0]!;
}

function firstDocInIsoWeek(resolved: ResolvedDoc[], weekStart: Date): ResolvedDoc | null {
  const ws = startOfIsoWeek(weekStart).getTime();
  const we = addDays(startOfIsoWeek(weekStart), 7).getTime();
  const inWeek = resolved.filter((r) => {
    const t = r.instant.getTime();
    return t >= ws && t < we;
  });
  if (inWeek.length === 0) {
    return null;
  }
  return [...inWeek].sort((a, b) => b.instant.getTime() - a.instant.getTime())[0]!;
}

function firstDocOnDay(resolved: ResolvedDoc[], day: Date): ResolvedDoc | null {
  const inDay = resolved.filter((r) => sameDay(r.instant, day));
  if (inDay.length === 0) {
    return null;
  }
  return [...inDay].sort((a, b) => b.instant.getTime() - a.instant.getTime())[0]!;
}

function anchorMidMonth(monthStart: Date): Date {
  return new Date(monthStart.getFullYear(), monthStart.getMonth(), 15, 12, 0, 0, 0);
}

export function CenterWorkspaceTimeline({
  navigate,
}: {
  navigate: (pathname: string, search?: string) => void;
}) {
  const { isAuthReady, isAuthenticated } = useCenterSession();
  const { replaceSelectionSource, clearSelectionSource } = useWorkspaceAssistantContext();
  const { setTopBarSlot } = useWorkspaceTimelineTopBar();
  const queryClient = useQueryClient();
  const documentsQueryRootKey = useActionQueryRootKey("center.workspace.documents.get");
  const documentsHistoryQueryRootKey = useActionQueryRootKey(
    "center.workspace.documents.history.get",
  );
  const query = useActionQuery<"center.workspace.documents.get", undefined, DocumentsPayload>(
    "center.workspace.documents.get",
    undefined,
    {
      enabled: isAuthReady && isAuthenticated,
    },
  );
  const widgetsQuery = useActionQuery<"center.workspace.widgets.list", undefined, WidgetLibraryPayload>(
    "center.workspace.widgets.list",
    undefined,
    {
      enabled: isAuthReady && isAuthenticated,
    },
  );

  /** Unified zoom: [0,1) year; [1,3) month; 3 = week (slider max). Density within year/month is 0–1. */
  const [timelineZoom, setTimelineZoom] = useState(readPersistedTimelineZoom);
  /** Anchor time for month/week/year views; kept in sync with selection when a doc is selected. */
  const [focusInstant, setFocusInstant] = useState(() => new Date());
  const [documents, setDocuments] = useState<WorkspaceDocument[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const previewModal = useModal(WORKSPACE_DOCUMENT_SURFACE_PREVIEW_MODAL_ID, {
    clearParamKeys: WORKSPACE_DOCUMENT_SURFACE_PREVIEW_MODAL_PARAM_KEYS,
  });
  const [persistUi, setPersistUi] = useState<"idle" | "saving" | "saved">("idle");
  const [selectedDateKeys, setSelectedDateKeys] = useState<Set<string>>(() => new Set());
  const [widgetGenerationUi, setWidgetGenerationUi] = useState<"idle" | "running" | "done" | "error">("idle");
  const [widgetGenerationMessage, setWidgetGenerationMessage] = useState<string | null>(null);
  const [timelineAnchorInitialized, setTimelineAnchorInitialized] = useState(false);
  const documentBodyAccess = useWorkspaceProtectedFieldAccess({
    entityType: "center.document",
    fieldPath: "bodyHtml",
  });

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const persistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savedHideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selectionAnchorDateKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const docs = query.data?.documents;
    if (Array.isArray(docs)) {
      setDocuments(docs);
    }
  }, [query.data?.documents]);

  const resolved = useMemo(
    () => resolveDocuments(documents, documentBodyAccess.canRead),
    [documentBodyAccess.canRead, documents],
  );

  useEffect(() => {
    return () => {
      if (persistTimerRef.current) {
        clearTimeout(persistTimerRef.current);
      }
      if (savedHideTimerRef.current) {
        clearTimeout(savedHideTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    try {
      window.localStorage.setItem(TIMELINE_ZOOM_STORAGE_KEY, String(timelineZoom));
    } catch {
      // Ignore storage failures; timeline zoom still works for the current session.
    }
  }, [timelineZoom]);

  useEffect(() => {
    if (resolved.length === 0 || timelineAnchorInitialized) {
      return;
    }
    const newest = resolved[0]!;
    setFocusInstant(newest.instant);
    setSelectedDocId(newest.id);
    setTimelineAnchorInitialized(true);
  }, [resolved, timelineAnchorInitialized]);

  useEffect(() => {
    if (selectedDocId == null) {
      return;
    }
    if (!resolved.some((d) => d.id === selectedDocId)) {
      const first = resolved[0];
      if (first) {
        setSelectedDocId(first.id);
        setFocusInstant(first.instant);
      } else {
        setSelectedDocId(null);
      }
    }
  }, [resolved, selectedDocId]);

  const previewDocument = useMemo(() => {
    const previewDocumentId =
      previewModal.getParam(WORKSPACE_DOCUMENT_SURFACE_PREVIEW_DOCUMENT_ID_PARAM)?.trim() ?? "";
    if (!previewDocumentId) {
      return null;
    }
    return documents.find((document) => document.id === previewDocumentId) ?? null;
  }, [documents, previewModal.getParam]);

  useEffect(() => {
    const previewDocumentId =
      previewModal.getParam(WORKSPACE_DOCUMENT_SURFACE_PREVIEW_DOCUMENT_ID_PARAM)?.trim() ?? "";
    if (previewDocumentId && documents.length > 0 && !previewDocument) {
      previewModal.close();
    }
  }, [documents.length, previewDocument, previewModal.close, previewModal.getParam]);

  const focusMonth = useMemo(() => startOfMonth(focusInstant), [focusInstant]);
  const focusWeekStart = useMemo(() => startOfIsoWeek(focusInstant), [focusInstant]);

  const yearStructure = useMemo(() => buildYearStructure(resolved), [resolved]);
  const calendarCells = useMemo(
    () => buildCalendarCells(focusMonth, resolved),
    [focusMonth, resolved],
  );
  const monthCalendarDayRows = calendarCells.length / 7;
  const weekGroups = useMemo(() => groupByIsoWeek(resolved), [resolved]);

  /** Week tier: one ISO week row only (the week containing the nav date), so it stays distinct from month. */
  const weekRowsForZoom = useMemo(() => {
    const match = weekGroups.find(
      (w) =>
        w.weekStart.getFullYear() === focusWeekStart.getFullYear() &&
        w.weekStart.getMonth() === focusWeekStart.getMonth() &&
        w.weekStart.getDate() === focusWeekStart.getDate(),
    );
    if (match) {
      return [match];
    }
    return [{ weekStart: startOfIsoWeek(new Date(focusWeekStart)), docs: [] as ResolvedDoc[] }];
  }, [weekGroups, focusWeekStart]);

  const { viewMode, detailZoom } = useMemo(() => splitUnifiedTimelineZoom(timelineZoom), [timelineZoom]);

  const activeTimelineDayViews = useMemo(() => {
    const views = Array.isArray(widgetsQuery.data?.views) ? widgetsQuery.data.views : [];
    return views.filter((view) => view.status === "active" && view.targetSurface === TIMELINE_DAY_TARGET_SURFACE);
  }, [widgetsQuery.data?.views]);

  const timelineDayWidgetEntries = useMemo(() => {
    const activeTimelineDayViewIds = new Set(
      activeTimelineDayViews.map((view) => view.id),
    );
    const entries = Array.isArray(widgetsQuery.data?.cacheEntries) ? widgetsQuery.data.cacheEntries : [];
    const byScope = new Map<string, WidgetCacheEntry[]>();
    for (const entry of entries) {
      if (
        entry.status !== "complete" ||
        entry.targetSurface !== TIMELINE_DAY_TARGET_SURFACE ||
        !activeTimelineDayViewIds.has(entry.viewId) ||
        !entry.props
      ) {
        continue;
      }
      const existing = byScope.get(entry.scopeKey) ?? [];
      existing.push(entry);
      byScope.set(entry.scopeKey, existing);
    }
    return byScope;
  }, [activeTimelineDayViews, widgetsQuery.data?.cacheEntries]);

  const renderTimelineDayWidgets = useCallback(
    (day: Date) => {
      const entries = timelineDayWidgetEntries.get(selectionDateKey(day)) ?? [];
      if (entries.length === 0) {
        return null;
      }
      return (
        <div style={{ display: "grid", gap: "0.22rem", minWidth: 0 }}>
          {entries.slice(0, 2).map((entry) => (
            <CenterWidget key={entry.id} name={entry.componentName} {...(entry.props ?? {})} />
          ))}
        </div>
      );
    },
    [timelineDayWidgetEntries],
  );

  useEffect(() => {
    const selectedDoc = selectedDocId ? resolved.find((doc) => doc.id === selectedDocId) ?? null : null;
    if (!selectedDoc) {
      clearSelectionSource("workspace.timeline.document");
      return;
    }
    replaceSelectionSource("workspace.timeline.document", [buildWorkspaceEntitySelectionItem({
      entity: { entityType: "center.document", entityId: selectedDoc.id },
      label: selectedDoc.title,
      path: buildWorkspaceTimelinePath(),
      source: "workspace.timeline.document",
      meta: {
        time: selectedDoc.instant.toISOString(),
        timeLabel: selectedDoc.timeLabel,
      },
    })]);
  }, [clearSelectionSource, replaceSelectionSource, resolved, selectedDocId]);

  useEffect(() => {
    const items = [...selectedDateKeys].sort().map((dateKey) => {
      const day = dateFromSelectionDateKey(dateKey);
      const dateRange = day ? localDayDateRange(day) : null;
      return {
        key: `timeline-date:${dateKey}`,
        entityType: "timeline-date",
        entityId: dateKey,
        label: dateKey,
        path: `/workspace/timeline?date=${encodeURIComponent(dateKey)}`,
        source: "workspace.timeline.dates",
        meta: {
          date: dateKey,
          contributionPath: TIMELINE_DAY_CONTRIBUTION_PATH,
          targetSurface: TIMELINE_DAY_TARGET_SURFACE,
          scopeKey: dateKey,
          ...(dateRange ? { dateRange } : {}),
        },
      };
    });
    if (items.length === 0) {
      clearSelectionSource("workspace.timeline.dates");
      return;
    }
    replaceSelectionSource("workspace.timeline.dates", items);
  }, [clearSelectionSource, replaceSelectionSource, selectedDateKeys]);

  const goMonth = useCallback(
    (delta: number) => {
      const nextMonthStart = addMonths(startOfMonth(focusInstant), delta);
      const pick = firstDocInMonth(resolved, nextMonthStart);
      if (pick) {
        setSelectedDocId(pick.id);
        setFocusInstant(pick.instant);
      } else {
        setSelectedDocId(null);
        setFocusInstant(anchorMidMonth(nextMonthStart));
      }
    },
    [focusInstant, resolved],
  );

  const goWeek = useCallback(
    (delta: number) => {
      const nextWeek = addDays(startOfIsoWeek(focusInstant), 7 * delta);
      const pick = firstDocInIsoWeek(resolved, nextWeek);
      if (pick) {
        setSelectedDocId(pick.id);
        setFocusInstant(pick.instant);
      } else {
        setSelectedDocId(null);
        setFocusInstant(addDays(nextWeek, 3));
      }
    },
    [focusInstant, resolved],
  );

  const goYear = useCallback(
    (delta: number) => {
      const y = focusInstant.getFullYear() + delta;
      const m = focusInstant.getMonth();
      const lastDom = new Date(y, m + 1, 0).getDate();
      const d = Math.min(focusInstant.getDate(), lastDom);
      const monthStart = new Date(y, m, 1, 12, 0, 0, 0);
      const pick = firstDocInMonth(resolved, monthStart);
      if (pick) {
        setSelectedDocId(pick.id);
        setFocusInstant(pick.instant);
      } else {
        setSelectedDocId(null);
        setFocusInstant(new Date(y, m, d, 12, 0, 0, 0));
      }
    },
    [focusInstant, resolved],
  );

  const goThisMonth = useCallback(() => {
    const now = new Date();
    const ms = startOfMonth(now);
    const pick = firstDocInMonth(resolved, ms);
    if (pick) {
      setSelectedDocId(pick.id);
      setFocusInstant(pick.instant);
    } else {
      setSelectedDocId(null);
      setFocusInstant(anchorMidMonth(ms));
    }
  }, [resolved]);

  const goThisWeek = useCallback(() => {
    const now = new Date();
    const ws = startOfIsoWeek(now);
    const pick = firstDocInIsoWeek(resolved, ws);
    if (pick) {
      setSelectedDocId(pick.id);
      setFocusInstant(pick.instant);
    } else {
      setSelectedDocId(null);
      setFocusInstant(addDays(ws, 3));
    }
  }, [resolved]);

  const goToday = useCallback(() => {
    const now = new Date();
    if (viewMode === 0) {
      const todayAnchor = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0, 0);
      const pick = firstDocOnDay(resolved, todayAnchor);
      if (pick) {
        setSelectedDocId(pick.id);
        setFocusInstant(pick.instant);
      } else {
        setSelectedDocId(null);
        setFocusInstant(todayAnchor);
      }
      return;
    }
    if (viewMode === 1) {
      goThisMonth();
      return;
    }
    goThisWeek();
  }, [viewMode, resolved, goThisMonth, goThisWeek]);

  const onDocSelect = useCallback(
    (id: string) => {
      const doc = resolved.find((d) => d.id === id);
      if (doc) {
        setSelectedDocId(id);
        setFocusInstant(doc.instant);
      }
    },
    [resolved],
  );

  const onDocOpen = useCallback(
    (id: string) => {
      const doc = resolved.find((d) => d.id === id);
      if (doc) {
        setSelectedDocId(id);
        setFocusInstant(doc.instant);
      }
      previewModal.open({ [WORKSPACE_DOCUMENT_SURFACE_PREVIEW_DOCUMENT_ID_PARAM]: id });
    },
    [previewModal.open, resolved],
  );

  /** Block pushes to the documents surface; timeline preview/editing stays on `/workspace/timeline`. */
  const navigateFromTimelineDocumentSurface = useCallback(
    (pathname: string, search?: string) => {
      if (pathname.startsWith("/workspace/documents")) {
        return;
      }
      navigate(pathname, search);
    },
    [navigate],
  );

  const persistDocumentPatch = useCallback(
    (
      documentId: string,
      patch: Partial<Pick<WorkspaceDocument, "title" | "bodyHtml" | "time">>,
    ) => {
      if (persistTimerRef.current) {
        clearTimeout(persistTimerRef.current);
      }
      if (savedHideTimerRef.current) {
        clearTimeout(savedHideTimerRef.current);
        savedHideTimerRef.current = null;
      }
      setPersistUi("saving");
      persistTimerRef.current = setTimeout(() => {
        persistTimerRef.current = null;
        void runAction({
          action: "center.workspace.documents.patch",
          opts: {
            documentId,
            patch,
          },
        }).then(
          (result) => {
            const docs = (result as DocumentsPayload | null)?.documents;
            if (Array.isArray(docs)) {
              setDocuments(docs);
            }
            void queryClient.invalidateQueries({ queryKey: documentsQueryRootKey });
            void queryClient.invalidateQueries({ queryKey: documentsHistoryQueryRootKey });
            void queryClient.refetchQueries({ queryKey: documentsQueryRootKey, type: "active" });
            void queryClient.refetchQueries({
              queryKey: documentsHistoryQueryRootKey,
              type: "active",
            });
            setPersistUi("saved");
            savedHideTimerRef.current = setTimeout(() => {
              savedHideTimerRef.current = null;
              setPersistUi("idle");
            }, 1800);
          },
          (error) => {
            setPersistUi("idle");
            console.error("[CenterWorkspaceTimeline] Failed to save document changes", error);
          },
        );
      }, 400);
    },
    [documentsHistoryQueryRootKey, documentsQueryRootKey, queryClient],
  );

  const updateDocument = useCallback(
    (documentId: string, patch: Partial<Pick<WorkspaceDocument, "title" | "bodyHtml" | "time">>) => {
      setDocuments((current) => {
        let changed = false;
        const next = current.map((document) => {
          if (document.id !== documentId) {
            return document;
          }
          const patched = { ...document, ...patch };
          if (
            platformModelsEqual(document, patched, {
              ignoredKeys: CENTER_PLATFORM_MODEL_VOLATILE_KEYS,
            })
          ) {
            return document;
          }
          changed = true;
          return { ...patched, updatedAt: new Date().toISOString() };
        });
        if (!changed) {
          return current;
        }
        persistDocumentPatch(documentId, patch);
        return next;
      });
    },
    [persistDocumentPatch],
  );

  useWorkspaceModalRenderer(
    WORKSPACE_DOCUMENT_SURFACE_PREVIEW_MODAL_ID,
    useCallback(
      () =>
        previewDocument ? (
          <WorkspaceDocumentSurfacePreviewView
            previewModal={previewModal}
            previewDocument={previewDocument}
            documents={documents}
            persistUi={persistUi}
            onUpdateTitle={(title) => updateDocument(previewDocument.id, { title })}
            onUpdateBody={(bodyHtml) => updateDocument(previewDocument.id, { bodyHtml })}
            onUpdateTime={(time) => updateDocument(previewDocument.id, { time })}
            onOpenDocumentLink={onDocOpen}
            onFocusDocument={() => setSelectedDocId(previewDocument.id)}
            navigate={navigateFromTimelineDocumentSurface}
            search=""
          />
        ) : null,
      [
        documents,
        navigateFromTimelineDocumentSurface,
        onDocOpen,
        persistUi,
        previewDocument,
        previewModal,
        updateDocument,
      ],
    ),
  );

  const onToggleDateSelection = useCallback((day: Date, event?: WorkspaceSelectionModifierEvent) => {
    const key = selectionDateKey(day);
    setSelectedDateKeys((current) => {
      const next = new Set(current);
      const intent = event ? workspaceSelectionModifierIntent(event) : null;
      if (intent?.isRangeClick && selectionAnchorDateKeyRef.current) {
        for (const rangeKey of dateKeysBetweenInclusive(selectionAnchorDateKeyRef.current, key)) {
          next.add(rangeKey);
        }
        selectionAnchorDateKeyRef.current = key;
        return next;
      }
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      selectionAnchorDateKeyRef.current = key;
      return next;
    });
  }, []);

  const generateWidgetsForSelectedDates = useCallback(async () => {
    const dateKeys = [...selectedDateKeys].sort();
    if (dateKeys.length === 0 || widgetGenerationUi === "running") {
      return;
    }
    if (activeTimelineDayViews.length === 0) {
      setWidgetGenerationUi("error");
      setWidgetGenerationMessage("No active timeline placements yet.");
      return;
    }
    if (dateKeys.length > TIMELINE_WIDGET_GENERATE_TARGET_LIMIT) {
      setWidgetGenerationUi("error");
      setWidgetGenerationMessage(`Select ${TIMELINE_WIDGET_GENERATE_TARGET_LIMIT} days or fewer before generating widgets.`);
      return;
    }
    const targets = dateKeys.flatMap((dateKey) => {
      const day = dateFromSelectionDateKey(dateKey);
      if (!day) {
        return [];
      }
      const dateRange = localDayDateRange(day);
      return [{
        scopeKey: dateKey,
        ...dateRange,
        inputData: {
          date: dateKey,
          contributionPath: TIMELINE_DAY_CONTRIBUTION_PATH,
          targetSurface: TIMELINE_DAY_TARGET_SURFACE,
          dateRange,
        },
      }];
    });
    if (targets.length === 0) {
      return;
    }
    setWidgetGenerationUi("running");
    setWidgetGenerationMessage(`Generating ${targets.length.toString()} day${targets.length === 1 ? "" : "s"}…`);
    try {
      await runAction({
        action: "center.workspace.widgets.contributions.generate",
        opts: {
          contributionPath: TIMELINE_DAY_CONTRIBUTION_PATH,
          targetSurface: TIMELINE_DAY_TARGET_SURFACE,
          targets,
          force: true,
        },
      });
      await widgetsQuery.refetch();
      setWidgetGenerationUi("done");
      setWidgetGenerationMessage("Timeline widgets generated.");
    } catch (error) {
      setWidgetGenerationUi("error");
      setWidgetGenerationMessage(error instanceof Error ? error.message : "Unable to generate timeline widgets.");
    }
  }, [activeTimelineDayViews.length, selectedDateKeys, widgetGenerationUi, widgetsQuery.refetch]);

  const timelineTopBarSlot = useMemo(() => {
    if (!isAuthReady || !isAuthenticated || query.isLoading || query.isError) {
      return null;
    }
    const selectedCount = selectedDateKeys.size;
    return (
      <div style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem", flexWrap: "wrap" }}>
        <WorkspaceButton type="button" appearance="secondaryOutline" onClick={goToday}>
          Today
        </WorkspaceButton>
        {selectedCount > 0 ? (
          <WorkspaceButton
            type="button"
            appearance="chrome"
            onClick={generateWidgetsForSelectedDates}
            disabled={widgetGenerationUi === "running"}
          >
            {widgetGenerationUi === "running" ? "Generating" : `Generate widgets (${selectedCount.toString()})`}
          </WorkspaceButton>
        ) : null}
        {widgetGenerationMessage ? (
          <span
            style={{
              color: widgetGenerationUi === "error" ? "#fca5a5" : "#94a3b8",
              fontSize: "0.72rem",
              maxWidth: "18rem",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {widgetGenerationMessage}
          </span>
        ) : null}
      </div>
    );
  }, [
    generateWidgetsForSelectedDates,
    goToday,
    isAuthReady,
    isAuthenticated,
    query.isError,
    query.isLoading,
    selectedDateKeys.size,
    widgetGenerationMessage,
    widgetGenerationUi,
  ]);

  useEffect(() => {
    setTopBarSlot(timelineTopBarSlot);
    return () => setTopBarSlot(null);
  }, [setTopBarSlot, timelineTopBarSlot]);

  const onTimelineWheel = useCallback((e: WheelEvent) => {
    if (!e.metaKey && !e.ctrlKey) {
      return;
    }
    e.preventDefault();
    const d = wheelDeltaYPixels(e);
    setTimelineZoom((prev) => {
      const next = prev - d * META_WHEEL_TIMELINE_ZOOM_SENS;
      return Math.min(TIMELINE_ZOOM_MAX, Math.max(TIMELINE_ZOOM_MIN, next));
    });
  }, []);

  const prevScrollSelectionRef = useRef<string | null>(null);
  useLayoutEffect(() => {
    const root = scrollContainerRef.current;
    if (!root) {
      return;
    }
    if (selectedDocId) {
      const safe =
        typeof CSS !== "undefined" && typeof CSS.escape === "function"
          ? CSS.escape(selectedDocId)
          : selectedDocId.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
      const el = root.querySelector(`[data-timeline-doc="${safe}"]`);
      if (el instanceof HTMLElement) {
        const behavior = prevScrollSelectionRef.current !== selectedDocId ? "smooth" : "auto";
        prevScrollSelectionRef.current = selectedDocId;
        el.scrollIntoView({ block: "center", behavior });
        return;
      }
    }
    prevScrollSelectionRef.current = selectedDocId;
    const anchor = root.querySelector("[data-timeline-focus-anchor]");
    if (anchor instanceof HTMLElement) {
      anchor.scrollIntoView({ block: "center", behavior: "auto" });
    }
  }, [selectedDocId, detailZoom, timelineZoom, viewMode, focusInstant]);

  if (!isAuthReady || !isAuthenticated) {
    return (
      <div style={shellStyle}>
        <p style={{ ...muted, margin: 0 }}>Sign in to view the timeline.</p>
      </div>
    );
  }

  if (query.isLoading) {
    return (
      <div style={shellStyle}>
        <WorkspaceInlineLoading label="Loading documents" />
      </div>
    );
  }

  if (query.isError) {
    return <WorkspaceErrorToast actionName="workspace.timeline" message="Could not load documents for the timeline." />;
  }

  return (
    <>
    <WorkspaceDocumentsEditorStyles />
    <div style={shellStyle} onWheel={onTimelineWheel}>
      <div style={toolbarStyle}>
        <div style={timelineToolbarStackStyle}>
          <div style={timelineDateRangeRowStyle}>
            {viewMode === 0 ? (
              <div style={periodNavArrowRowStyle}>
                <WorkspaceButton type="button" appearance="chrome" onClick={() => goYear(-1)}>
                  ←
                </WorkspaceButton>
                <span style={periodNavLabelStyle}>
                  {new Intl.DateTimeFormat(undefined, { year: "numeric" }).format(focusInstant)}
                </span>
                <WorkspaceButton type="button" appearance="chrome" onClick={() => goYear(1)}>
                  →
                </WorkspaceButton>
              </div>
            ) : null}
            {viewMode === 1 ? (
              <div style={periodNavArrowRowStyle}>
                <WorkspaceButton type="button" appearance="chrome" onClick={() => goMonth(-1)}>
                  ←
                </WorkspaceButton>
                <span style={periodNavLabelStyle}>
                  {new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(focusMonth)}
                </span>
                <WorkspaceButton type="button" appearance="chrome" onClick={() => goMonth(1)}>
                  →
                </WorkspaceButton>
              </div>
            ) : null}
            {viewMode === 2 ? (
              <div style={periodNavArrowRowStyle}>
                <WorkspaceButton type="button" appearance="chrome" onClick={() => goWeek(-1)}>
                  ←
                </WorkspaceButton>
                <span style={periodNavLabelStyle}>
                  {new Intl.DateTimeFormat(undefined, {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  }).format(focusInstant)}
                </span>
                <WorkspaceButton type="button" appearance="chrome" onClick={() => goWeek(1)}>
                  →
                </WorkspaceButton>
              </div>
            ) : null}
          </div>
          <div style={timelineCenterSliderStackStyle}>
            <div style={{ width: "100%" }}>
              <WorkspaceSlider
                className="workspace-slider--compact"
                min={TIMELINE_ZOOM_MIN}
                max={TIMELINE_ZOOM_MAX}
                value={timelineZoom}
                onChange={setTimelineZoom}
                aria-label="Timeline: left third year view; middle range month view; drag to the far right for week view; within year or month, zoom detail in or out"
              />
            </div>
            <div style={tierLabelRowStyle}>
              <span style={tierLabelStyle}>Year</span>
              <span style={{ ...tierLabelStyle, textAlign: "center" }}>Month</span>
              <span style={{ ...tierLabelStyle, textAlign: "right" }}>Week</span>
            </div>
          </div>
        </div>
      </div>

      <div ref={scrollContainerRef} style={scrollStyle}>
        {resolved.length === 0 ? (
          <p style={{ ...muted, margin: 0 }}>No active documents yet.</p>
        ) : viewMode === 0 ? (
          <TimelineYears zoom={detailZoom}>
            {yearStructure.map((yg) => (
              <TimelineYearsSection
                key={yg.year}
                zoom={detailZoom}
                year={yg.year}
                isFocusYear={yg.year === focusInstant.getFullYear()}
                focusAnchor={yg.year === focusInstant.getFullYear()}
              >
                {yg.months.map((m) => {
                  const hasSelected = selectedDocId != null && m.docs.some((d) => d.id === selectedDocId);
                  const focusMonthTile =
                    yg.year === focusInstant.getFullYear() && m.monthIndex === focusInstant.getMonth();
                  const monthSelectionDate = new Date(yg.year, m.monthIndex, 1, 12, 0, 0, 0);
                  const monthSelected = selectedDateKeys.has(selectionDateKey(monthSelectionDate));
                  return (
                    <TimelineYearsCell
                      key={m.key}
                      zoom={detailZoom}
                      monthLabelShort={m.label.slice(0, 3)}
                      count={m.count}
                      docPreview={m.docs.slice(0, 2).map((d) => ({ id: d.id, title: d.title }))}
                      totalDocCount={m.docs.length}
                      selectedDocId={selectedDocId}
                      hasSelectedDoc={hasSelected}
                      focusMonthTile={focusMonthTile}
                      monthSelected={monthSelected}
                      onMonthClickToggle={(event) => {
                        if (workspaceSelectionModifierIntent(event).hasModifier) {
                          event.preventDefault();
                          onToggleDateSelection(monthSelectionDate, event);
                        }
                      }}
                      onDocSelect={onDocSelect}
                      onDocOpen={onDocOpen}
                    />
                  );
                })}
              </TimelineYearsSection>
            ))}
          </TimelineYears>
        ) : viewMode === 1 ? (
          <div style={timelineChartFillStyle}>
            <TimelineMonths zoom={detailZoom} dayRowCount={monthCalendarDayRows}>
              {calendarCells.map((cell, i) => {
                const inFocusMonth =
                  cell.day != null &&
                  cell.day.getMonth() === focusMonth.getMonth() &&
                  cell.day.getFullYear() === focusMonth.getFullYear();
                const anchorDay =
                  cell.day != null &&
                  inFocusMonth &&
                  cell.day.getDate() === focusInstant.getDate() &&
                  focusInstant.getMonth() === focusMonth.getMonth() &&
                  focusInstant.getFullYear() === focusMonth.getFullYear();
                const dateSelected = cell.day != null && selectedDateKeys.has(selectionDateKey(cell.day));
                const highlightToday =
                  cell.day != null &&
                  sameDay(cell.day, new Date()) &&
                  cell.day.getMonth() === focusMonth.getMonth();
                return (
                  <TimelineMonthsCell
                    key={i}
                    zoom={detailZoom}
                    day={cell.day}
                    docs={cell.docs}
                    inFocusMonth={Boolean(inFocusMonth)}
                    anchorDay={Boolean(anchorDay)}
                    dateSelected={dateSelected}
                    highlightToday={highlightToday}
                    selectedDocId={selectedDocId}
                    onToggleDateSelection={onToggleDateSelection}
                    onDocSelect={onDocSelect}
                    onDocOpen={onDocOpen}
                    widgetSlot={cell.day ? renderTimelineDayWidgets(cell.day) : null}
                    fillHeight
                  />
                );
              })}
            </TimelineMonths>
          </div>
        ) : (
          <div style={timelineChartFillStyle}>
            <TimelineWeeks zoom={detailZoom} fillHeight>
              {weekRowsForZoom.map((row) => {
                const isFocus =
                  row.weekStart.getFullYear() === focusWeekStart.getFullYear() &&
                  row.weekStart.getMonth() === focusWeekStart.getMonth() &&
                  row.weekStart.getDate() === focusWeekStart.getDate();
                const days = splitWeekIntoDays(row.docs);
                return (
                  <TimelineWeeksRow
                    key={row.weekStart.getTime()}
                    zoom={detailZoom}
                    weekLabel={isoWeekLabel(row.weekStart)}
                    isFocusWeek={isFocus}
                    focusAnchor={isFocus}
                    fillHeight
                  >
                    {days.map((dayDocs, di) => {
                      const dayDate = addDays(row.weekStart, di);
                      const dateSelected = selectedDateKeys.has(selectionDateKey(dayDate));
                      const label = new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric" }).format(
                        dayDate,
                      );
                      return (
                        <TimelineWeeksCell
                          key={di}
                          zoom={detailZoom}
                          dayLabel={label}
                          dayDate={dayDate}
                          docs={dayDocs}
                          dateSelected={dateSelected}
                          isToday={sameDay(dayDate, new Date())}
                          selectedDocId={selectedDocId}
                          onToggleDateSelection={onToggleDateSelection}
                          onDocSelect={onDocSelect}
                          onDocOpen={onDocOpen}
                          widgetSlot={renderTimelineDayWidgets(dayDate)}
                          fillHeight
                        />
                      );
                    })}
                  </TimelineWeeksRow>
                );
              })}
            </TimelineWeeks>
          </div>
        )}
      </div>
    </div>
    </>
  );
}
