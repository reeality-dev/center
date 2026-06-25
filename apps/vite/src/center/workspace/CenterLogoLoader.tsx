import { type CSSProperties, type ReactNode } from "react";

export const CENTER_LOGO_LOADER_VIDEO_SRC = "/brand/center-loader-seamless.mp4";

const logoWrapStyle: CSSProperties = {
  display: "grid",
  justifyItems: "center",
  gap: "0.7rem",
};

const logoVideoStyle: CSSProperties = {
  display: "block",
  width: "72px",
  maxWidth: "18vw",
  height: "auto",
  borderRadius: "0.9rem",
  objectFit: "contain",
  filter: "brightness(1.25) drop-shadow(0 10px 24px rgba(0, 0, 0, 0.18))",
  pointerEvents: "none",
};

const logoLabelStyle: CSSProperties = {
  margin: 0,
  fontSize: "0.84rem",
  lineHeight: 1.35,
  color: "var(--workspace-text-muted, rgba(255, 255, 255, 0.7))",
  textAlign: "center",
};

const fillRootStyle: CSSProperties = {
  flex: "1 1 0%",
  minWidth: 0,
  minHeight: 0,
  display: "grid",
  placeItems: "center",
  padding: "0.75rem",
  background: "var(--workspace-bg)",
};

type CenterLogoLoaderProps = {
  label?: ReactNode;
  fill?: boolean;
  style?: CSSProperties;
};

export function CenterLogoLoader({ label, fill = false, style }: CenterLogoLoaderProps) {
  const loader = (
    <div style={{ ...logoWrapStyle, ...style }}>
      <video
        aria-hidden="true"
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        style={logoVideoStyle}
      >
        <source src={CENTER_LOGO_LOADER_VIDEO_SRC} type="video/mp4" />
      </video>
      {label != null ? (
        typeof label === "string" ? (
          <p role="status" aria-live="polite" style={logoLabelStyle}>
            {label}
          </p>
        ) : (
          label
        )
      ) : null}
    </div>
  );

  if (!fill) {
    return loader;
  }

  return (
    <div role="status" aria-busy style={fillRootStyle}>
      {loader}
    </div>
  );
}
