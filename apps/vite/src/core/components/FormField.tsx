import {
  forwardRef,
  useState,
  type CSSProperties,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";

import { useCenterUIFormFieldStyles } from "@/center/workspace/CenterUIContext.js";

function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

const labelStyle: CSSProperties = {
  display: "grid",
  gap: "0.4rem",
  color: "var(--workspace-text-soft)",
  fontSize: "0.8rem",
};

const fieldShellStyle: CSSProperties = {
  display: "grid",
  gap: "0.3rem",
};

const formFieldSharedStyle: CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  borderRadius: "0.7rem",
  color: "var(--workspace-text)",
  padding: "0.65rem 0.75rem",
  font: "inherit",
  transition: "background-color 140ms ease, border-color 140ms ease, box-shadow 140ms ease",
};

function useWorkspaceFormFieldPresentation() {
  return useCenterUIFormFieldStyles();
}

export function WorkspaceFormField({
  label,
  hint,
  children,
}: {
  label?: ReactNode;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <label style={labelStyle}>
      {label != null && label !== false ? <span>{label}</span> : null}
      <div style={fieldShellStyle}>{children}</div>
      {hint ? <span style={{ color: "var(--workspace-text-muted)", fontSize: "0.74rem" }}>{hint}</span> : null}
    </label>
  );
}

export function WorkspaceTextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  const { className, style, ...rest } = props;
  const { baseStyle, focusClassName } = useWorkspaceFormFieldPresentation();
  return (
    <input
      {...rest}
      className={cn(focusClassName, className)}
      style={{ ...formFieldSharedStyle, ...baseStyle, ...(style ?? {}) }}
    />
  );
}

export function WorkspaceUsernameInput(props: InputHTMLAttributes<HTMLInputElement>) {
  const { className, style, ...rest } = props;
  const { baseStyle, focusClassName } = useWorkspaceFormFieldPresentation();
  return (
    <input
      {...rest}
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      className={cn(focusClassName, className)}
      style={{ ...formFieldSharedStyle, ...baseStyle, ...(style ?? {}) }}
    />
  );
}

export const WorkspaceTextarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function WorkspaceTextarea(props, ref) {
    const { className, onBlur, onFocus, style, ...rest } = props;
    const [focused, setFocused] = useState(false);
    const { baseStyle, focusedStyle, focusClassName } = useWorkspaceFormFieldPresentation();
    return (
      <textarea
        {...rest}
        ref={ref}
        className={cn(focusClassName, className)}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        style={{
          ...formFieldSharedStyle,
          ...baseStyle,
          minHeight: "7rem",
          lineHeight: 1.5,
          resize: "vertical",
          ...(style ?? {}),
          ...(focused ? focusedStyle : null),
        }}
      />
    );
  },
);

export function WorkspaceSelect(props: SelectHTMLAttributes<HTMLSelectElement>) {
  const { className, style, ...rest } = props;
  const { baseStyle, focusClassName } = useWorkspaceFormFieldPresentation();
  return (
    <select
      {...rest}
      className={cn(focusClassName, className)}
      style={{
        ...formFieldSharedStyle,
        ...baseStyle,
        minWidth: "12rem",
        maxWidth: "100%",
        padding: "0.55rem 0.65rem",
        fontSize: "0.82rem",
        ...(style ?? {}),
      }}
    />
  );
}
