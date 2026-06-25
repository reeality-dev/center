import type { CSSProperties } from "react";

import { CENTER_PRODUCT_DISPLAY_NAMES } from "@center/center";

import { toWebAppUrl } from "../webAppBasePath.js";

export type CenterLegalDocumentKind = "privacy" | "terms";
export type CenterLegalProductMode = "center";

type LegalSection = {
  heading: string;
  body: string[];
};

type LegalDocument = {
  title: string;
  effectiveDate: string;
  intro: string[];
  sections: LegalSection[];
};

const CENTER_PRIVACY: LegalDocument = {
  title: "Center Privacy Policy",
  effectiveDate: "May 19, 2026",
  intro: [
    "This Privacy Policy explains how Center handles information when you use the workspace.",
    "Center stores the workspace records, files, and metadata needed to provide the app.",
  ],
  sections: [
    {
      heading: "Information We Collect",
      body: [
        "Account information is provided through Clerk, including the identifiers Clerk makes available to authenticate your session.",
        "Workspace information includes documents, files, chats, canvases, queries, and related metadata you create or upload in Center.",
        "Basic technical records may be created by our infrastructure for security, diagnostics, and reliability.",
      ],
    },
    {
      heading: "How We Use Information",
      body: [
        "We use account information to authenticate you and associate data with your workspace.",
        "We use workspace data to provide the product surfaces, persistence, uploads, downloads, collaboration, and related app functionality.",
        "We use technical records to troubleshoot problems, protect the service, and understand whether the app is operating correctly.",
      ],
    },
    {
      heading: "Storage And Service Providers",
      body: [
        "Authentication is provided by Clerk. Clerk processes account and session information according to its own policies.",
        "Workspace files may be stored in object storage under user-scoped, storage-space-scoped object keys.",
        "Workspace records are stored in our application database.",
      ],
    },
    {
      heading: "Sharing",
      body: [
        "We do not sell your workspace data.",
        "We share information with service providers only as needed to run authentication, storage, hosting, security, diagnostics, and support.",
        "We may disclose information if required by law or to protect the service, users, or others from abuse or security threats.",
      ],
    },
    {
      heading: "Retention And Deletion",
      body: [
        "We keep account-linked workspace records while your account or data remain active, unless deletion is requested or required.",
        "Deleting a file or record may remove the primary app record and stored object, though backups, logs, and abuse-prevention records may persist for a limited period.",
      ],
    },
    {
      heading: "Security",
      body: [
        "We use authenticated access controls and workspace-scoped storage boundaries for user data.",
        "No internet service can guarantee absolute security, so you should avoid uploading material you are not comfortable storing in a hosted application.",
      ],
    },
    {
      heading: "Contact",
      body: [
        "For privacy questions or account/data requests, contact the Center operator through the support or contact channel provided with the app.",
      ],
    },
  ],
};

const CENTER_TERMS: LegalDocument = {
  title: "Center Terms of Service",
  effectiveDate: "May 19, 2026",
  intro: [
    "These Terms govern your use of Center.",
    "By using Center, you agree to these Terms.",
  ],
  sections: [
    {
      heading: "Your Account",
      body: [
        "You must use the app only through an account or session you are authorized to use.",
        "You are responsible for activity under your account and for keeping your sign-in methods secure.",
      ],
    },
    {
      heading: "Your Content",
      body: [
        "You keep ownership of the content you upload or create in Center.",
        "You grant us permission to store, process, transmit, and display your content as needed to operate the app, including uploads, playback, editing, export, backup, troubleshooting, and support.",
        "You are responsible for having the rights needed to upload, store, edit, and share any content you use with the app.",
      ],
    },
    {
      heading: "Acceptable Use",
      body: [
        "You may not use Center to violate law, infringe others' rights, distribute malware, attack the service, or attempt to bypass account, storage, or security controls.",
        "You may not upload content that you do not have permission to store or process through the app.",
      ],
    },
    {
      heading: "Service Changes",
      body: [
        "Center is early-stage software and may change over time.",
        "We may add, remove, limit, or modify features or availability as the service evolves.",
      ],
    },
    {
      heading: "Disclaimers",
      body: [
        "Center is provided as available, without warranties to the fullest extent permitted by law.",
        "We are not responsible for indirect, incidental, special, consequential, or punitive damages to the fullest extent permitted by law.",
      ],
    },
    {
      heading: "Termination",
      body: [
        "We may suspend or terminate access if you violate these Terms, create risk for the service, or use the app in a way that harms other users or third parties.",
        "You may stop using the app at any time, and may request deletion through the support or contact channel provided with the app.",
      ],
    },
    {
      heading: "Contact",
      body: [
        "For questions about these Terms, contact the Center operator through the support or contact channel provided with the app.",
      ],
    },
  ],
};

