// Review screenshots for the fork's thread groups. Skipped unless VITE_T3_FORK_RENDERS_DIR names an
// absolute output directory, so CI never writes files.
import appCss from "../../../index.css?inline";
import type { EnvironmentServerConfig } from "@t3tools/client-runtime/connection";
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { ThreadGroup } from "@t3tools/contracts";
import { DEFAULT_CLIENT_SETTINGS, ThreadId } from "@t3tools/contracts";
import { type CSSProperties, useEffect } from "react";
import { describe, expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { act, render } from "../../../../test/render";
import { useHandleNewThread } from "../../../hooks/useHandleNewThread";
import { useNowMinute } from "../../../hooks/useNowMinute";
import { __setClientSettingsForTests, getClientSettings } from "../../../hooks/useSettings";
import { useThreadRouteTarget } from "../../../hooks/useThreadRouteTarget";
import {
  useProjects,
  useQuietThreadShells,
  useServerConfigs,
  useThreadShell,
} from "../../../state/entities";
import Sidebar from "../../Sidebar";
import {
  Sidebar as SidebarShell,
  SidebarInset,
  SidebarProvider,
  useSidebar,
} from "../../ui/sidebar";
import {
  closeThreadGroupsDialog,
  closeThreadTagEditor,
  openThreadGroupsDialog,
  openThreadTagEditor,
} from "./threadGroupsDialogState";
import {
  FIXTURE_ENVIRONMENT_ID,
  FIXTURE_GROUPS,
  FIXTURE_PROJECTS,
  makeFixtureThreads,
} from "./threadGroups.test-fixtures";
import { ThreadTagsDialogsHost } from "./ThreadTagsDialogsHost";
import { useThreadGroupDefinitions } from "./useThreadGroupDefinitions";

vi.mock("../../../state/entities", { spy: true });
vi.mock("../../../hooks/useHandleNewThread", { spy: true });
vi.mock("../../../hooks/useNowMinute", { spy: true });
vi.mock("../../../hooks/useThreadRouteTarget", { spy: true });
vi.mock("./useThreadGroupDefinitions", { spy: true });
vi.mock("../SidebarChrome", () => ({
  SidebarChromeHeader: () => null,
  SidebarChromeFooter: () => null,
}));

const OUT_DIR: string | undefined = import.meta.env.VITE_T3_FORK_RENDERS_DIR;
const NOW = Date.parse("2026-12-07T09:00:00.000Z");
const THREADS = makeFixtureThreads(NOW);

function OpenMobileSidebar() {
  const { setOpenMobile } = useSidebar();
  useEffect(() => setOpenMobile(true), [setOpenMobile]);
  return null;
}

async function renderScene(options: {
  groups: ReadonlyArray<ThreadGroup>;
  width: number;
  height: number;
  dark?: boolean;
  mobile?: boolean;
}) {
  const stack = new AsyncDisposableStack();
  const viewport = { width: window.innerWidth, height: window.innerHeight };
  await page.viewport(options.width, options.height);
  stack.defer(() => page.viewport(viewport.width, viewport.height));
  const style = document.createElement("style");
  style.textContent = appCss;
  document.head.append(style);
  stack.defer(() => style.remove());
  document.documentElement.classList.toggle("dark", options.dark === true);
  stack.defer(() => document.documentElement.classList.remove("dark"));
  const previousSettings = getClientSettings();
  stack.defer(() => __setClientSettingsForTests(previousSettings));
  __setClientSettingsForTests(DEFAULT_CLIENT_SETTINGS);
  vi.mocked(useThreadGroupDefinitions).mockReturnValue({
    groups: options.groups,
    canEdit: true,
    save: vi.fn(),
  });
  vi.mocked(useNowMinute).mockReturnValue("2026-12-07T09:00");
  vi.mocked(useProjects).mockReturnValue([...FIXTURE_PROJECTS]);
  vi.mocked(useQuietThreadShells).mockReturnValue(THREADS);
  vi.mocked(useThreadShell).mockImplementation(
    (ref) =>
      THREADS.find((thread) => ref !== null && thread.id === ref.threadId) ??
      (null as unknown as ReturnType<typeof useThreadShell>),
  );
  vi.mocked(useServerConfigs).mockReturnValue(
    new Map([
      [
        FIXTURE_ENVIRONMENT_ID,
        {
          environment: { capabilities: {}, serverVersion: "0.1.14" },
        } as unknown as EnvironmentServerConfig,
      ],
    ]),
  );
  vi.mocked(useThreadRouteTarget).mockReturnValue(null);
  vi.mocked(useHandleNewThread).mockReturnValue({
    activeDraftThread: null,
    activeThread: null,
    defaultProjectRef: null,
    defaultProjectFallbackReady: true,
    handleNewThread: vi.fn().mockResolvedValue(null),
    routeDraftId: null,
    routeThreadRef: null,
  });
  stack.defer(() => {
    closeThreadTagEditor();
    closeThreadGroupsDialog();
    vi.restoreAllMocks();
  });
  const screen = await render(
    <SidebarProvider
      className="h-dvh! min-h-0!"
      style={{ "--sidebar-width": "320px" } as CSSProperties}
    >
      {options.mobile ? <OpenMobileSidebar /> : null}
      <SidebarShell side="left" collapsible="offcanvas" aria-label="Threads">
        <Sidebar routeReveal={{ observedKey: null, pendingKey: null }} />
      </SidebarShell>
      <SidebarInset />
      <ThreadTagsDialogsHost />
    </SidebarProvider>,
  );
  stack.use(screen);
  await expect.element(page.getByText("Lead routing by territory")).toBeVisible();
  return { screen, [Symbol.asyncDispose]: () => stack.disposeAsync() };
}

async function shot(name: string) {
  // Lets fonts and Base UI's enter transitions settle before the capture.
  await document.fonts.ready;
  await vi.waitFor(() =>
    expect(document.querySelector("[data-starting-style], [data-ending-style]")).toBeNull(),
  );
  await page.screenshot({ path: `${OUT_DIR}/${name}`, scale: "device" });
}

describe.skipIf(!OUT_DIR)("thread group renders", () => {
  it("01 desktop, light", async () => {
    await using _scene = await renderScene({ groups: FIXTURE_GROUPS, width: 1280, height: 1760 });
    await shot("01-sidebar-groups-desktop.png");
  });

  it("02 desktop, dark", async () => {
    await using _scene = await renderScene({
      groups: FIXTURE_GROUPS,
      width: 1280,
      height: 1760,
      dark: true,
    });
    await shot("02-sidebar-groups-dark.png");
  });

  it("03 tag picker", async () => {
    await using _scene = await renderScene({ groups: FIXTURE_GROUPS, width: 1280, height: 900 });
    await act(() =>
      openThreadTagEditor(scopeThreadRef(FIXTURE_ENVIRONMENT_ID, ThreadId.make("fixture-6"))),
    );
    await expect.element(page.getByTestId("thread-tag-picker-list")).toBeVisible();
    await shot("03-tag-picker-open.png");
  });

  it("04 group editor", async () => {
    await using _scene = await renderScene({ groups: FIXTURE_GROUPS, width: 1280, height: 900 });
    await act(() => openThreadGroupsDialog({ mode: "edit", groupId: "g-ops" }));
    await expect.element(page.getByRole("dialog")).toBeVisible();
    await shot("04-group-editor.png");
  });

  it("05 mobile", async () => {
    await using _scene = await renderScene({
      groups: FIXTURE_GROUPS,
      width: 390,
      height: 844,
      mobile: true,
    });
    await shot("05-sidebar-groups-mobile.png");
  });

  it("06 no groups", async () => {
    await using _scene = await renderScene({ groups: [], width: 1280, height: 1760 });
    await shot("06-sidebar-no-groups.png");
  });
});
