import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useState,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
} from "react";

import {
  WorkspaceButton,
  type WorkspaceButtonAppearance,
  type WorkspaceButtonSize,
} from "@/core/components/Button.js";
import { useModal, useWorkspaceModalRenderer } from "./WorkspaceModalState.js";

export type AgenticActionToolContract = {
  name: string;
  description?: string;
  parameters?: unknown;
};

export type AgenticActionContract = {
  title?: string;
  actionId?: string;
  kind?: string;
  model?: string | null;
  trigger?: string | null;
  systemPrompt?: string;
  tools?: AgenticActionToolContract[];
  config?: unknown;
  input?: unknown;
  expectedOutput?: unknown;
};

type AgenticActionButtonProps = {
  children: ReactNode;
  disabled?: boolean;
  size?: WorkspaceButtonSize;
  style?: CSSProperties;
  runLabel?: string;
  /** When true, only `children` is shown (pass a single icon). Uses native `title` for hover + alt-click contract hint. */
  iconOnly?: boolean;
  /** Primary segment of the hover tooltip when `iconOnly` (alt-click hint is appended). */
  tooltip?: string;
  /** When `iconOnly`, workspace button appearance (default `agentic`). Use `custom` for borderless icons. */
  iconOnlyAppearance?: WorkspaceButtonAppearance;
  className?: string;
  contractTitle: string;
  loadContract: () => Promise<AgenticActionContract>;
  onRun: () => void | Promise<void>;
};

const modalShellStyle: CSSProperties = {
  position: "fixed",
  inset: 0,
  zIndex: 4000,
  display: "grid",
  placeItems: "center",
  background: "rgba(2, 6, 23, 0.72)",
  padding: "1rem",
};

const modalPanelStyle: CSSProperties = {
  width: "min(58rem, 100%)",
  maxHeight: "min(44rem, calc(100vh - 2rem))",
  display: "flex",
  flexDirection: "column",
  overflow: "hidden",
  border: "1px solid rgba(34, 211, 238, 0.24)",
  borderRadius: "0.5rem",
  background: "var(--workspace-panel)",
  boxShadow: "0 28px 80px rgba(0, 0, 0, 0.45)",
};

const preStyle: CSSProperties = {
  margin: 0,
  maxHeight: "18rem",
  overflow: "auto",
  border: "1px solid var(--workspace-border)",
  borderRadius: "0.45rem",
  background: "rgba(15, 23, 42, 0.5)",
  color: "var(--workspace-text-soft)",
  fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
  fontSize: "0.74rem",
  lineHeight: 1.55,
  padding: "0.75rem",
  whiteSpace: "pre-wrap",
  overflowWrap: "anywhere",
};

const mutedStyle: CSSProperties = {
  color: "var(--workspace-text-muted)",
  fontSize: "0.78rem",
  lineHeight: 1.45,
};

function AgenticGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M8 1.4 9.1 5.6 13.2 6.7 9.1 7.8 8 12 6.9 7.8 2.8 6.7 6.9 5.6 8 1.4Z"
        fill="currentColor"
        opacity="0.92"
      />
      <path d="M12.4 10.2 12.9 12 14.6 12.5 12.9 13 12.4 14.8 11.9 13 10.2 12.5 11.9 12 12.4 10.2Z" fill="currentColor" opacity="0.72" />
    </svg>
  );
}

function previewJson(value: unknown): string {
  if (value == null) {
    return "None";
  }
  if (typeof value === "string") {
    return value;
  }
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

function ContractBlock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section style={{ display: "grid", gap: "0.4rem", minWidth: 0 }}>
      <strong
        style={{
          color: "var(--workspace-text-soft)",
          fontSize: "0.74rem",
          letterSpacing: "0.06em",
          textTransform: "none",
        }}
      >
        {title}
      </strong>
      {children}
    </section>
  );
}

