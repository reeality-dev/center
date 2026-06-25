import { WorkspaceButton } from "@/core/components/Button.js";
import { type MouseEvent, type ReactNode } from "react";

import { DevComponent } from "./DevComponent.js";
import { WorkspaceCard } from "./WorkspaceUiPrimitives.js";
import { workspaceSelectionModifierIntent } from "./workspaceMetaHeld.js";

/** Fractional zoom within the current timeline tier (compact → large). Always 0–1. */
export type TimelineZoomLevel = number;

/** 0 = year milestones, 1 = month calendar, 2 = week detail */
export type TimelineViewMode = 0 | 1 | 2;

/**
 * One slider on [0, 3]: [0, 1) = year; [1, 3) = month (detail zoom = (z-1)/2 over that span); 3 = week (max only).
 */
export const TIMELINE_ZOOM_MIN = 0;
export const TIMELINE_ZOOM_MAX = 3;

const DETAIL_ZOOM_MIN = 0;
const DETAIL_ZOOM_MAX = 1;

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function splitUnifiedTimelineZoom(z: number): {
  viewMode: TimelineViewMode;
  detailZoom: TimelineZoomLevel;
} {
  const clamped = Math.min(TIMELINE_ZOOM_MAX, Math.max(TIMELINE_ZOOM_MIN, z));
  if (clamped >= TIMELINE_ZOOM_MAX) {
    return { viewMode: 2, detailZoom: DETAIL_ZOOM_MAX };
  }
  if (clamped < 1) {
    return {
      viewMode: 0,
      detailZoom: Math.min(DETAIL_ZOOM_MAX, Math.max(DETAIL_ZOOM_MIN, clamped)),
    };
  }
  const monthSpan = TIMELINE_ZOOM_MAX - 1;
  return {
    viewMode: 1,
    detailZoom: Math.min(
      DETAIL_ZOOM_MAX,
      Math.max(DETAIL_ZOOM_MIN, (clamped - 1) / monthSpan),
    ),
  };
}

export function clampDetailZoom(z: number): number {
  return Math.min(DETAIL_ZOOM_MAX, Math.max(DETAIL_ZOOM_MIN, z));
}

const weekdayLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const timelineFriendlyCardShadow =
  "inset 0 1px 0 rgba(255, 255, 255, 0.07), 0 16px 34px rgba(0, 0, 0, 0.26)";
const timelineFriendlySelectedShadow =
  "inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 0 0 2px rgba(34, 211, 238, 0.08), 0 18px 38px rgba(0, 0, 0, 0.28)";

function weekdayShortMonFirst(day: Date): string {
  return weekdayLabels[(day.getDay() + 6) % 7];
}

export type TimelineDocumentItem = {
  id: string;
  title: string;
  timeLabel: string;
  preview: string;
};

export type TimelineYearsProps = {
  /** Fractional density within the year tier (0–1). */
  zoom: TimelineZoomLevel;
  children: ReactNode;
};

