import { useEffect, useState, type CSSProperties, type ReactNode } from "react";

export function WorkspaceAvatar({
  name,
  color,
  imageUrl,
  size = "md",
  icon,
  title,
  style,
}: {
  name: string;
  color?: string;
  imageUrl?: string;
  size?: "sm" | "md" | "lg";
  icon?: ReactNode;
  title?: string;
  style?: CSSProperties;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const sizeMap = {
    sm: "1.5rem",
    md: "2rem",
    lg: "2.5rem",
  };
  const fontSizeMap = {
    sm: "0.7rem",
    md: "0.9rem",
    lg: "1.1rem",
  };

  const dim = sizeMap[size];
  const fontSize = fontSizeMap[size];
  const resolvedImageUrl = imageUrl?.trim() || "";

  useEffect(() => {
    setImageFailed(false);
  }, [resolvedImageUrl]);

  const avatarStyle: CSSProperties = {
    width: dim,
    height: dim,
    borderRadius: "50%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: color || "var(--center-brand-purple)",
    color: "#fff",
    fontSize,
    fontWeight: 600,
    lineHeight: 1,
    flexShrink: 0,
    overflow: "hidden",
    ...style,
  };

  const initial = name ? name.charAt(0).toUpperCase() : "?";
  const initialStyle: CSSProperties = {
    lineHeight: 1,
    display: "block",
    transform: "translateY(0.04em)",
  };

  return (
    <div style={avatarStyle} title={title} aria-hidden="true">
      {resolvedImageUrl && !imageFailed ? (
        <img
          src={resolvedImageUrl}
          alt=""
          onError={() => setImageFailed(true)}
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
        />
      ) : icon ? (
        icon
      ) : (
        <span style={initialStyle}>{initial}</span>
      )}
    </div>
  );
}
