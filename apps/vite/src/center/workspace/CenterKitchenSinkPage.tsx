import type { CSSProperties } from "react";
import { FiPlus } from "react-icons/fi";

import { WorkspaceButton } from "@/core/components/Button.js";

import type { CenterBrandCssVar } from "./centerBrandPalette.js";
import { CENTER_BRAND_COLOR_GROUPS, centerBrandChipStyle } from "./centerBrandPalette.js";
import { CenterStyledPane } from "./CenterStyledPane.js";
import { DevComponent } from "./DevComponent.js";

const CENTER_LOGO_URL = "/brand/center-logo.png";

const sectionStyle: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: "0.75rem",
  paddingBottom: "1.35rem",
  borderBottom: "1px solid var(--workspace-border)",
};

const sectionTitleStyle: CSSProperties = {
  margin: 0,
  fontSize: "0.92rem",
  fontWeight: 700,
  color: "var(--workspace-text)",
  letterSpacing: "0.01em",
};

const sectionDescStyle: CSSProperties = {
  margin: 0,
  fontSize: "0.82rem",
  color: "var(--workspace-text-muted)",
  lineHeight: 1.5,
  maxWidth: "42rem",
};

const swatchGridStyle: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(10.5rem, 1fr))",
  gap: "0.55rem",
};

function ColorSwatch({
  name,
  cssVar,
  hex,
  usage,
}: {
  name: string;
  cssVar: string;
  hex: string;
  usage: string;
}) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "0.35rem",
        padding: "0.55rem",
        borderRadius: "0.55rem",
        border: "1px solid var(--workspace-border-strong)",
        background: "var(--workspace-surface-elevated)",
      }}
    >
      <div
        aria-hidden
        style={{
          height: "3.25rem",
          borderRadius: "0.45rem",
          border: "1px solid var(--workspace-border-soft)",
          background: `var(${cssVar})`,
          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.06)",
        }}
      />
      <div style={{ display: "flex", flexDirection: "column", gap: "0.15rem", minWidth: 0 }}>
        <span style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--workspace-text)" }}>{name}</span>
        <code
          style={{
            fontSize: "0.68rem",
            color: "var(--center-brand-gold-bright)",
            wordBreak: "break-all",
          }}
        >
          {cssVar}
        </code>
        <span style={{ fontSize: "0.68rem", color: "var(--workspace-text-subtle)" }}>{hex}</span>
        <span style={{ fontSize: "0.72rem", color: "var(--workspace-text-muted)", lineHeight: 1.4 }}>{usage}</span>
      </div>
    </div>
  );
}

function BrandChip({ label, cssVar }: { label: string; cssVar: CenterBrandCssVar }) {
  return <span style={centerBrandChipStyle(cssVar)}>{label}</span>;
}