export function AgenticActionButton({
  children,
  disabled,
  size,
  style,
  runLabel,
  iconOnly,
  tooltip,
  iconOnlyAppearance = "agentic",
  className,
  contractTitle,
  loadContract,
  onRun,
}: AgenticActionButtonProps) {
  const modalInstanceId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const contractModal = useModal(`workspace.agentic-contract.${modalInstanceId}`);
  const [loading, setLoading] = useState(false);
  const [contract, setContract] = useState<AgenticActionContract | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!contractModal.isOpen) {
      return;
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        contractModal.close();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [contractModal.close, contractModal.isOpen]);

  useEffect(() => {
    if (!contractModal.isOpen) {
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    void loadContract().then(
      (nextContract) => {
        if (!cancelled) {
          setContract(nextContract);
        }
      },
      (previewError) => {
        if (cancelled) {
          return;
        }
        setContract(null);
        setError(
          previewError instanceof Error
            ? previewError.message
            : "Unable to load the agent contract.",
        );
      },
    ).finally(() => {
      if (!cancelled) {
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [contractModal.isOpen, loadContract]);

  const metadata = useMemo(
    () => ({
      kind: contract?.kind ?? null,
      actionId: contract?.actionId ?? null,
      model: contract?.model ?? null,
      trigger: contract?.trigger ?? null,
    }),
    [contract],
  );

  async function openContractPreview() {
    contractModal.open();
    setError(null);
  }

  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    if (event.altKey) {
      event.preventDefault();
      event.stopPropagation();
      if (!disabled) {
        void openContractPreview();
      }
      return;
    }
    void onRun();
  }

  const contractHint = "Alt-click to preview agent contract";
  const hoverTitle = iconOnly
    ? [tooltip ?? contractTitle, contractHint].filter(Boolean).join(" · ")
    : contractHint;
  const aria = runLabel ?? (iconOnly ? (tooltip ?? contractTitle) : undefined);

  useWorkspaceModalRenderer(
    `workspace.agentic-contract.${modalInstanceId}`,
    useCallback(
      () => (
        <div
          style={modalShellStyle}
          role="presentation"
          onMouseDown={(event) => {
            if (event.currentTarget === event.target) {
              contractModal.close();
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label={contractTitle}
            style={modalPanelStyle}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <header
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "0.75rem",
                borderBottom: "1px solid var(--workspace-border)",
                padding: "0.85rem 0.95rem",
              }}
            >
              <div style={{ display: "grid", gap: "0.15rem", minWidth: 0 }}>
                <strong style={{ color: "var(--workspace-text)", fontSize: "0.95rem" }}>
                  {contract?.title ?? contractTitle}
                </strong>
                <span style={mutedStyle}>Agent contract</span>
              </div>
              <WorkspaceButton type="button" appearance="chrome" onClick={contractModal.close}>
                Close
              </WorkspaceButton>
            </header>

            <div
              style={{
                display: "grid",
                gap: "0.85rem",
                minHeight: 0,
                overflowY: "auto",
                padding: "0.95rem",
              }}
            >
              {loading ? <p style={{ ...mutedStyle, margin: 0 }}>Loading contract.</p> : null}
              {error ? (
                <p style={{ margin: 0, color: "var(--workspace-accent-red)", fontSize: "0.82rem" }}>
                  {error}
                </p>
              ) : null}
              {contract ? (
                <>
                  <ContractBlock title="Config">
                    <pre style={preStyle}>{previewJson(metadata)}</pre>
                  </ContractBlock>
                  <ContractBlock title="Input">
                    <pre style={preStyle}>{previewJson(contract.input ?? contract.config)}</pre>
                  </ContractBlock>
                  <ContractBlock title="System Prompt">
                    <pre style={preStyle}>{contract.systemPrompt ?? "None"}</pre>
                  </ContractBlock>
                  <ContractBlock title="Tools">
                    <pre style={preStyle}>{previewJson(contract.tools ?? [])}</pre>
                  </ContractBlock>
                  {contract.expectedOutput != null ? (
                    <ContractBlock title="Expected Output">
                      <pre style={preStyle}>{previewJson(contract.expectedOutput)}</pre>
                    </ContractBlock>
                  ) : null}
                </>
              ) : null}
            </div>
          </section>
        </div>
      ),
      [contract, contractModal.close, contractTitle, error, loading, metadata],
    ),
  );

  return (
    <WorkspaceButton
      type="button"
      appearance={iconOnly ? iconOnlyAppearance : "agentic"}
      size={size}
      disabled={disabled}
      onClick={handleClick}
      title={hoverTitle}
      aria-label={aria}
      style={style}
      className={className}
      icon={iconOnly ? children : <AgenticGlyph />}
    >
      {iconOnly ? null : children}
    </WorkspaceButton>
  );
}
