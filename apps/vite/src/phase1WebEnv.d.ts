import { openclawApiUrlFromActionUrl, openclawStreamsWsUrlFromActionUrl } from "@center/openclaw/webApiBoundary";
import type { CenterProductMode } from "@center/center";

declare const APP_ENV_VALUES: readonly ["development", "staging", "production", "test"];

export type Phase1AppEnv = (typeof APP_ENV_VALUES)[number];

export { CENTER_PRODUCT_MODE_VALUES, normalizeCenterProductMode, type CenterProductMode } from "@center/center";

export declare function resolvePhase1AppEnv(): Phase1AppEnv;
export declare function isPhase1DevelopmentAppEnv(): boolean;
export declare function resolveCenterProductMode(): CenterProductMode;
export declare function resolvePhase1ActionEndpointUrl(): string;
/** Same route as `VITE_OPENCLAW_API_ACTION_URL` for admin JSON and other API paths. */
export declare function resolveOpenclawApiOriginFromActionUrl(): string;
export { openclawApiUrlFromActionUrl, openclawStreamsWsUrlFromActionUrl };
/** Resolve an absolute API URL from the configured action endpoint host. */
export declare function resolveOpenclawApiUrl(path: string): string;
