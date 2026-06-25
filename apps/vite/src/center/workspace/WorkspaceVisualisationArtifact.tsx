import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";

type VisualisationChoice = {
  label: string;
  value: string | number | boolean;
  description?: string;
  selected?: boolean;
  disabled?: boolean;
};

type VisualisationAnswerValue = string | number | boolean | Array<string | number | boolean>;

export type WorkspaceVisualisationAnsweredQuestion = {
  artifact: WorkspaceVisualisationArtifact;
  answer: VisualisationAnswerValue;
};

export type WorkspaceVisualisationArtifact = {
  type: "visualisation";
  visualisation: {
    id: string;
    type: "question" | "text" | "textarea" | "confirm" | "select" | "multiselect" | "number" | "password";
    title?: string;
    data: {
      name?: string;
      label?: string;
      prompt?: string;
      description?: string;
      placeholder?: string;
      helpText?: string;
      required?: boolean;
      defaultValue?: string | number | boolean | Array<string | number | boolean>;
      value?: string | number | boolean | Array<string | number | boolean>;
      min?: number;
      max?: number;
      step?: number;
      choices?: VisualisationChoice[];
      [key: string]: unknown;
    };
  };
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function normalizeChoice(value: unknown): VisualisationChoice | null {
  if (!isRecord(value)) return null;
  const label = typeof value.label === "string" ? value.label.trim() : "";
  if (!label) return null;
  const rawValue = value.value;
  if (
    typeof rawValue !== "string" &&
    typeof rawValue !== "number" &&
    typeof rawValue !== "boolean"
  ) {
    return null;
  }
  return {
    label,
    value: rawValue,
    description: typeof value.description === "string" ? value.description : undefined,
    selected: typeof value.selected === "boolean" ? value.selected : undefined,
    disabled: typeof value.disabled === "boolean" ? value.disabled : undefined,
  };
}

function normalizePrimitive(value: unknown): string | number | boolean | undefined {
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  return undefined;
}

function normalizeValue(
  value: unknown,
): string | number | boolean | Array<string | number | boolean> | undefined {
  const primitive = normalizePrimitive(value);
  if (primitive !== undefined) return primitive;
  if (!Array.isArray(value)) return undefined;
  const entries = value.flatMap((entry) => {
    const normalized = normalizePrimitive(entry);
    return normalized === undefined ? [] : [normalized];
  });
  return entries.length > 0 ? entries : undefined;
}

export function normalizeWorkspaceVisualisationArtifact(
  value: unknown,
): WorkspaceVisualisationArtifact | null {
  if (!isRecord(value) || value.type !== "visualisation" || !isRecord(value.visualisation)) {
    return null;
  }
  const visualisation = value.visualisation;
  const id = typeof visualisation.id === "string" ? visualisation.id.trim() : "";
  const type = typeof visualisation.type === "string" ? visualisation.type : "";
  if (
    !id ||
    !["question", "text", "textarea", "confirm", "select", "multiselect", "number", "password"].includes(type) ||
    !isRecord(visualisation.data)
  ) {
    return null;
  }
  const data = visualisation.data;
  return {
    type: "visualisation",
    visualisation: {
      id,
      type: type as WorkspaceVisualisationArtifact["visualisation"]["type"],
      title: typeof visualisation.title === "string" ? visualisation.title : undefined,
      data: {
        ...data,
        name: typeof data.name === "string" ? data.name : undefined,
        label: typeof data.label === "string" ? data.label : undefined,
        prompt: typeof data.prompt === "string" ? data.prompt : undefined,
        description: typeof data.description === "string" ? data.description : undefined,
        placeholder: typeof data.placeholder === "string" ? data.placeholder : undefined,
        helpText: typeof data.helpText === "string" ? data.helpText : undefined,
        required: typeof data.required === "boolean" ? data.required : undefined,
        defaultValue: normalizeValue(data.defaultValue),
        value: normalizeValue(data.value),
        min: typeof data.min === "number" ? data.min : undefined,
        max: typeof data.max === "number" ? data.max : undefined,
        step: typeof data.step === "number" ? data.step : undefined,
        choices: Array.isArray(data.choices) ? data.choices.flatMap((choice) => normalizeChoice(choice) ?? []) : undefined,
      },
    },
  };
}

const shellStyle: CSSProperties = {
  border: "1px solid var(--workspace-border)",
  borderRadius: "0.75rem",
  background: "rgba(15, 23, 42, 0.34)",
  padding: "0.75rem",
};

const labelStyle: CSSProperties = {
  color: "var(--workspace-text)",
  fontSize: "0.84rem",
  fontWeight: 760,
  lineHeight: 1.35,
};

const helpStyle: CSSProperties = {
  color: "var(--workspace-text-muted)",
  fontSize: "0.74rem",
  lineHeight: 1.45,
};

const fieldStyle: CSSProperties = {
  minHeight: "2.35rem",
  border: "1px solid var(--workspace-border)",
  borderRadius: "0.55rem",
  background: "rgba(2, 6, 23, 0.22)",
  color: "var(--workspace-text-soft)",
  padding: "0.58rem 0.68rem",
  fontSize: "0.8rem",
  lineHeight: 1.4,
  overflowWrap: "anywhere",
};

const queueInputStyle: CSSProperties = {
  width: "100%",
  minHeight: "2.45rem",
  border: "1px solid var(--workspace-border)",
  borderRadius: "0.55rem",
  background: "rgba(2, 6, 23, 0.28)",
  color: "var(--workspace-text)",
  padding: "0.62rem 0.72rem",
  font: "inherit",
  fontSize: "0.82rem",
  lineHeight: 1.4,
  outline: "none",
};

const choiceGridStyle: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(8.5rem, 1fr))",
  gap: "0.45rem",
};