export function resolveCenterLegalProductMode(_search: string): CenterLegalProductMode {
  return "center";
}

export function getCenterLegalDocument(
  kind: CenterLegalDocumentKind,
  _mode: CenterLegalProductMode,
): LegalDocument {
  return kind === "privacy" ? CENTER_PRIVACY : CENTER_TERMS;
}

export function isCenterLegalPathname(pathname: string): boolean {
  return parseCenterLegalPathname(pathname) != null;
}

export function parseCenterLegalPathname(pathname: string): CenterLegalDocumentKind | null {
  switch (pathname.replace(/\/+$/, "")) {
    case "/privacy":
    case "/legal/privacy":
      return "privacy";
    case "/terms":
    case "/legal/terms":
      return "terms";
    default:
      return null;
  }
}

export function buildCenterLegalPath(kind: CenterLegalDocumentKind): string {
  return kind === "privacy" ? "/privacy" : "/terms";
}

export function LegalDocumentRoute({
  kind,
  search,
}: {
  kind: CenterLegalDocumentKind;
  search: string;
}) {
  const mode = resolveCenterLegalProductMode(search);
  const document = getCenterLegalDocument(kind, mode);
  const alternateKind: CenterLegalDocumentKind = kind === "privacy" ? "terms" : "privacy";
  const alternateLabel = kind === "privacy" ? "Terms" : "Privacy";

  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#07090c",
        color: "#e5e7eb",
        padding: "clamp(1.25rem, 4vw, 3rem)",
      }}
    >
      <article style={{ width: "min(100%, 760px)", margin: "0 auto" }}>
        <nav
          aria-label="Legal"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "1rem",
            marginBottom: "2rem",
            fontSize: "0.875rem",
          }}
        >
          <a href={toWebAppUrl("/workspace", "")} style={legalLinkStyle}>
            {CENTER_PRODUCT_DISPLAY_NAMES.center}
          </a>
          <a href={toWebAppUrl(buildCenterLegalPath(alternateKind), "")} style={legalLinkStyle}>
            {alternateLabel}
          </a>
        </nav>
        <header style={{ marginBottom: "2rem" }}>
          <p style={eyebrowStyle}>{CENTER_PRODUCT_DISPLAY_NAMES.center}</p>
          <h1 style={{ fontSize: "clamp(2rem, 5vw, 3.5rem)", lineHeight: 1, margin: "0 0 1rem" }}>
            {document.title}
          </h1>
          <p style={{ ...mutedParagraphStyle, margin: 0 }}>Effective {document.effectiveDate}</p>
        </header>
        {document.intro.map((paragraph) => (
          <p key={paragraph} style={paragraphStyle}>
            {paragraph}
          </p>
        ))}
        {document.sections.map((section) => (
          <section key={section.heading} style={{ marginTop: "2rem" }}>
            <h2 style={sectionHeadingStyle}>{section.heading}</h2>
            {section.body.map((paragraph) => (
              <p key={paragraph} style={paragraphStyle}>
                {paragraph}
              </p>
            ))}
          </section>
        ))}
      </article>
    </main>
  );
}

const legalLinkStyle: CSSProperties = {
  color: "#93c5fd",
  textDecoration: "none",
};

const eyebrowStyle: CSSProperties = {
  margin: "0 0 0.5rem",
  color: "#93c5fd",
  fontSize: "0.75rem",
  fontWeight: 700,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
};

const mutedParagraphStyle: CSSProperties = {
  color: "#94a3b8",
  fontSize: "0.95rem",
  lineHeight: 1.65,
};

const paragraphStyle: CSSProperties = {
  margin: "0.9rem 0 0",
  color: "#cbd5e1",
  fontSize: "1rem",
  lineHeight: 1.75,
};

const sectionHeadingStyle: CSSProperties = {
  margin: 0,
  fontSize: "1.1rem",
  lineHeight: 1.2,
};