/** Outer auto-fill grid for year sections. */
export function TimelineYears({ zoom, children }: TimelineYearsProps) {
  const z = clampDetailZoom(zoom);
  const cardMinW = lerp(280, 460, z);
  const outerGap = `${lerp(1.05, 1.85, z)}rem`;
  return (
    <DevComponent name="TimelineYears">
      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${cardMinW}px), 1fr))`,
          gap: outerGap,
          alignContent: "start",
          width: "100%",
        }}
      >
        {children}
      </div>
    </DevComponent>
  );
}

export type TimelineYearsSectionProps = {
  zoom: TimelineZoomLevel;
  year: number;
  isFocusYear: boolean;
  focusAnchor?: boolean;
  children: ReactNode;
};

/** One year card: title + month grid area. */
export function TimelineYearsSection({
  zoom,
  year,
  isFocusYear,
  focusAnchor,
  children,
}: TimelineYearsSectionProps) {
  const z = clampDetailZoom(zoom);
  const sectionPad = `${lerp(0.85, 1.35, z)}rem`;
  const sectionGap = `${lerp(0.7, 1.1, z)}rem`;
  const sectionHeight = `min(${lerp(26, 44, z)}vh, ${lerp(240, 480, z)}px)`;
  const yearTitle = `${lerp(1.35, 2.15, z)}rem`;
  return (
    <DevComponent name="TimelineYearsSection" layout="stretchGrid">
      <WorkspaceCard
        data-timeline-focus-anchor={focusAnchor ? true : undefined}
        border={
          isFocusYear
            ? "1px solid rgba(34, 211, 238, 0.42)"
            : "1px solid rgba(148, 163, 184, 0.22)"
        }
        borderRadius="1.15rem"
        background="linear-gradient(180deg, rgba(24, 31, 44, 0.82), rgba(15, 23, 42, 0.58))"
        boxShadow={isFocusYear ? timelineFriendlySelectedShadow : timelineFriendlyCardShadow}
        style={{
        padding: `${sectionPad} ${sectionPad} calc(${sectionPad} + 0.1rem)`,
        display: "flex",
        flexDirection: "column",
        gap: sectionGap,
        height: sectionHeight,
        minHeight: sectionHeight,
      }}
    >
      <h2 style={{ margin: 0, fontSize: yearTitle, fontWeight: 800, color: "#f1f5f9" }}>{year}</h2>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
          gap: `${lerp(0.38, 0.75, z)}rem`,
          flex: 1,
          minHeight: 0,
          alignItems: "stretch",
        }}
      >
        {children}
      </div>
    </WorkspaceCard>
    </DevComponent>
  );
}

export type TimelineYearsCellProps = {
  zoom: TimelineZoomLevel;
  monthLabelShort: string;
  count: number;
  /** First two doc titles for the tile; `totalDocCount` controls the "+N more" hint. */
  docPreview: { id: string; title: string }[];
  totalDocCount: number;
  selectedDocId: string | null;
  hasSelectedDoc: boolean;
  focusMonthTile: boolean;
  monthSelected: boolean;
  onMonthClickToggle: (event: MouseEvent<HTMLDivElement>) => void;
  onDocSelect: (id: string) => void;
  onDocOpen: (id: string) => void;
};

export type TimelineYearsListItemProps = {
  zoom: TimelineZoomLevel;
  docId: string;
  title: string;
  selected: boolean;
  onSelect: () => void;
  onOpen: () => void;
};

/** Single document row in a year month tile (title-only, ellipsis). */
export function TimelineYearsListItem({
  zoom,
  docId,
  title,
  selected,
  onSelect,
  onOpen,
}: TimelineYearsListItemProps) {
  const z = clampDetailZoom(zoom);
  const docTitle = `${lerp(0.62, 0.78, z)}rem`;
  const rowMinH = `${lerp(1.45, 1.85, z)}rem`;
  return (
    <DevComponent name="TimelineYearsListItem" layout="shrink">
      <WorkspaceButton
        appearance="custom"
        type="button"
        data-timeline-doc={docId}
      onClick={(event) => {
        event.stopPropagation();
        onSelect();
      }}
      onDoubleClick={(e) => {
        e.preventDefault();
        onOpen();
      }}
      style={{
        border: selected ? "1px solid rgba(34, 211, 238, 0.55)" : "none",
        borderRadius: "999px",
        background: selected ? "rgba(34, 211, 238, 0.15)" : "transparent",
        padding: selected ? "0.15rem 0.38rem" : "0 0.1rem",
        margin: 0,
        textAlign: "left",
        cursor: "pointer",
        fontSize: docTitle,
        color: "#cbd5e1",
        lineHeight: 1.25,
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
        flexShrink: 0,
        minHeight: rowMinH,
        alignSelf: "stretch",
        width: "100%",
        boxSizing: "border-box",
      }}
      >
        {title}
      </WorkspaceButton>
    </DevComponent>
  );
}

/** One month tile inside the year overview grid. */
export function TimelineYearsCell({
  zoom,
  monthLabelShort,
  count,
  docPreview,
  totalDocCount,
  selectedDocId,
  hasSelectedDoc,
  focusMonthTile,
  monthSelected,
  onMonthClickToggle,
  onDocSelect,
  onDocOpen,
}: TimelineYearsCellProps) {
  const z = clampDetailZoom(zoom);
  const monthPad = `${lerp(0.45, 0.75, z)}rem`;
  const monthMaxH = `${lerp(9, 14, z)}rem`;
  const labelSm = `${lerp(0.62, 0.8, z)}rem`;
  const countSize = `${lerp(1.05, 1.55, z)}rem`;
  const moreHint = `${lerp(0.58, 0.72, z)}rem`;
  const gapSm = `${lerp(0.12, 0.28, z)}rem`;
  return (
    <DevComponent name="TimelineYearsCell" layout="stretchGrid">
      <WorkspaceCard
        onClick={onMonthClickToggle}
        border={
          monthSelected || hasSelectedDoc || focusMonthTile
            ? "1px solid rgba(34, 211, 238, 0.45)"
            : "1px solid rgba(148, 163, 184, 0.2)"
        }
        borderRadius="0.95rem"
        background={
          monthSelected || hasSelectedDoc
            ? "linear-gradient(180deg, rgba(34, 211, 238, 0.14), rgba(30, 41, 59, 0.58))"
            : "linear-gradient(180deg, rgba(42, 50, 66, 0.68), rgba(30, 41, 59, 0.48))"
        }
        style={{
        padding: monthPad,
        display: "flex",
        flexDirection: "column",
        gap: gapSm,
        flex: 1,
        minHeight: 0,
        alignSelf: "stretch",
        maxHeight: monthMaxH,
        overflow: "hidden",
        boxShadow:
          monthSelected || hasSelectedDoc || focusMonthTile
            ? timelineFriendlySelectedShadow
            : timelineFriendlyCardShadow,
      }}
    >
      <div style={{ flexShrink: 0 }}>
        <div
          style={{
            fontSize: labelSm,
            fontWeight: 700,
            color: "#94a3b8",
            textTransform: "none",
          }}
        >
          {monthLabelShort}
        </div>
        <div
          style={{
            fontSize: countSize,
            fontWeight: 800,
            color: count > 0 ? "var(--workspace-accent-cyan)" : "var(--workspace-text-subtle)",
            marginTop: gapSm,
          }}
        >
          {count}
        </div>
      </div>
      <div
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
          gap: `${lerp(0.08, 0.2, z)}rem`,
        }}
      >
        {docPreview.map((d) => (
          <TimelineYearsListItem
            key={d.id}
            zoom={zoom}
            docId={d.id}
            title={d.title}
            selected={d.id === selectedDocId}
            onSelect={() => onDocSelect(d.id)}
            onOpen={() => onDocOpen(d.id)}
          />
        ))}
        {totalDocCount > 2 ? (
          <div style={{ fontSize: moreHint, color: "#64748b" }}>+{totalDocCount - 2} more</div>
        ) : null}
      </div>
    </WorkspaceCard>
    </DevComponent>
  );
}

export type TimelineMonthsProps = {
  zoom: TimelineZoomLevel;
  weekdayLabelsRow?: typeof weekdayLabels;
  children: ReactNode;
  /**
   * Number of day rows (children / 7). When set, rows use equal `1fr` height to fill the parent
   * (parent should be a flex child with a bounded height).
   */
  dayRowCount?: number;
};

/** Month calendar: optional weekday header + cell grid (7 columns). */
export function TimelineMonths({
  zoom,
  weekdayLabelsRow = weekdayLabels,
  children,
  dayRowCount,
}: TimelineMonthsProps) {
  const z = clampDetailZoom(zoom);
  const gridGap = `${lerp(0.45, 0.82, z)}rem`;
  const headerFs = `${lerp(0.65, 0.82, z)}rem`;
  const rows =
    typeof dayRowCount === "number" && dayRowCount > 0
      ? (`auto repeat(${dayRowCount}, minmax(0, 1fr))` as const)
      : undefined;
  return (
    <DevComponent name="TimelineMonths">
      <div
        style={{
          width: "100%",
          flex: dayRowCount != null ? 1 : undefined,
          minHeight: dayRowCount != null ? 0 : undefined,
          display: "flex",
          flexDirection: "column",
          gap: `${lerp(0.55, 0.95, z)}rem`,
        }}
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
            gridTemplateRows: rows,
            gap: gridGap,
            width: "100%",
            alignItems: "stretch",
            flex: dayRowCount != null ? 1 : undefined,
            minHeight: dayRowCount != null ? 0 : undefined,
          }}
        >
          {weekdayLabelsRow.map((w) => (
            <div
              key={w}
              style={{
                textAlign: "center",
                fontSize: headerFs,
                fontWeight: 700,
                color: "#64748b",
                padding: `${lerp(0.15, 0.35, z)}rem 0`,
              }}
            >
              {w}
            </div>
          ))}
          {children}
        </div>
      </div>
    </DevComponent>
  );
}

export type TimelineMonthsCellProps = {
  zoom: TimelineZoomLevel;
  day: Date | null;
  docs: TimelineDocumentItem[];
  inFocusMonth: boolean;
  anchorDay: boolean;
  dateSelected: boolean;
  /** Today, when that day falls in the focused calendar month (matches prior `sameDay` + focus month behavior). */
  highlightToday: boolean;
  selectedDocId: string | null;
  onToggleDateSelection: (day: Date, event: MouseEvent<HTMLElement>) => void;
  onDocSelect: (id: string) => void;
  onDocOpen: (id: string) => void;
  widgetSlot?: ReactNode;
  /** Fill vertically in a `1fr` calendar row (no max-height cap on the cell). */
  fillHeight?: boolean;
};

export type TimelineMonthsListItemProps = {
  zoom: TimelineZoomLevel;
  doc: TimelineDocumentItem;
  selected: boolean;
  onSelect: () => void;
  onOpen: () => void;
};

/** Single document row in a month calendar day cell (time + title, line-clamp). */
export function TimelineMonthsListItem({
  zoom,
  doc,
  selected,
  onSelect,
  onOpen,
}: TimelineMonthsListItemProps) {
  const z = clampDetailZoom(zoom);
  const docFs = `${lerp(0.6, 0.8, z)}rem`;
  const docPadY = `${lerp(0.14, 0.32, z)}rem`;
  const docPadX = `${lerp(0.2, 0.45, z)}rem`;
  const lineClamp = Math.max(2, Math.round(lerp(2, 4, z)));
  const rowMinH = `${lerp(2.35, 3.1, z)}rem`;
  return (
    <DevComponent name="TimelineMonthsListItem" layout="shrink">
      <WorkspaceButton
        appearance="custom"
        type="button"
        data-timeline-doc={doc.id}
      onClick={(event) => {
        event.stopPropagation();
        onSelect();
      }}
      onDoubleClick={(e) => {
        e.preventDefault();
        onOpen();
      }}
      style={{
        border: selected ? "1px solid rgba(34, 211, 238, 0.55)" : "none",
        background: selected
          ? "linear-gradient(180deg, rgba(34, 211, 238, 0.16), rgba(51, 65, 85, 0.72))"
          : "linear-gradient(180deg, rgba(72, 86, 108, 0.72), rgba(51, 65, 85, 0.62))",
        borderRadius: "0.75rem",
        padding: `${docPadY} ${docPadX}`,
        cursor: "pointer",
        textAlign: "left",
        fontSize: docFs,
        color: "#e2e8f0",
        lineHeight: 1.25,
        overflow: "hidden",
        display: "-webkit-box",
        WebkitLineClamp: lineClamp,
        WebkitBoxOrient: "vertical",
        flexShrink: 0,
        minHeight: rowMinH,
        alignSelf: "stretch",
        width: "100%",
        boxSizing: "border-box",
        boxShadow: selected ? "0 0 0 2px rgba(34, 211, 238, 0.06)" : "inset 0 1px 0 rgba(255, 255, 255, 0.05)",
      }}
      >
        <span style={{ color: "#64748b", marginRight: "0.25rem" }}>{doc.timeLabel}</span>
        {doc.title}
      </WorkspaceButton>
    </DevComponent>
  );
}

/** One day cell in the month calendar. */
export function TimelineMonthsCell({
  zoom,
  day,
  docs,
  inFocusMonth,
  anchorDay,
  dateSelected,
  highlightToday,
  selectedDocId,
  onToggleDateSelection,
  onDocSelect,
  onDocOpen,
  widgetSlot,
  fillHeight,
}: TimelineMonthsCellProps) {
  const z = clampDetailZoom(zoom);
  const cellMaxH = `${lerp(11, 17, z)}rem`;
  const cellPad = `${lerp(0.45, 0.75, z)}rem`;
  const cellGap = `${lerp(0.22, 0.42, z)}rem`;
  const dayNumFs = `${lerp(0.68, 0.98, z)}rem`;
  const weekdayFs = `${lerp(0.55, 0.78, z)}rem`;
  const emptyFs = `${lerp(0.65, 0.82, z)}rem`;

  return (
    <DevComponent name="TimelineMonthsCell" layout="shrink">
      <WorkspaceCard
        data-timeline-focus-anchor={anchorDay ? true : undefined}
        onClick={(event) => {
          if (!day) {
            return;
          }
          if (workspaceSelectionModifierIntent(event).hasModifier) {
            event.preventDefault();
          }
          onToggleDateSelection(day, event);
        }}
        border={
          dateSelected
            ? "1px solid rgba(34, 211, 238, 0.68)"
            : inFocusMonth
              ? "1px solid rgba(148, 163, 184, 0.28)"
              : "1px solid rgba(148, 163, 184, 0.12)"
        }
        borderRadius="1rem"
        background={
          day != null && highlightToday
            ? "linear-gradient(180deg, rgba(34, 211, 238, 0.14), rgba(15, 23, 42, 0.5))"
            : dateSelected
              ? "linear-gradient(180deg, rgba(34, 211, 238, 0.16), rgba(30, 41, 59, 0.56))"
              : "linear-gradient(180deg, rgba(24, 31, 44, 0.72), rgba(15, 23, 42, 0.48))"
        }
        style={{
        minHeight: 0,
        maxHeight: fillHeight ? undefined : cellMaxH,
        padding: cellPad,
        display: "flex",
        flexDirection: "column",
        gap: cellGap,
        overflow: "hidden",
        height: "100%",
        alignSelf: "stretch",
        boxShadow: dateSelected || highlightToday ? timelineFriendlySelectedShadow : timelineFriendlyCardShadow,
      }}
    >
      <div style={{ flexShrink: 0 }}>
        {day ? (
          <div
            style={{
              display: "flex",
              alignItems: "baseline",
              flexWrap: "wrap",
              gap: `${lerp(0.2, 0.4, z)}rem`,
            }}
          >
            <span style={{ fontSize: weekdayFs, fontWeight: 600, color: "#64748b" }}>
              {weekdayShortMonFirst(day)}
            </span>
            <span style={{ fontSize: dayNumFs, fontWeight: 700, color: "#94a3b8" }}>{day.getDate()}</span>
          </div>
        ) : (
          <div style={{ fontSize: emptyFs, color: "#475569" }}>·</div>
        )}
        {widgetSlot ? <div style={{ minWidth: 0, marginTop: day ? cellGap : 0 }}>{widgetSlot}</div> : null}
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: `${lerp(0.08, 0.22, z)}rem`,
          overflowY: "auto",
          flex: 1,
          minHeight: 0,
        }}
      >
        {docs.map((d) => (
          <TimelineMonthsListItem
            key={d.id}
            zoom={zoom}
            doc={d}
            selected={d.id === selectedDocId}
            onSelect={() => onDocSelect(d.id)}
            onOpen={() => onDocOpen(d.id)}
          />
        ))}
      </div>
    </WorkspaceCard>
    </DevComponent>
  );
}

export type TimelineWeeksProps = {
  zoom: TimelineZoomLevel;
  children: ReactNode;
  /** Stretch to fill a flex parent so week day columns can use the full viewport height. */
  fillHeight?: boolean;
};

/** Vertical stack of week rows (ISO weeks, newest first or custom order). */
export function TimelineWeeks({ zoom, children, fillHeight }: TimelineWeeksProps) {
  const z = clampDetailZoom(zoom);
  const rowGap = `${lerp(1, 1.75, z)}rem`;
  return (
    <DevComponent name="TimelineWeeks">
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: rowGap,
          width: "100%",
          flex: fillHeight ? 1 : undefined,
          minHeight: fillHeight ? 0 : undefined,
        }}
      >
        {children}
      </div>
    </DevComponent>
  );
}

export type TimelineWeeksRowProps = {
  zoom: TimelineZoomLevel;
  weekLabel: string;
  isFocusWeek: boolean;
  focusAnchor?: boolean;
  children: ReactNode;
  fillHeight?: boolean;
};

/** One bordered ISO week block (title + 7-column day grid). */
export function TimelineWeeksRow({
  zoom,
  weekLabel,
  isFocusWeek,
  focusAnchor,
  children,
  fillHeight,
}: TimelineWeeksRowProps) {
  const z = clampDetailZoom(zoom);
  const rowPad = `${lerp(0.8, 1.35, z)}rem`;
  const rowPadB = `${lerp(0.9, 1.45, z)}rem`;
  const weekTitleFs = `${lerp(0.72, 0.95, z)}rem`;
  const weekTitleMb = `${lerp(0.35, 0.65, z)}rem`;
  const gridGap = `${lerp(0.45, 0.9, z)}rem`;
  return (
    <DevComponent name="TimelineWeeksRow" layout={fillHeight ? "fill" : "shrink"}>
      <WorkspaceCard
        data-timeline-focus-anchor={focusAnchor ? true : undefined}
        border={isFocusWeek ? "1px solid rgba(34, 211, 238, 0.45)" : "1px solid rgba(148, 163, 184, 0.2)"}
        borderRadius="1.15rem"
        background="linear-gradient(180deg, rgba(24, 31, 44, 0.82), rgba(15, 23, 42, 0.58))"
        style={{
          padding: `${rowPad} ${rowPad} ${rowPadB}`,
          flex: fillHeight ? 1 : undefined,
          minHeight: fillHeight ? 0 : undefined,
          display: fillHeight ? "flex" : undefined,
          flexDirection: fillHeight ? "column" : undefined,
          boxShadow: isFocusWeek ? timelineFriendlySelectedShadow : timelineFriendlyCardShadow,
        }}
      >
        <div style={{ marginBottom: weekTitleMb, fontSize: weekTitleFs, fontWeight: 700, color: "#cbd5e1" }}>
          {weekLabel}
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
            gridTemplateRows: fillHeight ? "minmax(0, 1fr)" : undefined,
            gap: gridGap,
            width: "100%",
            alignItems: "stretch",
            flex: fillHeight ? 1 : undefined,
            minHeight: fillHeight ? 0 : undefined,
          }}
        >
          {children}
        </div>
      </WorkspaceCard>
    </DevComponent>
  );
}

export type TimelineWeeksCellProps = {
  zoom: TimelineZoomLevel;
  dayLabel: string;
  dayDate: Date;
  docs: TimelineDocumentItem[];
  dateSelected: boolean;
  isToday: boolean;
  selectedDocId: string | null;
  onToggleDateSelection: (day: Date, event: MouseEvent<HTMLElement>) => void;
  onDocSelect: (id: string) => void;
  onDocOpen: (id: string) => void;
  widgetSlot?: ReactNode;
  fillHeight?: boolean;
};

export type TimelineWeeksListItemProps = {
  zoom: TimelineZoomLevel;
  doc: TimelineDocumentItem;
  selected: boolean;
  onSelect: () => void;
  onOpen: () => void;
};

/** Single document card in a week day column (time, title, optional preview). */
export function TimelineWeeksListItem({
  zoom,
  doc,
  selected,
  onSelect,
  onOpen,
}: TimelineWeeksListItemProps) {
  const z = clampDetailZoom(zoom);
  const timeFs = `${lerp(0.62, 0.8, z)}rem`;
  const titleFs = `${lerp(0.74, 0.98, z)}rem`;
  const previewFs = `${lerp(0.62, 0.82, z)}rem`;
  const btnPad = `${lerp(0.32, 0.62, z)}rem`;
  const btnGap = `${lerp(0.15, 0.38, z)}rem`;
  const previewLines = Math.max(1, Math.round(lerp(1, 4, z)));
  const rowMinH = `${lerp(3.25, 5.5, z)}rem`;
  return (
    <DevComponent name="TimelineWeeksListItem" layout="shrink">
      <WorkspaceButton
        appearance="custom"
        type="button"
        data-timeline-doc={doc.id}
      onClick={(event) => {
        event.stopPropagation();
        onSelect();
      }}
      onDoubleClick={(e) => {
        e.preventDefault();
        onOpen();
      }}
      style={{
        border: selected ? "1px solid rgba(34, 211, 238, 0.55)" : "none",
        background: selected
          ? "linear-gradient(180deg, rgba(34, 211, 238, 0.16), rgba(51, 65, 85, 0.76))"
          : "linear-gradient(180deg, rgba(72, 86, 108, 0.78), rgba(51, 65, 85, 0.68))",
        borderRadius: "0.85rem",
        padding: btnPad,
        cursor: "pointer",
        textAlign: "left",
        display: "flex",
        flexDirection: "column",
        gap: btnGap,
        minWidth: 0,
        flexShrink: 0,
        minHeight: rowMinH,
        alignSelf: "stretch",
        width: "100%",
        boxSizing: "border-box",
        boxShadow: selected ? "0 0 0 2px rgba(34, 211, 238, 0.06)" : "inset 0 1px 0 rgba(255, 255, 255, 0.05)",
      }}
    >
      <div style={{ fontSize: timeFs, color: "#64748b" }}>{doc.timeLabel}</div>
      <div style={{ fontSize: titleFs, fontWeight: 600, color: "#f1f5f9", lineHeight: 1.3 }}>
        {doc.title}
      </div>
        {doc.preview ? (
          <div
            style={{
              fontSize: previewFs,
              color: "#94a3b8",
              lineHeight: 1.35,
              overflow: "hidden",
              display: "-webkit-box",
              WebkitLineClamp: previewLines,
              WebkitBoxOrient: "vertical",
            }}
          >
            {doc.preview}
          </div>
        ) : null}
      </WorkspaceButton>
    </DevComponent>
  );
}

/** One day column inside a week row. */
export function TimelineWeeksCell({
  zoom,
  dayLabel,
  dayDate,
  docs,
  dateSelected,
  isToday,
  selectedDocId,
  onToggleDateSelection,
  onDocSelect,
  onDocOpen,
  widgetSlot,
  fillHeight,
}: TimelineWeeksCellProps) {
  const z = clampDetailZoom(zoom);
  const dayPad = `${lerp(0.45, 0.8, z)}rem`;
  const dayGap = `${lerp(0.28, 0.55, z)}rem`;
  const dayHeaderFs = `${lerp(0.65, 0.84, z)}rem`;
  const listGap = `${lerp(0.2, 0.45, z)}rem`;
  const columnMaxH = `${lerp(13, 22, z)}rem`;

  return (
    <DevComponent name="TimelineWeeksCell" layout="shrink">
      <WorkspaceCard
        onClick={(event) => {
          if (workspaceSelectionModifierIntent(event).hasModifier) {
            event.preventDefault();
          }
          onToggleDateSelection(dayDate, event);
        }}
        border={dateSelected ? "1px solid rgba(34, 211, 238, 0.68)" : "1px solid rgba(148, 163, 184, 0.18)"}
        borderRadius="1rem"
        background={
          isToday
            ? "linear-gradient(180deg, rgba(34, 211, 238, 0.13), rgba(30, 41, 59, 0.5))"
            : dateSelected
              ? "linear-gradient(180deg, rgba(34, 211, 238, 0.16), rgba(30, 41, 59, 0.56))"
              : "linear-gradient(180deg, rgba(42, 50, 66, 0.68), rgba(30, 41, 59, 0.46))"
        }
        style={{
        padding: dayPad,
        display: "flex",
        flexDirection: "column",
        gap: dayGap,
        minHeight: 0,
        minWidth: 0,
        height: "100%",
        maxHeight: fillHeight ? undefined : columnMaxH,
        overflow: "hidden",
        alignSelf: "stretch",
        boxShadow: dateSelected || isToday ? timelineFriendlySelectedShadow : timelineFriendlyCardShadow,
      }}
    >
      <div style={{ flexShrink: 0 }}>
        <div style={{ fontSize: dayHeaderFs, fontWeight: 700, color: "#94a3b8" }}>{dayLabel}</div>
        {widgetSlot ? <div style={{ minWidth: 0, marginTop: dayGap }}>{widgetSlot}</div> : null}
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: listGap,
          overflowY: "auto",
          flex: 1,
          minHeight: 0,
        }}
      >
        {docs.map((d) => (
          <TimelineWeeksListItem
            key={d.id}
            zoom={zoom}
            doc={d}
            selected={d.id === selectedDocId}
            onSelect={() => onDocSelect(d.id)}
            onOpen={() => onDocOpen(d.id)}
          />
        ))}
      </div>
    </WorkspaceCard>
    </DevComponent>
  );
}
