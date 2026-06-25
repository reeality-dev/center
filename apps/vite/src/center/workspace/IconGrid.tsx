import {
  type ButtonHTMLAttributes,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
} from "react";

import { DevComponent } from "./DevComponent.js";
import { useWorkspaceUiContext } from "./WorkspaceUiContext.js";

function cx(...classNames: Array<string | false | null | undefined>) {
  return classNames.filter(Boolean).join(" ");
}

/** Default file-browser tile chrome; `'subdued'` is for low-prominence panels (e.g. audio Projects list). */
export type IconGridFileBrowserTone = "default" | "subdued";

/** Tile surface for file-browser style icon grids (selection highlight). */
export function iconGridFileBrowserCellStyle(
  selected: boolean,
  tone: IconGridFileBrowserTone = "default",
): CSSProperties {
  if (tone === "subdued") {
    return {
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      gap: "0.35rem",
      padding: "0.65rem 0.4rem",
      borderRadius: "0.85rem",
      border: selected ? "1px solid rgba(63, 63, 70, 0.22)" : "1px solid transparent",
      background: selected ? "rgba(39, 39, 42, 0.3)" : "rgba(24, 24, 27, 0.36)",
      cursor: "default",
      font: "inherit",
      color: selected ? "#94949c" : "#8f8f97",
      textAlign: "center",
      minHeight: "6.5rem",
      boxSizing: "border-box",
      boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.02)",
      transition: "border-color 0.1s, background 0.1s",
      userSelect: "none",
    };
  }
  return {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "0.35rem",
    padding: "0.65rem 0.4rem",
    borderRadius: "0.85rem",
    border: selected ? "1px solid rgba(56, 189, 248, 0.85)" : "1px solid transparent",
    background: selected ? "rgba(14, 165, 233, 0.16)" : "rgba(15, 23, 42, 0.35)",
    cursor: "default",
    font: "inherit",
    color: "#e2e8f0",
    textAlign: "center",
    minHeight: "6.5rem",
    boxSizing: "border-box",
    boxShadow: selected
      ? "inset 0 1px 0 rgba(255, 255, 255, 0.07), 0 10px 22px rgba(0, 0, 0, 0.24)"
      : "inset 0 1px 0 rgba(255, 255, 255, 0.04)",
    transition: "border-color 0.1s, background 0.1s",
    userSelect: "none",
  };
}

const INSPECTOR_ICON_GRID_CELL_CLASS =
  "flex min-h-[5.9rem] min-w-0 flex-col items-center justify-start gap-1 rounded-xl border border-[var(--workspace-border)] bg-[linear-gradient(180deg,rgba(42,50,66,0.72),rgba(18,18,20,0.84))] px-1.5 py-2 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_10px_22px_rgba(0,0,0,0.22)] transition focus-visible:border-[var(--workspace-border-strong)] focus-visible:outline-none";

export type IconGridProps = Omit<HTMLAttributes<HTMLDivElement>, "style"> & {
  /** Passed to `minmax(<value>, 1fr)` for `grid-template-columns`. */
  minColumnWidth: string;
  gap?: string;
  alignContent?: CSSProperties["alignContent"];
  style?: CSSProperties;
};

/**
 * Responsive icon grid: `repeat(auto-fill, minmax(minColumnWidth, 1fr))`.
 * Use `FileBrowserIconGrid` or `InspectorIconGrid` when you want route defaults.
 */
