import { useActions } from "@center/center";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { FiCheck } from "react-icons/fi";

import { WorkspaceButton } from "@/core/components/Button.js";

import siteAiFarmingUrl from "../../site/assets/site-ai-farming.png";
import siteNoAiFarmingUrl from "../../site/assets/site-no-ai-farming.png";
import { useCenterSession } from "./CenterSessionContext.js";
import { WorkspaceErrorToast } from "./workspaceErrorToast.js";
import { WorkspaceModalDialog } from "./WorkspaceModalDialog.js";
import { mutedStyle, settingsDialogStyle } from "./workspaceChromeStyles.js";

export const CENTER_PROMISE_MODAL_ID = "workspace.centerPromise";
export const CENTER_PROMISE_TITLE = "Center Promise";

const CENTER_LOGO_URL = "/brand/center-logo.png";
const CENTER_LOGO_BACKGROUND = "#07090c";

type AiPreference = "enabled" | "disabled";

const AI_CHOICE_STACK_BREAKPOINT_PX = 720;

const optionGridBaseStyle: CSSProperties = {
  display: "grid",
  gap: "1.15rem",
};

const promiseTextStyle: CSSProperties = {
  color: "rgba(246, 241, 229, 0.9)",
  fontSize: "0.92rem",
  lineHeight: 1.7,
  margin: 0,
  textAlign: "center",
};

export const centerPromiseDialogStyle: CSSProperties = {
  ...settingsDialogStyle(),
  width: "min(48rem, calc(100vw - 2rem))",
  maxWidth: "48rem",
  marginTop: 0,
  borderRadius: "0.65rem",
  border: "1px solid rgba(233, 196, 112, 0.28)",
  borderRight: "1px solid rgba(233, 196, 112, 0.28)",
  background:
    "linear-gradient(145deg, rgba(30, 22, 27, 0.96), rgba(9, 14, 20, 0.98) 52%, rgba(20, 18, 32, 0.96))",
  boxShadow:
    "0 28px 90px rgba(0, 0, 0, 0.62), 0 0 80px rgba(190, 141, 63, 0.12)",
  overflow: "hidden",
};

function PromiseLine({ children }: { children: ReactNode }) {
  return (
    <li
      style={{
        display: "flex",
        gap: "0.55rem",
        alignItems: "flex-start",
        justifyContent: "center",
        width: "100%",
        textAlign: "center",
      }}
    >
      <FiCheck size={15} style={{ color: "#e8c16a", flex: "0 0 auto", marginTop: "0.18rem" }} />
      <span>{children}</span>
    </li>
  );
}

function CenterPromiseMasthead() {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexDirection: "column",
        gap: "0.55rem",
        minHeight: "10rem",
        margin: "-0.15rem -0.15rem 0",
        padding: "1rem",
        border: "1px solid rgba(233, 196, 112, 0.18)",
        borderRadius: "0.5rem",
        backgroundColor: CENTER_LOGO_BACKGROUND,
        textAlign: "center",
      }}
    >
      <img
        src={CENTER_LOGO_URL}
        alt=""
        style={{
          width: "4.6rem",
          height: "4.6rem",
          objectFit: "contain",
          display: "block",
          flex: "0 0 auto",
        }}
      />
      <h2
        id="center-promise-title"
        style={{
          margin: 0,
          color: "rgba(255, 250, 238, 0.96)",
          fontFamily: 'Georgia, "Times New Roman", serif',
          fontSize: "1.24rem",
          fontWeight: 500,
          lineHeight: 1.12,
          textAlign: "center",
        }}
      >
        {CENTER_PROMISE_TITLE}
      </h2>
    </div>
  );
}

const aiChoiceDescription: Record<AiPreference, string> = {
  disabled:
    "Center will keep AI features off. Your workspace stays human-only unless you come back and choose otherwise.",
  enabled:
    "Center can use AI helpers when you ask for them. They are tools for your work, not a reason to train on your private workspace without consent.",
};

function AiChoiceScene({
  active,
  hovered,
  preference,
}: {
  active: boolean;
  hovered: boolean;
  preference: AiPreference;
}) {
  const isAi = preference === "enabled";

  return (
    <img
      aria-hidden="true"
      src={isAi ? siteAiFarmingUrl : siteNoAiFarmingUrl}
      alt=""
      style={{
        display: "block",
        width: "100%",
        aspectRatio: "4 / 3",
        minHeight: "12rem",
        objectFit: "cover",
        objectPosition: "center",
        borderRadius: "0.5rem",
        border: active ? "2px solid rgba(233, 196, 112, 0.92)" : "1px solid rgba(233, 196, 112, 0.16)",
        backgroundColor: "#181410",
        boxSizing: "border-box",
        opacity: active || hovered ? 1 : 0.5,
        transition: "opacity 140ms ease",
      }}
    />
  );
}

