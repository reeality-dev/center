import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

import { parseWorkspacePath } from "./parseWorkspacePath.js";
import { buildWorkspaceNavEntries } from "./workspaceNavigation.js";

function routeFor(pathname: string) {
  const route = parseWorkspacePath(pathname);
  assert.ok(route, `Expected ${pathname} to parse as a workspace route.`);
  return route;
}

function navKeys(
  pathname: string,
  appEnv: "development" | "production",
  role: string | null = null,
  localRouteIslandsEnabled = true,
) {
  return buildWorkspaceNavEntries({
    route: routeFor(pathname),
    role,
    appEnv,
    localRouteIslandsEnabled,
  }).map((entry) => entry.key);
}

function testProductionNavShowsOnlyTheCollaborationSlice() {
  assert.deepEqual(navKeys("/workspace/documents", "production"), [
    "home",
    "friends",
    "documents",
    "chats",
  ]);
}

function testDevelopmentNavShowsOnlyTheCollaborationSliceForNonAdmin() {
  assert.deepEqual(navKeys("/workspace/queries", "development", "user"), [
    "home",
    "friends",
    "documents",
    "chats",
  ]);
}

function testAdminNavKeepsPrivateInternalSurfacesVisibleAcrossEnvironments() {
  const expected = [
    "home",
    "friends",
    "documents",
    "chats",
    "timeline",
    "canvas",
    "assets",
    "queries",
    "visual_lab",
    "files",
    "patchboard",
    "passkey_prf_test",
    "kitchen_sink",
    "admin",
    "admin_workspaces",
    "admin_users",
    "admin_jobs",
  ];
  assert.deepEqual(navKeys("/workspace/queries", "development", "admin"), expected);
  assert.deepEqual(navKeys("/workspace/queries", "production", "admin"), expected);
}

function testAdminItemsStayHiddenForNonAdminUsers() {
  assert.equal(navKeys("/workspace/admin", "production", "user").includes("admin"), false);
  assert.equal(navKeys("/workspace/admin", "development", "user").includes("admin"), false);
  assert.equal(navKeys("/workspace/admin", "development", "admin").includes("admin"), true);
}

function testLocalRouteIslandsDoNotHideAdminSidebarRoutes() {
  assert.equal(navKeys("/workspace/admin", "development", "admin", false).includes("admin"), true);
}

function testLocalRouteIslandsDoNotRevealRoutesForNonAdminUsers() {
  assert.deepEqual(navKeys("/workspace/queries", "development", "admin", false), [
    "home",
    "friends",
    "documents",
    "chats",
    "timeline",
    "canvas",
    "assets",
    "queries",
    "visual_lab",
    "files",
    "patchboard",
    "passkey_prf_test",
    "kitchen_sink",
    "admin",
    "admin_workspaces",
    "admin_users",
    "admin_jobs",
  ]);
  assert.deepEqual(navKeys("/workspace/queries", "development", "user", false), [
    "home",
    "friends",
    "documents",
    "chats",
  ]);
}

function testChatsRouteParsesAndMarksChatsActive() {
  const route = routeFor("/workspace/chats/session-123");
  assert.equal(route.kind, "chats");
  const chatsEntry = buildWorkspaceNavEntries({
    route,
    role: null,
    appEnv: "production",
    localRouteIslandsEnabled: true,
  }).find((entry) => entry.key === "chats");
  assert.equal(chatsEntry?.active, true);
}

function testAssetsRouteParsesAndMarksAssetsActive() {
  const route = routeFor("/workspace/assets/asset-123");
  assert.equal(route.kind, "assets");
  const assetsEntry = buildWorkspaceNavEntries({
    route,
    role: "admin",
    appEnv: "development",
    localRouteIslandsEnabled: true,
  }).find((entry) => entry.key === "assets");
  assert.equal(assetsEntry?.active, true);
}

function testAgentsRouteIsRemoved() {
  assert.equal(parseWorkspacePath("/workspace/agents"), null);
  assert.equal(parseWorkspacePath("/workspace/agents/session-123"), null);
}

export default async function testWorkspaceNavigationSuite() {
  testProductionNavShowsOnlyTheCollaborationSlice();
  testDevelopmentNavShowsOnlyTheCollaborationSliceForNonAdmin();
  testAdminNavKeepsPrivateInternalSurfacesVisibleAcrossEnvironments();
  testAdminItemsStayHiddenForNonAdminUsers();
  testLocalRouteIslandsDoNotHideAdminSidebarRoutes();
  testLocalRouteIslandsDoNotRevealRoutesForNonAdminUsers();
  testChatsRouteParsesAndMarksChatsActive();
  testAssetsRouteParsesAndMarksAssetsActive();
  testAgentsRouteIsRemoved();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await testWorkspaceNavigationSuite();
}