function choiceButtonStyle(selected: boolean, disabled?: boolean): CSSProperties {
  return {
    minHeight: "2.6rem",
    border: selected
      ? "1px solid var(--workspace-accent-cyan)"
      : "1px solid var(--workspace-border)",
    borderRadius: "0.55rem",
    background: selected ? "rgba(34, 211, 238, 0.13)" : "rgba(2, 6, 23, 0.22)",
    color: "var(--workspace-text)",
    cursor: disabled ? "not-allowed" : "pointer",
    opacity: disabled ? 0.55 : 1,
    padding: "0.52rem 0.62rem",
    textAlign: "left",
    font: "inherit",
    overflowWrap: "anywhere",
  };
}

function valueText(value: WorkspaceVisualisationArtifact["visualisation"]["data"]["value"]): string {
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (value === undefined) return "";
  return String(value);
}

function scalarSelected(
  choice: VisualisationChoice,
  value: WorkspaceVisualisationArtifact["visualisation"]["data"]["value"],
): boolean {
  if (Array.isArray(value)) return value.some((entry) => entry === choice.value);
  return value === choice.value || choice.selected === true;
}

function defaultAnswerForArtifact(artifact: WorkspaceVisualisationArtifact): VisualisationAnswerValue {
  const { type, data } = artifact.visualisation;
  const rawValue = data.value ?? data.defaultValue;
  if (Array.isArray(rawValue)) return rawValue;
  if (rawValue !== undefined) return rawValue;
  const selectedChoices = data.choices?.filter((choice) => choice.selected).map((choice) => choice.value) ?? [];
  if (type === "multiselect") return selectedChoices;
  if (selectedChoices.length > 0) return selectedChoices[0] ?? "";
  if (type === "confirm") return false;
  if (type === "number") return "";
  return "";
}

function answerIsEmpty(value: VisualisationAnswerValue): boolean {
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === "string") return value.trim() === "";
  return false;
}

function answerToDisplayText(value: VisualisationAnswerValue, type?: WorkspaceVisualisationArtifact["visualisation"]["type"]): string {
  if (type === "password" && typeof value === "string" && value.trim() !== "") return "********";
  if (Array.isArray(value)) return value.map((entry) => String(entry)).join(", ");
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value);
}

function answerKey(value: string | number | boolean): string {
  return `${typeof value}:${String(value)}`;
}

function parseNumberAnswer(value: string): string | number {
  if (value.trim() === "") return "";
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : value;
}