function AiChoiceCard({
  active,
  preference,
  title,
  onSelect,
}: {
  active: boolean;
  preference: AiPreference;
  title: string;
  onSelect: () => void;
}) {
  const [hovered, setHovered] = useState(false);

  return (
    <div style={{ display: "grid", gap: "0.72rem", alignContent: "start" }}>
      <button
        type="button"
        aria-pressed={active}
        onBlur={() => setHovered(false)}
        onFocus={() => setHovered(true)}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onClick={onSelect}
        style={{
          display: "grid",
          gap: "0.78rem",
          padding: 0,
          border: 0,
          borderRadius: 0,
          background: "transparent",
          color: active ? "rgba(255, 244, 214, 0.98)" : "rgba(226, 232, 240, 0.86)",
          font: "inherit",
          fontSize: "0.9rem",
          fontWeight: 700,
          cursor: "pointer",
          boxSizing: "border-box",
          textAlign: "center",
          boxShadow: "none",
        }}
      >
        <AiChoiceScene active={active} hovered={hovered} preference={preference} />
        <span style={{ display: "block", lineHeight: 1.2 }}>{title}</span>
      </button>
      <p
        aria-hidden={!active}
        style={{
          ...mutedStyle(),
          margin: 0,
          color: "rgba(239, 234, 222, 0.82)",
          fontSize: "0.84rem",
          lineHeight: 1.5,
          opacity: active ? 1 : 0,
          pointerEvents: "none",
          textAlign: "center",
          transition: "opacity 120ms ease",
        }}
      >
        {aiChoiceDescription[preference]}
      </p>
    </div>
  );
}

export function CenterPromiseOnboardingContent({
  open,
  onComplete,
}: {
  open: boolean;
  onComplete: () => void;
}) {
  const actions = useActions();
  const { refreshSession, viewerProfile } = useCenterSession();
  const currentPreference: AiPreference = viewerProfile?.aiPreference === "disabled" ? "disabled" : "enabled";
  const [step, setStep] = useState<"promise" | "ai">("promise");
  const [aiPreference, setAiPreference] = useState<AiPreference>(currentPreference);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [stackAiChoices, setStackAiChoices] = useState(() =>
    typeof window === "undefined" ? false : window.innerWidth < AI_CHOICE_STACK_BREAKPOINT_PX,
  );

  useEffect(() => {
    if (!open) {
      return;
    }
    setStep("promise");
    setAiPreference(currentPreference);
    setErrorMessage(null);
  }, [currentPreference, open]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    const mediaQuery = window.matchMedia(`(max-width: ${AI_CHOICE_STACK_BREAKPOINT_PX - 1}px)`);
    const sync = () => setStackAiChoices(mediaQuery.matches);
    sync();
    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", sync);
      return () => mediaQuery.removeEventListener("change", sync);
    }
    mediaQuery.addListener(sync);
    return () => mediaQuery.removeListener(sync);
  }, []);

  async function savePreference(preference: AiPreference) {
    setErrorMessage(null);
    setAiPreference(preference);
    try {
      await actions.run({
        action: "center.workspace.profile.preferences.update",
        opts: {
          onboarded: true,
          aiPreference: preference,
        },
      });
      refreshSession();
      onComplete();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : String(error));
    }
  }

  return (
    <>
      {step === "promise" ? (
        <section style={{ display: "grid", gap: "1.55rem", textAlign: "center" }}>
          <CenterPromiseMasthead />
          <div style={{ display: "grid", gap: "1.25rem" }}>
            <p style={{ ...promiseTextStyle, maxWidth: "30rem", justifySelf: "center" }}>
              We want to build tools that empower you, not extract from you. Your safety, privacy,
              and happiness come before growth, ads, AI training, and shareholder value.
            </p>
            <ul
              style={{
                display: "grid",
                gap: "0.85rem",
                margin: 0,
                padding: 0,
                listStyle: "none",
                color: "rgba(239, 234, 222, 0.86)",
                fontSize: "0.88rem",
                lineHeight: 1.5,
                textAlign: "center",
                justifyItems: "center",
              }}
            >
              <PromiseLine>We will not sell your data.</PromiseLine>
              <PromiseLine>We will not track you across the web.</PromiseLine>
              <PromiseLine>We will not train AI on your private work without consent.</PromiseLine>
              <PromiseLine>We will not use dark patterns to trap you.</PromiseLine>
              <PromiseLine>We will not make Center worse to squeeze more money out of you.</PromiseLine>
            </ul>
          </div>
          <div style={{ display: "flex", justifyContent: "center", gap: "0.55rem", paddingTop: "0.35rem" }}>
            <WorkspaceButton type="button" appearance="primary" onClick={() => setStep("ai")}>
              Continue
            </WorkspaceButton>
          </div>
        </section>
      ) : (
        <section style={{ display: "grid", gap: "0.9rem", textAlign: "center" }}>
          <div
            style={{
              ...optionGridBaseStyle,
              gridTemplateColumns: stackAiChoices ? "minmax(0, 1fr)" : "repeat(2, minmax(0, 1fr))",
            }}
          >
            <AiChoiceCard
              title="No AI"
              preference="disabled"
              active={aiPreference === "disabled"}
              onSelect={() => setAiPreference("disabled")}
            />
            <AiChoiceCard
              title="AI"
              preference="enabled"
              active={aiPreference === "enabled"}
              onSelect={() => setAiPreference("enabled")}
            />
          </div>
          {errorMessage ? (
            <WorkspaceErrorToast actionName="workspace.promise" message={errorMessage} />
          ) : null}
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "0.55rem" }}>
            <WorkspaceButton type="button" appearance="secondaryOutline" onClick={() => setStep("promise")}>
              Back
            </WorkspaceButton>
            <WorkspaceButton
              type="button"
              appearance="primary"
              disabled={actions.isPending}
              onClick={() => void savePreference(aiPreference)}
            >
              Finish setup
            </WorkspaceButton>
          </div>
        </section>
      )}
    </>
  );
}

export function CenterPromiseOnboardingDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  return (
    <WorkspaceModalDialog
      open={open}
      onClose={onClose}
      ariaLabel={CENTER_PROMISE_TITLE}
      panelStyle={centerPromiseDialogStyle}
    >
      <CenterPromiseOnboardingContent open={open} onComplete={onClose} />
    </WorkspaceModalDialog>
  );
}
