import { useEffect, useState, type CSSProperties, type ReactNode } from "react";

import { subscribeWorkspaceDevComponentLabelsHeld } from "./workspaceMetaHeld.js";

/**
 * Dev-only frame label: no-op unless the user holds Meta+Alt. Then shows `name` at the top-left
 * of this subtree (ellipsis when long). Hover the chip to reveal the full name.
 * Wrap notable workspace primitives at their outer boundary only.
 */
export type DevComponentLayout = "fill" | "shrink" | "stretchGrid" | "root";

const wrapStyle: Record<DevComponentLayout, CSSProperties> = {
  /** Default: flex child that grows inside a column (splits, columns, grids). */
  fill: {
    position: "relative",
    display: "flex",
    flexDirection: "column",
    flex: 1,
    minHeight: 0,
    minWidth: 0,
    alignSelf: "stretch",
  },
  /** Header rows, context strips, list rows: do not steal flex grow. */
  shrink: {
    position: "relative",
    display: "flex",
    flexDirection: "column",
    flexShrink: 0,
    alignSelf: "stretch",
    width: "100%",
  },
  /**
   * Grid cell wrapper: fill the stretched grid area so inner `flex: 1` tiles match row height.
   * (Plain `shrink` leaves height content-sized, so sibling month cells stay uneven.)
   */
  stretchGrid: {
    position: "relative",
    display: "flex",
    flexDirection: "column",
    alignSelf: "stretch",
    width: "100%",
    minHeight: 0,
    height: "100%",
  },
  /** Full-viewport workspace shell (`WorkspaceLayout`). */
  root: {
    position: "relative",
    width: "100%",
    height: "100vh",
    minHeight: "100vh",
    boxSizing: "border-box",
    overflow: "hidden",
  },
};

const labelBaseStyle: CSSProperties = {
  position: "absolute",
  top: 6,
  left: 6,
  zIndex: 99999,
  fontSize: "0.65rem",
  fontFamily: "var(--workspace-editor-font)",
  fontWeight: 600,
  letterSpacing: "0.06em",
  color: "var(--workspace-accent-cyan)",
  background: "rgba(10, 10, 11, 0.94)",
  border: "1px solid rgba(34, 211, 238, 0.5)",
  borderRadius: "0.25rem",
  padding: "0.12rem 0.4rem",
  pointerEvents: "none",
  cursor: "default",
};

export function DevComponent({
  name,
  layout = "fill",
  children,
}: {
  name: string;
  layout?: DevComponentLayout;
  children: ReactNode;
}) {
  const [labelsHeld, setLabelsHeld] = useState(false);
  const [nameLabelHovered, setNameLabelHovered] = useState(false);
  useEffect(() => subscribeWorkspaceDevComponentLabelsHeld(setLabelsHeld), []);
  useEffect(() => {
    if (!labelsHeld) {
      setNameLabelHovered(false);
    }
  }, [labelsHeld]);

  const nameLabelStyle: CSSProperties = {
    ...labelBaseStyle,
    ...(nameLabelHovered
      ? {
          maxWidth: "min(92vw, max-content)",
          overflow: "visible",
          whiteSpace: "normal",
          wordBreak: "break-word",
        }
      : {
          maxWidth: "calc(100% - 12px)",
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }),
  };

  return (
    <div style={wrapStyle[layout]}>
      {children}
      {labelsHeld ? (
        <div
          style={nameLabelStyle}
          aria-hidden
          onMouseEnter={() => setNameLabelHovered(true)}
          onMouseLeave={() => setNameLabelHovered(false)}
        >
          {name}
        </div>
      ) : null}
    </div>
  );
}
