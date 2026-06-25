import {
  type ButtonHTMLAttributes,
  type CSSProperties,
  type ReactNode,
} from "react";
import { FiFile, FiFileText, FiLink } from "react-icons/fi";

import {
  WorkspaceFile,
  type WorkspaceFileProps,
  WORKSPACE_ENTITY_FOCUS_RING_CLASS,
  workspaceEntityBaseStyle,
} from "./WorkspaceFile.js";

function cn(...classNames: Array<string | false | null | undefined>) {
  return classNames.filter(Boolean).join(" ");
}

/** Matches `WorkspaceFileTileVisual` default tile width at `iconScale` 0.72. */
const LEADING_BOX: CSSProperties = {
  width: "2.16rem",
  height: "2.16rem",
  borderRadius: "0.3rem",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
  background: "rgba(15, 23, 42, 0.5)",
};

const ICON_COLOR = "#94a3b8";

export type WorkspaceEntityNonFileProps = {
  kind: "document" | "link" | "custom";
  title: string;
  subtitle?: string;
  onOpen: () => void;
  /** Overrides default icon for `document` / `link`; for `custom`, used when set (otherwise a generic file icon). */
  leading?: ReactNode;
  /** When set, renders a plain link (still keyboard-focusable; `onOpen` runs on click). */
  href?: string;
  labelSize?: string;
  metaSize?: string;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type" | "children">;

export type WorkspaceEntityProps = { kind: "file" } & WorkspaceFileProps | WorkspaceEntityNonFileProps;

function defaultLeadingForKind(kind: "document" | "link" | "custom", leading: ReactNode | undefined): ReactNode {
  if (leading !== undefined) {
    return leading;
  }
  if (kind === "link") {
    return <FiLink size={14} color={ICON_COLOR} aria-hidden />;
  }
  if (kind === "document") {
    return <FiFileText size={14} color={ICON_COLOR} aria-hidden />;
  }
  return <FiFile size={14} color={ICON_COLOR} aria-hidden />;
}

function WorkspaceEntityNonFile({
  kind,
  title,
  subtitle,
  onOpen,
  leading,
  href,
  labelSize = "0.72rem",
  metaSize = "0.68rem",
  className,
  style,
  onKeyDown,
  onClick,
  "aria-label": ariaLabel,
  id,
  ...rest
}: WorkspaceEntityNonFileProps) {
  const shellStyle: CSSProperties = {
    ...workspaceEntityBaseStyle(),
    ...style,
  };
  const textCol: CSSProperties = {
    display: "flex",
    flexDirection: "column",
    gap: "0.1rem",
    minWidth: 0,
    flex: "1 1 6rem",
  };
  const labelStyle: CSSProperties = {
    fontSize: labelSize,
    lineHeight: 1.25,
    wordBreak: "break-word",
    maxWidth: "14rem",
  };
  const metaStyle: CSSProperties = {
    fontSize: metaSize,
    color: "var(--workspace-text-muted, #64748b)",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    maxWidth: "14rem",
  };

  const leadingNode = (
    <span style={LEADING_BOX} aria-hidden>
      {defaultLeadingForKind(kind, leading)}
    </span>
  );
  const text = (
    <span style={textCol}>
      <span style={labelStyle} title={title}>
        {title}
      </span>
      {subtitle ? (
        <span style={metaStyle} title={subtitle}>
          {subtitle}
        </span>
      ) : null}
    </span>
  );

  const body = (
    <>
      {leadingNode}
      {text}
    </>
  );

  if (href) {
    return (
      <a
        id={id}
        href={href}
        className={cn(WORKSPACE_ENTITY_FOCUS_RING_CLASS, className)}
        style={{ ...shellStyle, textDecoration: "none" }}
        onClick={(e) => {
          onOpen();
          onClick?.(e);
        }}
        aria-label={ariaLabel ?? title}
      >
        {body}
      </a>
    );
  }

  return (
    <button
      id={id}
      type="button"
      className={cn(WORKSPACE_ENTITY_FOCUS_RING_CLASS, className)}
      style={shellStyle}
      onClick={(e) => {
        onClick?.(e);
        if (!e.defaultPrevented) {
          onOpen();
        }
      }}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (e.defaultPrevented) {
          return;
        }
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen();
        }
      }}
      aria-label={ariaLabel ?? title}
      {...rest}
    >
      {body}
    </button>
  );
}

/**
 * Compact row/cell for built-in workspace entities: file (see `WorkspaceFile`), shared documents, links, or custom leading content.
 */
export function WorkspaceEntity(props: WorkspaceEntityProps) {
  if (props.kind === "file") {
    const { kind: _k, ...fileProps } = props;
    return <WorkspaceFile {...fileProps} />;
  }
  return <WorkspaceEntityNonFile {...props} />;
}
