export function isApplePasskeyPlatform(): boolean {
  if (typeof navigator === "undefined") {
    return false;
  }
  const platform = navigator.platform ?? "";
  const userAgent = navigator.userAgent ?? "";
  return /Mac|iPhone|iPad|iPod/.test(platform) || /Mac OS X|iPhone|iPad/.test(userAgent);
}

/** User-facing label for the system prompt shown during passkey unlock. */
export function passkeyVerificationLabel(): string {
  return isApplePasskeyPlatform() ? "Touch ID or device passcode" : "device passcode or security key";
}

export const WORKSPACE_ENCRYPTION_EXPLAINER = {
  title: "How workspace encryption works",
  steps: [
    "Documents and files are stored as encrypted workspace content. Your workspace has one content key that protects that filesystem.",
    "Set up one device key on each browser you use. On Mac, the system prompt usually asks for Touch ID.",
    "Center then connects that device key to each workspace automatically when access is available.",
    "When you unlock, the device key recovers the workspace key for this browser. Center does not store the passkey credential itself.",
    "Center keeps that workspace key in this browser's local storage for up to 7 days so reloads and normal return visits keep working, then uses a short-lived backend grant to open encrypted workspace content.",
  ],
} as const;

export function passkeySetupButtonLabel(input: { developmentPseudo: boolean }): string {
  void input;
  return "Set up device key";
}

export function passkeySetupProgressLabel(input: { developmentPseudo: boolean }): string {
  void input;
  return "Setting up device key…";
}

export function passkeyNeedsSetupStatusLabel(input: { developmentPseudo: boolean }): string {
  void input;
  return "Needs device key";
}

export function describeNativePasskeySetupDetail(): string {
  const verification = passkeyVerificationLabel();
  return `Set up this browser's device key once. The system will ask for ${verification}; Center will connect the selected workspace automatically.`;
}

export function describeDevelopmentPseudoPasskeySetupDetail(): string {
  if (typeof window !== "undefined" && window.location.hostname === "127.0.0.1") {
    return "127.0.0.1 cannot host a real passkey. Open this workspace on localhost, or use Center's local browser fallback for testing.";
  }
  return "This browser cannot show a real system passkey prompt here. Center will use its local browser fallback for testing.";
}

export function passkeyCredentialMissingMessage(): string {
  return "Passkey unlock did not return a credential. Try again with your device passcode or security key.";
}

export function passkeyCredentialCreateFailedMessage(): string {
  return "Passkey setup did not complete. Try again with your device passcode or security key.";
}