export function CenterKitchenSinkPage() {
  return (
    <DevComponent name="CenterKitchenSinkPage" layout="fill">
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "1.35rem",
          flex: 1,
          minHeight: 0,
          overflowY: "auto",
          padding: "0.4rem 0 0.65rem",
        }}
      >
        <section style={sectionStyle}>
          <h2 style={sectionTitleStyle}>Center brand palette</h2>
          <p style={sectionDescStyle}>
            Gold and purple anchors from the Center logo, plus complementary accents for workspace chrome.
            Tokens live in <code>centerBrandPalette.ts</code> and surface as <code>--center-brand-*</code> CSS
            variables through <code>workspaceThemeVars</code>.
          </p>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.75rem",
              padding: "0.65rem 0.75rem",
              borderRadius: "0.55rem",
              border: "1px solid var(--workspace-border-strong)",
              background:
                "linear-gradient(135deg, color-mix(in srgb, var(--center-brand-purple-deep) 40%, var(--workspace-surface)), var(--workspace-surface-elevated))",
              maxWidth: "28rem",
            }}
          >
            <img
              src={CENTER_LOGO_URL}
              alt="Center logo"
              width={56}
              height={56}
              style={{ flexShrink: 0, objectFit: "contain" }}
            />
            <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem", minWidth: 0 }}>
              <span style={{ fontSize: "0.82rem", fontWeight: 700, color: "var(--center-brand-gold-bright)" }}>
                Logo reference
              </span>
              <span style={{ fontSize: "0.76rem", color: "var(--workspace-text-muted)" }}>
                Purple crystal + gold cap + flame accent
              </span>
            </div>
          </div>
        </section>

        {CENTER_BRAND_COLOR_GROUPS.map((group) => (
          <section key={group.id} style={sectionStyle}>
            <h2 style={sectionTitleStyle}>{group.title}</h2>
            <p style={sectionDescStyle}>{group.description}</p>
            <div style={swatchGridStyle}>
              {group.swatches.map((swatch) => (
                <ColorSwatch
                  key={swatch.cssVar}
                  name={swatch.name}
                  cssVar={swatch.cssVar}
                  hex={swatch.hex}
                  usage={swatch.usage}
                />
              ))}
            </div>
          </section>
        ))}

        <section style={sectionStyle}>
          <h2 style={sectionTitleStyle}>Text hierarchy</h2>
          <p style={sectionDescStyle}>Standard workspace text tokens on dark surfaces.</p>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
            <span style={{ fontSize: "1.05rem", fontWeight: 700, color: "var(--workspace-text)" }}>
              Primary heading — var(--workspace-text)
            </span>
            <span style={{ fontSize: "0.92rem", color: "var(--workspace-text-soft)" }}>
              Secondary body — var(--workspace-text-soft)
            </span>
            <span style={{ fontSize: "0.82rem", color: "var(--workspace-text-muted)" }}>
              Muted label — var(--workspace-text-muted)
            </span>
            <span style={{ fontSize: "0.78rem", color: "var(--workspace-text-subtle)" }}>
              Subtle hint — var(--workspace-text-subtle)
            </span>
            <span style={{ fontSize: "0.82rem", color: "var(--center-brand-purple-bright)" }}>
              Brand link — var(--center-brand-purple-bright)
            </span>
            <span style={{ fontSize: "0.82rem", color: "var(--center-brand-gold)" }}>
              Brand emphasis — var(--center-brand-gold)
            </span>
          </div>
        </section>

        <section style={sectionStyle}>
          <h2 style={sectionTitleStyle}>Brand chips</h2>
          <p style={sectionDescStyle}>Pill pattern using brand soft fills.</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem" }}>
            <BrandChip label="Gold" cssVar="--center-brand-gold" />
            <BrandChip label="Purple" cssVar="--center-brand-purple" />
            <BrandChip label="Flame" cssVar="--center-brand-flame" />
            <BrandChip label="Jade" cssVar="--center-brand-jade" />
            <BrandChip label="Rose" cssVar="--center-brand-rose" />
          </div>
        </section>

        <section style={sectionStyle}>
          <h2 style={sectionTitleStyle}>Styled panes</h2>
          <p style={sectionDescStyle}>
            Brand-tinted panel surfaces with a subtle top border — use <code>CenterStyledPane</code> for
            inspector handoff rails, callouts, and other elevated regions.
          </p>
          <div style={{ display: "grid", gap: "0.65rem", maxWidth: "36rem" }}>
            <CenterStyledPane variant="purple" padding="0.75rem 0.85rem" gap="0.35rem">
              <span style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--center-brand-purple-bright)" }}>
                Purple pane
              </span>
              <span style={{ fontSize: "0.76rem", color: "var(--workspace-text-muted)", lineHeight: 1.45 }}>
                Inspector handoff rail — soft purple tint with a light purple top edge.
              </span>
            </CenterStyledPane>
            <CenterStyledPane variant="gold" padding="0.75rem 0.85rem" gap="0.35rem">
              <span style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--center-brand-gold-bright)" }}>
                Gold pane
              </span>
              <span style={{ fontSize: "0.76rem", color: "var(--workspace-text-muted)", lineHeight: 1.45 }}>
                Premium callout surface — warm gold tint with a light gold top edge.
              </span>
            </CenterStyledPane>
          </div>
        </section>

        <section style={{ ...sectionStyle, borderBottom: "none", paddingBottom: 0 }}>
          <h2 style={sectionTitleStyle}>Buttons</h2>
          <p style={sectionDescStyle}>
            Brand action buttons use <code>--center-brand-purple-*</code> (primary) and{" "}
            <code>--center-brand-gold-*</code> (secondary). Filled variants emphasize important actions;
            outline variants de-emphasize secondary actions. Icon chrome uses purple outline.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem", alignItems: "center" }}>
            <WorkspaceButton type="button" appearance="primary">
              Primary (purple)
            </WorkspaceButton>
            <WorkspaceButton type="button" appearance="secondary">
              Secondary (gold)
            </WorkspaceButton>
            <WorkspaceButton type="button" appearance="primaryOutline">
              Primary outline
            </WorkspaceButton>
            <WorkspaceButton type="button" appearance="secondaryOutline">
              Secondary outline
            </WorkspaceButton>
            <WorkspaceButton type="button" appearance="primary" disabled>
              Primary disabled
            </WorkspaceButton>
            <WorkspaceButton type="button" appearance="secondary" disabled>
              Secondary disabled
            </WorkspaceButton>
            <WorkspaceButton type="button" appearance="chrome" size="xs" icon={<FiPlus aria-hidden />} aria-label="Column header chrome icon" />
            <WorkspaceButton type="button" appearance="chrome" size="sm" icon={<FiPlus aria-hidden />} aria-label="Top bar chrome icon" />
            <WorkspaceButton type="button" appearance="chrome" icon={<FiPlus size={14} />} aria-label="Default chrome icon" />
            <WorkspaceButton type="button" appearance="navLink">
              Nav link
            </WorkspaceButton>
          </div>
        </section>
      </div>
    </DevComponent>
  );
}