function VisualisationOptions({
  choices,
  value,
  multiple = false,
}: {
  choices: VisualisationChoice[];
  value: WorkspaceVisualisationArtifact["visualisation"]["data"]["value"];
  multiple?: boolean;
}) {
  if (choices.length === 0) return null;
  return (
    <div style={{ display: "grid", gap: "0.42rem" }}>
      {choices.map((choice) => {
        const selected = scalarSelected(choice, value);
        return (
          <div
            key={`${String(choice.value)}:${choice.label}`}
            style={{
              display: "grid",
              gridTemplateColumns: "auto minmax(0, 1fr)",
              gap: "0.52rem",
              alignItems: "start",
              border: selected
                ? "1px solid var(--workspace-accent-cyan)"
                : "1px solid var(--workspace-border)",
              borderRadius: "0.6rem",
              background: selected
                ? "rgba(34, 211, 238, 0.12)"
                : "rgba(2, 6, 23, 0.18)",
              opacity: choice.disabled ? 0.55 : 1,
              padding: "0.52rem 0.62rem",
            }}
          >
            <span
              aria-hidden
              style={{
                width: "0.9rem",
                height: "0.9rem",
                marginTop: "0.12rem",
                borderRadius: multiple ? "0.22rem" : "999px",
                border: selected
                  ? "1px solid var(--workspace-accent-cyan)"
                  : "1px solid var(--workspace-border-soft)",
                background: selected ? "var(--workspace-accent-cyan)" : "transparent",
              }}
            />
            <span style={{ minWidth: 0, display: "grid", gap: "0.12rem" }}>
              <span style={{ color: "var(--workspace-text-soft)", fontSize: "0.78rem", fontWeight: 700 }}>
                {choice.label}
              </span>
              {choice.description ? <span style={helpStyle}>{choice.description}</span> : null}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function VisualisationControl({ artifact }: { artifact: WorkspaceVisualisationArtifact }) {
  const { type, data } = artifact.visualisation;
  const value = data.value ?? data.defaultValue;
  const placeholder = data.placeholder ?? (type === "password" ? "Password" : "Awaiting answer");
  const choices = data.choices ?? [];

  if (type === "confirm") {
    return (
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "0.45rem" }}>
        {["Yes", "No"].map((label) => {
          const selected = value === (label === "Yes");
          return (
            <div
              key={label}
              style={{
                ...fieldStyle,
                textAlign: "center",
                fontWeight: 760,
                borderColor: selected ? "var(--workspace-accent-cyan)" : "var(--workspace-border)",
                background: selected ? "rgba(34, 211, 238, 0.12)" : "rgba(2, 6, 23, 0.22)",
              }}
            >
              {label}
            </div>
          );
        })}
      </div>
    );
  }

  if (type === "select" || type === "multiselect") {
    return <VisualisationOptions choices={choices} value={value} multiple={type === "multiselect"} />;
  }

  if (type === "textarea") {
    return (
      <div style={{ ...fieldStyle, minHeight: "5.8rem", whiteSpace: "pre-wrap" }}>
        {valueText(value) || placeholder}
      </div>
    );
  }

  if (type === "number") {
    const range = [
      typeof data.min === "number" ? `min ${data.min}` : "",
      typeof data.max === "number" ? `max ${data.max}` : "",
      typeof data.step === "number" ? `step ${data.step}` : "",
    ].filter(Boolean);
    return (
      <div style={{ display: "grid", gap: "0.35rem" }}>
        <div style={fieldStyle}>{valueText(value) || placeholder}</div>
        {range.length > 0 ? <span style={helpStyle}>{range.join(" / ")}</span> : null}
      </div>
    );
  }

  return (
    <div style={fieldStyle}>
      {type === "password" && valueText(value) ? "********" : valueText(value) || placeholder}
    </div>
  );
}

function WorkspaceVisualisationAnswerControl({
  artifact,
  value,
  onChange,
  onCommit,
}: {
  artifact: WorkspaceVisualisationArtifact;
  value: VisualisationAnswerValue;
  onChange: (value: VisualisationAnswerValue) => void;
  onCommit?: (value: VisualisationAnswerValue) => void;
}) {
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | HTMLButtonElement | null>(null);
  const { type, data } = artifact.visualisation;
  const choices = data.choices ?? [];

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      inputRef.current?.focus();
      if (
        inputRef.current instanceof HTMLInputElement &&
        (inputRef.current.type === "text" ||
          inputRef.current.type === "password" ||
          inputRef.current.type === "number")
      ) {
        inputRef.current.select();
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [artifact.visualisation.id]);

  if (type === "textarea") {
    return (
      <textarea
        ref={(node) => {
          inputRef.current = node;
        }}
        value={typeof value === "string" ? value : answerToDisplayText(value)}
        placeholder={data.placeholder ?? "Type your answer"}
        onChange={(event) => onChange(event.target.value)}
        rows={4}
        data-testid="workspace-visualisation-answer-input"
        style={{ ...queueInputStyle, resize: "vertical", minHeight: "5.6rem" }}
      />
    );
  }

  if (type === "confirm") {
    const booleanValue = typeof value === "boolean" ? value : false;
    return (
      <div
        data-testid="workspace-visualisation-answer-input"
        style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "0.45rem" }}
      >
        {[
          { label: "Yes", value: true },
          { label: "No", value: false },
        ].map((option, index) => (
          <button
            key={option.label}
            ref={index === 0 ? (node) => {
              inputRef.current = node;
            } : undefined}
            type="button"
            onClick={() => {
              onChange(option.value);
              onCommit?.(option.value);
            }}
            style={{
              minHeight: "2.45rem",
              border: booleanValue === option.value
                ? "1px solid var(--workspace-accent-cyan)"
                : "1px solid var(--workspace-border)",
              borderRadius: "0.55rem",
              background: booleanValue === option.value
                ? "rgba(34, 211, 238, 0.13)"
                : "rgba(2, 6, 23, 0.22)",
              color: "var(--workspace-text)",
              cursor: "pointer",
              fontWeight: 760,
            }}
          >
            {option.label}
          </button>
        ))}
      </div>
    );
  }

  if (type === "select") {
    const selectedKey =
      typeof value === "string" || typeof value === "number" || typeof value === "boolean"
        ? answerKey(value)
        : "";
    return (
      <div
        data-testid="workspace-visualisation-answer-input"
        role="radiogroup"
        style={choiceGridStyle}
      >
        {choices.map((choice, index) => {
          const selected = selectedKey === answerKey(choice.value);
          return (
            <button
              key={`${answerKey(choice.value)}:${choice.label}`}
              ref={index === 0 ? (node) => {
                inputRef.current = node;
              } : undefined}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={choice.disabled}
              onClick={() => {
                onChange(choice.value);
                onCommit?.(choice.value);
              }}
              style={choiceButtonStyle(selected, choice.disabled)}
            >
              <span style={{ display: "grid", gap: "0.12rem" }}>
                <span style={{ fontSize: "0.8rem", fontWeight: 760 }}>{choice.label}</span>
                {choice.description ? <span style={helpStyle}>{choice.description}</span> : null}
              </span>
            </button>
          );
        })}
      </div>
    );
  }

  if (type === "multiselect") {
    const selectedValues = new Set((Array.isArray(value) ? value : []).map((entry) => answerKey(entry)));
    return (
      <div
        data-testid="workspace-visualisation-answer-input"
        role="group"
        style={choiceGridStyle}
      >
        {choices.map((choice, index) => {
          const selected = selectedValues.has(answerKey(choice.value));
          return (
            <button
              key={`${answerKey(choice.value)}:${choice.label}`}
              ref={index === 0 ? (node) => {
                inputRef.current = node;
              } : undefined}
              type="button"
              aria-pressed={selected}
              disabled={choice.disabled}
              onClick={() => {
                const next = new Set(selectedValues);
                if (selected) {
                  next.delete(answerKey(choice.value));
                } else {
                  next.add(answerKey(choice.value));
                }
                onChange(choices.filter((entry) => next.has(answerKey(entry.value))).map((entry) => entry.value));
              }}
              style={choiceButtonStyle(selected, choice.disabled)}
            >
              <span style={{ minWidth: 0, display: "grid", gap: "0.12rem" }}>
                <span style={{ fontSize: "0.8rem", fontWeight: 740 }}>{choice.label}</span>
                {choice.description ? <span style={helpStyle}>{choice.description}</span> : null}
              </span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <input
      ref={(node) => {
        inputRef.current = node;
      }}
      type={type === "password" ? "password" : type === "number" ? "number" : "text"}
      value={type === "number" ? String(value) : typeof value === "string" ? value : answerToDisplayText(value)}
      placeholder={data.placeholder ?? "Type your answer"}
      required={data.required === true}
      min={type === "number" ? data.min : undefined}
      max={type === "number" ? data.max : undefined}
      step={type === "number" ? data.step : undefined}
      onChange={(event) => {
        onChange(type === "number" ? parseNumberAnswer(event.target.value) : event.target.value);
      }}
      data-testid="workspace-visualisation-answer-input"
      style={queueInputStyle}
    />
  );
}

export function WorkspaceVisualisationQuestionQueue({
  artifacts,
  answeredIds,
  canComplete,
  onAnswered,
  onComplete,
}: {
  artifacts: WorkspaceVisualisationArtifact[];
  answeredIds: ReadonlySet<string>;
  canComplete: boolean;
  onAnswered: (artifactId: string) => void;
  onComplete: (answers: WorkspaceVisualisationAnsweredQuestion[]) => void;
}) {
  const [answersById, setAnswersById] = useState<Record<string, VisualisationAnswerValue>>({});
  const sentAnswerIdsRef = useRef<Set<string>>(new Set());
  const pendingArtifacts = useMemo(
    () => artifacts.filter((artifact) => !answeredIds.has(artifact.visualisation.id)),
    [answeredIds, artifacts],
  );
  const activeArtifact = pendingArtifacts[0] ?? null;
  const activeId = activeArtifact?.visualisation.id;
  const activeAnswer =
    activeArtifact && Object.prototype.hasOwnProperty.call(answersById, activeArtifact.visualisation.id)
      ? answersById[activeArtifact.visualisation.id]
      : activeArtifact
        ? defaultAnswerForArtifact(activeArtifact)
        : "";

  useEffect(() => {
    if (!activeArtifact || Object.prototype.hasOwnProperty.call(answersById, activeArtifact.visualisation.id)) {
      return;
    }
    setAnswersById((current) => ({
      ...current,
      [activeArtifact.visualisation.id]: defaultAnswerForArtifact(activeArtifact),
    }));
  }, [activeArtifact, answersById]);

  useEffect(() => {
    if (!canComplete || pendingArtifacts.length > 0) {
      return;
    }
    const unsentAnswers = artifacts.flatMap((artifact) => {
      const id = artifact.visualisation.id;
      if (!answeredIds.has(id) || sentAnswerIdsRef.current.has(id)) {
        return [];
      }
      const answer = answersById[id];
      return answer === undefined ? [] : [{ artifact, answer }];
    });
    if (unsentAnswers.length === 0) {
      return;
    }
    for (const item of unsentAnswers) {
      sentAnswerIdsRef.current.add(item.artifact.visualisation.id);
    }
    onComplete(unsentAnswers);
  }, [answeredIds, answersById, artifacts, canComplete, onComplete, pendingArtifacts.length]);

  if (artifacts.length === 0 || (!activeArtifact && pendingArtifacts.length === 0)) {
    return null;
  }

  const questionNumber = artifacts.findIndex((artifact) => artifact.visualisation.id === activeId) + 1;
  const prompt =
    activeArtifact?.visualisation.data.prompt ??
    activeArtifact?.visualisation.data.label ??
    activeArtifact?.visualisation.title ??
    "Question";
  const description = activeArtifact
    ? activeArtifact.visualisation.data.description ?? activeArtifact.visualisation.data.helpText
    : null;
  const required = activeArtifact?.visualisation.data.required === true;
  const canAdvance = activeArtifact ? !required || !answerIsEmpty(activeAnswer) : false;

  function commitActiveAnswer(answer: VisualisationAnswerValue) {
    if (!activeArtifact || (required && answerIsEmpty(answer))) {
      return;
    }
    setAnswersById((current) => ({
      ...current,
      [activeArtifact.visualisation.id]: answer,
    }));
    onAnswered(activeArtifact.visualisation.id);
  }

  function submitActiveAnswer(event?: FormEvent) {
    event?.preventDefault();
    commitActiveAnswer(activeAnswer);
  }

  return (
    <form
      onSubmit={submitActiveAnswer}
      data-testid="workspace-visualisation-question-queue"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "0.72rem",
        width: "100%",
        marginBottom: "0.72rem",
        maxHeight: "min(48vh, 30rem)",
        overflowY: "auto",
        border: "1px solid var(--workspace-border)",
        borderRadius: "0.75rem",
        background: "var(--workspace-surface-strong)",
        boxShadow: "0 18px 48px rgba(0, 0, 0, 0.38)",
        padding: "0.85rem",
      }}
    >
      {activeArtifact ? (
        <>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.22rem" }}>
            <span
              data-testid="workspace-visualisation-progress"
              style={{
                color: "var(--workspace-text-muted)",
                fontSize: "0.68rem",
                fontWeight: 760,
                textTransform: "uppercase",
              }}
            >
              Question {Math.max(1, questionNumber)} of {artifacts.length}
            </span>
            <span style={labelStyle}>
              {prompt}
              {required ? <span style={{ color: "var(--workspace-accent-cyan)" }}> *</span> : null}
            </span>
            {description ? <span style={helpStyle}>{description}</span> : null}
          </div>
          <WorkspaceVisualisationAnswerControl
            key={activeArtifact.visualisation.id}
            artifact={activeArtifact}
            value={activeAnswer}
            onChange={(nextAnswer) => {
              setAnswersById((current) => ({
                ...current,
                [activeArtifact.visualisation.id]: nextAnswer,
              }));
            }}
            onCommit={commitActiveAnswer}
          />
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.65rem" }}>
            <span style={{ ...helpStyle, minWidth: 0 }}>
              {canComplete ? "Answers will send after the last question." : "More questions may still be arriving."}
            </span>
            <button
              type="submit"
              disabled={!canAdvance}
              data-testid="workspace-visualisation-next"
              style={{
                minHeight: "2.1rem",
                border: "1px solid var(--workspace-border)",
                borderRadius: "0.5rem",
                background: canAdvance ? "var(--workspace-accent-cyan-soft)" : "var(--workspace-panel-quiet)",
                color: canAdvance ? "var(--workspace-accent-cyan)" : "var(--workspace-text-muted)",
                cursor: canAdvance ? "pointer" : "not-allowed",
                fontSize: "0.76rem",
                fontWeight: 780,
                padding: "0.42rem 0.72rem",
              }}
            >
              {pendingArtifacts.length > 1 || !canComplete ? "Next" : "Send answers"}
            </button>
          </div>
        </>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.28rem" }}>
          <span style={labelStyle}>Waiting for the next question</span>
          <span style={helpStyle}>Your answers are queued and will send when the agent finishes asking.</span>
        </div>
      )}
    </form>
  );
}

export function WorkspaceVisualisationArtifactView({
  artifact,
}: {
  artifact: WorkspaceVisualisationArtifact;
}) {
  const { visualisation } = artifact;
  const prompt = visualisation.data.prompt ?? visualisation.data.label ?? visualisation.title ?? "Question";
  const description = visualisation.data.description ?? visualisation.data.helpText;
  const required = visualisation.data.required === true;
  return (
    <div style={shellStyle}>
      <div style={{ display: "grid", gap: "0.58rem" }}>
        <div style={{ display: "grid", gap: "0.18rem" }}>
          <span style={labelStyle}>
            {prompt}
            {required ? <span style={{ color: "var(--workspace-accent-cyan)" }}> *</span> : null}
          </span>
          {description ? <span style={helpStyle}>{description}</span> : null}
        </div>
        <VisualisationControl artifact={artifact} />
      </div>
    </div>
  );
}
