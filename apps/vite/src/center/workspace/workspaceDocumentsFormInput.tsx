import type { CSSProperties } from "react";

import {
  WorkspaceTextInput,
  WorkspaceTextarea,
} from "@/core/components/FormField.js";
import { workspaceSelectStyle } from "./workspaceChromeStyles.js";
import type { WorkspaceFormField } from "./workspaceDocumentsModel.js";

export function renderWorkspaceFormInput(input: {
  field: WorkspaceFormField;
  value: unknown;
  disabled: boolean;
  onChange: (value: unknown) => void;
}) {
  const selectFieldStyle: CSSProperties = {
    ...workspaceSelectStyle(),
    width: "100%",
    minWidth: 0,
    boxSizing: "border-box",
  };
  if (input.field.enumValues && input.field.enumValues.length > 0) {
    return (
      <select
        value={typeof input.value === "string" ? input.value : ""}
        disabled={input.disabled}
        onChange={(event) => input.onChange(event.currentTarget.value)}
        style={selectFieldStyle}
      >
        <option value="">Select…</option>
        {input.field.enumValues.map((value) => (
          <option key={value} value={value}>
            {value}
          </option>
        ))}
      </select>
    );
  }
  if (input.field.type === "boolean") {
    return (
      <span style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem" }}>
        <input
          type="checkbox"
          checked={input.value === true}
          disabled={input.disabled}
          onChange={(event) => input.onChange(event.currentTarget.checked)}
        />
        <span style={{ color: "var(--workspace-text-soft)" }}>Enabled</span>
      </span>
    );
  }
  if (input.field.type === "number" || input.field.type === "integer") {
    return (
      <WorkspaceTextInput
        type="number"
        value={typeof input.value === "number" ? String(input.value) : ""}
        disabled={input.disabled}
        onChange={(event) => {
          const raw = event.currentTarget.value;
          input.onChange(raw === "" ? "" : Number(raw));
        }}
      />
    );
  }
  if (input.field.type === "string" && /notes|body|description|details/i.test(input.field.key)) {
    return (
      <WorkspaceTextarea
        value={typeof input.value === "string" ? input.value : ""}
        disabled={input.disabled}
        onChange={(event) => input.onChange(event.currentTarget.value)}
        style={{ minHeight: "9rem" }}
      />
    );
  }
  return (
    <WorkspaceTextInput
      type="text"
      value={typeof input.value === "string" ? input.value : ""}
      disabled={input.disabled}
      onChange={(event) => input.onChange(event.currentTarget.value)}
    />
  );
}
