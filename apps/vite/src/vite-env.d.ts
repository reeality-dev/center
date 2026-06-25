/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_OPENCLAW_API_ACTION_URL?: string;
  /** Clerk publishable key for Center `/workspace/**` (see `@clerk/clerk-react` ClerkProvider). */
  readonly VITE_CLERK_PUBLISHABLE_KEY?: string;
  /** Optional dev default for Center workspace Mongo ObjectId (TRF-003 will replace with real context). */
  readonly VITE_CENTER_DEV_WORKSPACE_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare const __CENTER_APP_ENV__: "development" | "staging" | "production" | "test";
