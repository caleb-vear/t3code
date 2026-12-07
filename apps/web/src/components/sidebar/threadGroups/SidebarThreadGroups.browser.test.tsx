import type { EnvironmentServerConfig } from "@t3tools/client-runtime/connection";
import type { ThreadGroup } from "@t3tools/contracts";
import { DEFAULT_CLIENT_SETTINGS } from "@t3tools/contracts";
import { describe, expect, it, vi } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";

import { render } from "../../../../test/render";
import { useHandleNewThread } from "../../../hooks/useHandleNewThread";
import { useNowMinute } from "../../../hooks/useNowMinute";
import { __setClientSettingsForTests, getClientSettings } from "../../../hooks/useSettings";
import { useThreadRouteTarget } from "../../../hooks/useThreadRouteTarget";
import { useProjects, useQuietThreadShells, useServerConfigs } from "../../../state/entities";
import Sidebar from "../../Sidebar";
import { SidebarProvider } from "../../ui/sidebar";
import {
  FIXTURE_ENVIRONMENT_ID,
  FIXTURE_GROUPS,
  FIXTURE_PROJECTS,
  makeFixtureThreads,
} from "./threadGroups.test-fixtures";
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

const NOW = Date.parse("2026-12-07T09:00:00.000Z");

async function renderSidebar(groups: ReadonlyArray<ThreadGroup>) {
  const stack = new AsyncDisposableStack();
  const previousSettings = getClientSettings();
  stack.defer(() => __setClientSettingsForTests(previousSettings));
  __setClientSettingsForTests(DEFAULT_CLIENT_SETTINGS);
  vi.mocked(useThreadGroupDefinitions).mockReturnValue({
    groups,
    canEdit: true,
    save: vi.fn(),
  });
  vi.mocked(useNowMinute).mockReturnValue("2026-12-07T09:00");
  vi.mocked(useProjects).mockReturnValue([...FIXTURE_PROJECTS]);
  vi.mocked(useQuietThreadShells).mockReturnValue(makeFixtureThreads(NOW));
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
    for (const mock of [
      useThreadGroupDefinitions,
      useNowMinute,
      useProjects,
      useQuietThreadShells,
      useServerConfigs,
      useThreadRouteTarget,
      useHandleNewThread,
    ]) {
      vi.mocked(mock).mockReset();
    }
  });
  const screen = await render(
    <SidebarProvider>
      <Sidebar routeReveal={{ observedKey: null, pendingKey: null }} />
    </SidebarProvider>,
  );
  stack.use(screen);
  return { screen, [Symbol.asyncDispose]: () => stack.disposeAsync() };
}

function groupHeaders(container: HTMLElement) {
  return [...container.querySelectorAll<HTMLElement>("[data-testid=sidebar-thread-group]")].map(
    (header) => header.textContent,
  );
}

/** Active rows under each group header, in list order. */
function rowsByGroup(container: HTMLElement) {
  const result: Record<string, string[]> = {};
  for (const item of container.querySelectorAll<HTMLElement>("[data-thread-item]")) {
    const parent = item.querySelector("[data-sidebar-parent]")?.getAttribute("data-sidebar-parent");
    if (!parent?.startsWith("thread-group:")) continue;
    (result[parent.slice("thread-group:".length)] ??= []).push(
      item.dataset.threadItem!.split(":").at(-1)!,
    );
  }
  return result;
}

/** The tag chips on one fixture thread's row, including any "+N". */
function chipsOf(container: HTMLElement, threadId: string) {
  const row = container.querySelector(`[data-thread-item$=":${threadId}"]`);
  if (row === null) throw new Error(`no row for ${threadId}`);
  const chips = row.querySelector("[data-testid=sidebar-thread-tags]");
  return [...(chips?.children ?? [])].map((chip) => chip.textContent);
}

describe("sidebar thread groups", () => {
  it("lists active threads under the first group they match, then Ungrouped", async () => {
    await using harness = await renderSidebar(FIXTURE_GROUPS);
    const { screen } = harness;
    await expect.element(screen.getByText("Lead routing by territory")).toBeVisible();
    expect(groupHeaders(screen.container)).toEqual([
      "Agent leads3",
      "Drover3",
      "SMP calibration2",
      "Ops3",
      "Ungrouped3",
    ]);
    const rows = rowsByGroup(screen.container);
    // "Dedupe inbound agent leads" has both agent-leads and drover; the first group wins.
    expect(rows["g-agent-leads"]).toEqual(["fixture-5", "fixture-6", "fixture-7"]);
    expect(rows["g-drover"]).toEqual(["fixture-8", "fixture-9", "fixture-10"]);
    expect(rows["ungrouped"]).toEqual(["fixture-16", "fixture-17", "fixture-18"]);
    // Pinned and working threads keep their own sections.
    expect(rows["g-agent-leads"]).not.toContain("fixture-0");
    expect(rows["g-agent-leads"]).not.toContain("fixture-3");
    await expect.element(screen.getByTestId("sidebar-thread-tags").first()).toBeInTheDocument();
  });

  it("leaves a group's own tags off the chips of rows inside it", async () => {
    await using harness = await renderSidebar(FIXTURE_GROUPS);
    const { container } = harness.screen;
    await expect.element(harness.screen.getByText("Drover ETA model refresh")).toBeVisible();
    expect(chipsOf(container, "fixture-10")).toEqual(["smp-calibration"]);
    expect(chipsOf(container, "fixture-8")).toEqual([]);
    expect(chipsOf(container, "fixture-6")).toEqual(["drover"]);
    expect(chipsOf(container, "fixture-14")).toEqual([]);
    // Pinned rows sit outside the groups and keep every tag.
    expect(chipsOf(container, "fixture-0")).toEqual(["agent-leads"]);
    expect(chipsOf(container, "fixture-2")).toEqual(["falco", "infra"]);
  });

  it("hides every tag of an all-of group, and Ungrouped rows keep theirs", async () => {
    await using harness = await renderSidebar([
      { id: "g-both", name: "Drover SMP", tags: ["drover", "smp-calibration"], match: "all" },
    ]);
    const { container } = harness.screen;
    await expect.element(harness.screen.getByText("Drover ETA model refresh")).toBeVisible();
    expect(rowsByGroup(container)["g-both"]).toEqual(["fixture-10"]);
    expect(chipsOf(container, "fixture-10")).toEqual([]);
    expect(chipsOf(container, "fixture-8")).toEqual(["drover"]);
  });

  it("collapses a group to its header", async () => {
    using _storage = { [Symbol.dispose]: () => localStorage.clear() };
    await using harness = await renderSidebar(FIXTURE_GROUPS);
    const { screen } = harness;
    const drover = screen.getByRole("button", { name: "Drover3", exact: true });
    await expect.element(drover).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(drover);
    await expect.element(drover).toHaveAttribute("aria-expanded", "false");
    await expect.element(screen.getByText("Drover dispatch queue rewrite")).not.toBeInTheDocument();
    await expect.element(screen.getByText("Lead routing by territory")).toBeVisible();
  });

  it("without groups draws the upstream list with no group headers", async () => {
    await using harness = await renderSidebar([]);
    const { screen } = harness;
    await expect.element(screen.getByText("Lead routing by territory")).toBeVisible();
    expect(groupHeaders(screen.container)).toEqual([]);
    expect(chipsOf(screen.container, "fixture-10")).toEqual(["drover", "smp-calibration"]);
  });
});
