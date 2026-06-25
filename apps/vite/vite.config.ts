import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import type { Plugin, ProxyOptions } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { ensureCenterWorkspaceStorageProvisionerRegistered } from "@center/core-hub/workspace/registerCenterWorkspaceStorageProvisioner";
import { parseCenterWebappEnv, resolveCenterAppEnv } from "../../modules/center/src/env/appEnvSchemas.ts";

/** TRF-021: register Mongo-backed `setWorkspaceStorageProvisioner` when the Vite dev/preview host starts (no Cloudflare). */
function centerWorkspaceStorageProvisionerPlugin(): Plugin {
  return {
    name: "center-workspace-storage-provisioner",
    configureServer() {
      void ensureCenterWorkspaceStorageProvisionerRegistered();
    },
    configurePreviewServer() {
      void ensureCenterWorkspaceStorageProvisionerRegistered();
    },
  };
}

function normalizePath(p: string) {
  return p.split(path.sep).join("/");
}

const configDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(configDir, "..", "..");
const viteAppRoot = path.resolve(repoRoot, "apps", "vite");

function resolveViteAppEntry(): "center" | "site" {
  return process.env.OPENCLAW_VITE_APP_ENTRY?.trim() === "site" ? "site" : "center";
}

function resolveAllowedHosts(): string[] {
  const configuredHosts = process.env.VITE_ALLOWED_HOSTS ?? process.env.OPENCLAW_VITE_ALLOWED_HOSTS ?? "";
  return configuredHosts
    .split(",")
    .map((host) => host.trim())
    .filter((host) => host.length > 0);
}

function resolveDevelopmentProxyTarget(raw: string | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/")) {
    return process.env.OPENCLAW_LOCAL_PROXY_ORIGIN?.trim() || "http://127.0.0.1:3333";
  }
  try {
    return new URL(trimmed).origin;
  } catch {
    return null;
  }
}

export default defineConfig(() => {
  const { values: webappEnv } = parseCenterWebappEnv(process.env);
  const siteOnly = resolveViteAppEntry() === "site";
  const developmentProxyTarget =
    siteOnly ? null : resolveDevelopmentProxyTarget(webappEnv.VITE_OPENCLAW_API_ACTION_URL);
  const serverProxy: Record<string, string | ProxyOptions> | undefined = developmentProxyTarget
    ? {
        "/center.api": {
          target: developmentProxyTarget,
          changeOrigin: true,
          ws: true,
        },
      }
    : undefined;
  const appEntry =
    siteOnly
      ? path.resolve(viteAppRoot, "src", "site", "appEntry.tsx")
      : path.resolve(viteAppRoot, "src", "center", "appEntry.tsx");
  return {
    root: viteAppRoot,
    plugins: [
      react({
        jsxImportSource: "@emotion/react",
      }),
      tailwindcss(),
      ...(siteOnly ? [] : [centerWorkspaceStorageProvisionerPlugin()]),
    ],
    resolve: {
      alias: {
        "@": path.resolve(viteAppRoot, "src"),
        "@app-entry": appEntry,
        "@center/center": path.resolve(viteAppRoot, ".cgs/@center/center"),
        "@center/nexus-go": path.resolve(viteAppRoot, ".cgs/@center/nexus-go"),
        "@center/nexus-meta": path.resolve(viteAppRoot, ".cgs/@center/nexus-meta"),
      },
    },
    optimizeDeps: {
      exclude: ["@center/center", "@center/nexus-meta", "@center/nexus-go"],
    },
    define: {
      __CENTER_APP_ENV__: JSON.stringify(resolveCenterAppEnv(process.env)),
    },
    server: {
      host: webappEnv.HOST ?? "127.0.0.1",
      port: Number(webappEnv.PORT ?? 5174),
      strictPort: true,
      allowedHosts: resolveAllowedHosts(),
      ...(serverProxy ? { proxy: serverProxy } : {}),
      fs: {
        allow: [repoRoot],
      },
      watch: {
        ignored: (p) => {
          const normalized = normalizePath(p);
          if (normalized.includes("/node_modules/@center/")) return false;
          if (normalized.includes("/node_modules/.pnpm/") && normalized.includes("/node_modules/@center/")) {
            return false;
          }
          return (
            normalized.includes("/node_modules/") ||
            normalized.includes("/.git/") ||
            normalized.includes("/.universe/")
          );
        },
      },
    },
    preview: {
      host: webappEnv.HOST ?? "0.0.0.0",
      port: Number(webappEnv.PORT ?? 4173),
      strictPort: true,
      allowedHosts: true,
    },
  };
});
