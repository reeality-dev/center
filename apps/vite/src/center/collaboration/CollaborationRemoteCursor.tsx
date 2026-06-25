import { WorkspaceAvatar } from "../workspace/WorkspaceAvatar.js";
import { WorkspaceUserAvatarEntityBoundary } from "../workspace/WorkspaceUserAvatarEntityBoundary.js";

export function CollaborationRemoteCursor({
  clerkUserId,
  displayName,
  color,
  avatarUrl,
  x,
  y,
  testId,
}: {
  clerkUserId?: string;
  displayName: string;
  color: string;
  avatarUrl?: string;
  x: number;
  y: number;
  testId?: string;
}) {
  const label = displayName.trim() || "User";
  return (
    <div
      data-testid={testId}
      className="absolute left-0 top-0 flex items-start gap-1.5 will-change-transform"
      style={{
        transform: `translate3d(${x}px, ${y}px, 0)`,
      }}
    >
      <span
        aria-hidden="true"
        className="block h-3 w-3 shrink-0"
        style={{
          clipPath: "polygon(0 0, 0 100%, 34% 72%, 54% 100%, 72% 90%, 52% 62%, 90% 62%)",
          background: color,
          filter: "drop-shadow(0 1px 2px rgba(0,0,0,0.7))",
        }}
      />
      <span
        className="flex max-w-[10rem] items-center gap-1 rounded-full border border-black/50 bg-black/75 py-0.5 pl-0.5 pr-2 text-[0.65rem] font-semibold text-white shadow-lg"
        style={{ borderColor: color }}
      >
        <WorkspaceUserAvatarEntityBoundary
          clerkUserId={clerkUserId}
          displayName={label}
          source="workspace.collaboration.cursor-avatar"
          style={{ pointerEvents: "auto" }}
        >
          <WorkspaceAvatar
            name={label}
            color={color}
            imageUrl={avatarUrl}
            size="sm"
            style={{ width: "1.1rem", height: "1.1rem", fontSize: "0.58rem" }}
          />
        </WorkspaceUserAvatarEntityBoundary>
        <span className="truncate">{label}</span>
      </span>
    </div>
  );
}