export function IconGrid({
  minColumnWidth,
  gap = "0.55rem",
  alignContent = "start",
  style,
  className,
  ...rest
}: IconGridProps) {
  return (
    <DevComponent name="IconGrid">
      <div
        className={className}
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(auto-fill, minmax(${minColumnWidth}, 1fr))`,
          gap,
          alignContent,
          ...style,
        }}
        {...rest}
      />
    </DevComponent>
  );
}

export type WorkspaceGridProps = IconGridProps;

/** Canonical workspace grid primitive for query/grid surfaces. */
export function WorkspaceGrid(props: WorkspaceGridProps) {
  return <IconGrid {...props} />;
}

export type FileBrowserIconGridProps = Omit<IconGridProps, "minColumnWidth" | "gap"> & {
  /** Matches Center file browser: `5 + iconScale * 3` rem. Default `1`. */
  iconScale?: number;
  gap?: string;
  minColumnWidth?: string;
};

/** File browser defaults: column width from `iconScale`, `0.55rem` gap. */
export function FileBrowserIconGrid({
  iconScale,
  minColumnWidth,
  gap = "0.55rem",
  alignContent = "start",
  ...rest
}: FileBrowserIconGridProps) {
  const workspaceUi = useWorkspaceUiContext();
  const resolvedIconScale = iconScale ?? workspaceUi?.thumbnailSize?.value ?? 1;
  const column = minColumnWidth ?? `${5 + resolvedIconScale * 3}rem`;
  return (
    <WorkspaceGrid minColumnWidth={column} gap={gap} alignContent={alignContent} {...rest} />
  );
}

export type InspectorIconGridProps = Omit<IconGridProps, "minColumnWidth" | "gap"> & {
  minColumnWidth?: string;
  gap?: string;
};

/** Inspector rail: compact tiles (`4.75rem` min column, `0.375rem` gap). */
export function InspectorIconGrid({
  minColumnWidth = "4.75rem",
  gap = "0.375rem",
  alignContent = "start",
  ...rest
}: InspectorIconGridProps) {
  return (
    <WorkspaceGrid minColumnWidth={minColumnWidth} gap={gap} alignContent={alignContent} {...rest} />
  );
}

export type IconGridFileBrowserCellProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "style"
> & {
  variant: "fileBrowser";
  selected: boolean;
  fileBrowserTone?: IconGridFileBrowserTone;
  style?: CSSProperties;
};

export type IconGridInspectorCellProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant: "inspector";
};

export type IconGridCellProps = IconGridFileBrowserCellProps | IconGridInspectorCellProps;

export function IconGridCell(props: IconGridCellProps) {
  if (props.variant === "fileBrowser") {
    const { variant, selected, style, type = "button", fileBrowserTone = "default", ...rest } = props;
    return (
      <button
        type={type}
        style={{ ...iconGridFileBrowserCellStyle(selected, fileBrowserTone), ...style }}
        {...rest}
      />
    );
  }
  const { variant, className, type = "button", ...rest } = props;
  return (
    <button
      type={type}
      className={cx(INSPECTOR_ICON_GRID_CELL_CLASS, className)}
      {...rest}
    />
  );
}

export type WorkspaceGridItemProps = IconGridCellProps;

/** Canonical workspace grid item primitive. */
export function WorkspaceGridItem(props: WorkspaceGridItemProps) {
  return <IconGridCell {...props} />;
}

export type WorkspaceGroupedGridSection<TItem> = {
  id: string;
  title: ReactNode;
  description?: ReactNode;
  items: TItem[];
};

export type WorkspaceGroupedGridProps<
  TItem,
  TSection extends WorkspaceGroupedGridSection<TItem> = WorkspaceGroupedGridSection<TItem>,
> = {
  sections: TSection[];
  renderGrid: (items: TItem[], section: TSection) => ReactNode;
  empty?: ReactNode;
  gap?: CSSProperties["gap"];
  sectionGap?: CSSProperties["gap"];
  style?: CSSProperties;
  sectionStyle?: CSSProperties;
  titleStyle?: CSSProperties;
  descriptionStyle?: CSSProperties;
  onWheelCapture?: HTMLAttributes<HTMLDivElement>["onWheelCapture"];
};

/** Canonical grouped grid primitive for query output with sections. */
export function WorkspaceGroupedGrid<
  TItem,
  TSection extends WorkspaceGroupedGridSection<TItem> = WorkspaceGroupedGridSection<TItem>,
>({
  sections,
  renderGrid,
  empty = null,
  gap = "0.85rem",
  sectionGap = "0.5rem",
  style,
  sectionStyle,
  titleStyle,
  descriptionStyle,
  onWheelCapture,
}: WorkspaceGroupedGridProps<TItem, TSection>) {
  if (sections.length === 0) {
    return <>{empty}</>;
  }
  return (
    <DevComponent name="WorkspaceGroupedGrid">
      <div
        style={{
          display: "grid",
          gap,
          minWidth: 0,
          ...style,
        }}
        onWheelCapture={onWheelCapture}
      >
        {sections.map((section) => (
          <section key={section.id} style={{ display: "grid", gap: sectionGap, minWidth: 0, ...sectionStyle }}>
            <div style={{ minWidth: 0, display: "grid", gap: "0.15rem" }}>
              <h3
                style={{
                  minWidth: 0,
                  margin: 0,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  color: "var(--workspace-text-soft)",
                  fontSize: "0.76rem",
                  fontWeight: 700,
                  ...titleStyle,
                }}
              >
                {section.title}
              </h3>
              {section.description ? (
                <p
                  style={{
                    margin: 0,
                    color: "var(--workspace-text-subtle)",
                    fontSize: "0.7rem",
                    ...descriptionStyle,
                  }}
                >
                  {section.description}
                </p>
              ) : null}
            </div>
            {renderGrid(section.items, section)}
          </section>
        ))}
      </div>
    </DevComponent>
  );
}

export type InspectorIconGridCellProps = Omit<IconGridInspectorCellProps, "variant">;

export function InspectorIconGridCell({ className, ...rest }: InspectorIconGridCellProps) {
  return <IconGridCell variant="inspector" className={className} {...rest} />;
}
