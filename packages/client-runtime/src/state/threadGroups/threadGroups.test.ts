import type { ThreadGroup } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import {
  collectKnownThreadTags,
  moveThreadGroup,
  parseThreadTag,
  partitionThreadsByGroup,
  planThreadTagChanges,
  threadGroupNameError,
  threadTagHue,
  upsertThreadGroup,
  visibleThreadTags,
} from "./threadGroups.ts";

const thread = (id: string, tags: ReadonlyArray<string> | undefined, project = "main") => ({
  id,
  project,
  source: tags === undefined ? {} : { tags },
});

const group = (
  id: string,
  tags: ReadonlyArray<string>,
  extra: Partial<Pick<ThreadGroup, "match" | "projectKey">> = {},
): ThreadGroup => ({ id, name: id, tags, match: "any", ...extra });

describe("partitionThreadsByGroup", () => {
  it("puts each thread in the first group it matches and keeps order", () => {
    const threads = [
      thread("a", ["drover", "infra"]),
      thread("b", ["infra"]),
      thread("c", []),
      thread("d", ["drover"]),
      thread("e", undefined),
    ];
    const result = partitionThreadsByGroup(threads, [
      group("drover", ["drover"]),
      group("ops", ["infra", "falco"]),
    ]);
    expect(result.sections.map((section) => section.threads.map((t) => t.id))).toEqual([
      ["a", "d"],
      ["b"],
    ]);
    expect(result.ungrouped.map((t) => t.id)).toEqual(["c", "e"]);
  });

  it("keeps empty groups so callers decide whether to show them", () => {
    const result = partitionThreadsByGroup([thread("a", ["x"])], [group("g", ["y"])]);
    expect(result.sections).toHaveLength(1);
    expect(result.sections[0]!.threads).toEqual([]);
    expect(result.ungrouped.map((t) => t.id)).toEqual(["a"]);
  });

  it("all-of groups need every tag", () => {
    const result = partitionThreadsByGroup(
      [thread("both", ["smp-calibration", "falco"]), thread("one", ["falco"])],
      [group("strict", ["smp-calibration", "falco"], { match: "all" })],
    );
    expect(result.sections[0]!.threads.map((t) => t.id)).toEqual(["both"]);
    expect(result.ungrouped.map((t) => t.id)).toEqual(["one"]);
  });

  it("a project filter only takes that project's threads", () => {
    const result = partitionThreadsByGroup(
      [thread("here", ["infra"], "ops-repo"), thread("there", ["infra"], "web")],
      [group("ops", ["infra"], { projectKey: "ops-repo" }), group("rest", ["infra"])],
      (t) => t.project,
    );
    expect(result.sections.map((section) => section.threads.map((t) => t.id))).toEqual([
      ["here"],
      ["there"],
    ]);
  });

  it("a group with no tags matches nothing", () => {
    const result = partitionThreadsByGroup([thread("a", ["x"])], [group("empty", [])]);
    expect(result.ungrouped).toHaveLength(1);
  });

  it("with no groups everything is ungrouped in the same order", () => {
    const threads = [thread("a", ["x"]), thread("b", [])];
    const result = partitionThreadsByGroup(threads, []);
    expect(result.sections).toEqual([]);
    expect(result.ungrouped).toEqual(threads);
  });
});

describe("thread tag helpers", () => {
  it("collects known tags once, sorted without case", () => {
    expect(
      collectKnownThreadTags(
        [thread("a", ["infra", "Drover"]), thread("b", ["infra", "falco"])],
        ["agent-leads"],
      ),
    ).toEqual(["agent-leads", "Drover", "falco", "infra"]);
  });

  it("parses tags with the server's rules", () => {
    expect(parseThreadTag("  drover ")).toBe("drover");
    expect(parseThreadTag("   ")).toBeNull();
    expect(parseThreadTag("a".repeat(65))).toBeNull();
    expect(parseThreadTag("two\nlines")).toBeNull();
  });

  it("plans one add or remove per changed tag", () => {
    expect(planThreadTagChanges(["a", "b"], ["b", "c", "c"])).toEqual([
      { tag: "a", tagged: false },
      { tag: "c", tagged: true },
    ]);
    expect(planThreadTagChanges(["a"], ["a"])).toEqual([]);
  });

  it("shows two tags and counts the rest", () => {
    expect(visibleThreadTags(["a"])).toEqual({ shown: ["a"], overflow: 0 });
    expect(visibleThreadTags(["a", "b", "c", "d"])).toEqual({ shown: ["a", "b"], overflow: 2 });
  });

  it("leaves out a group's own tags before capping and counting", () => {
    expect(visibleThreadTags(["drover"], ["drover"])).toEqual({ shown: [], overflow: 0 });
    expect(visibleThreadTags(["drover", "smp-calibration"], ["drover"])).toEqual({
      shown: ["smp-calibration"],
      overflow: 0,
    });
    expect(visibleThreadTags(["a", "x", "b", "y", "c"], ["x", "y"])).toEqual({
      shown: ["a", "b"],
      overflow: 1,
    });
  });

  it("derives a stable hue per tag", () => {
    expect(threadTagHue("drover")).toBe(threadTagHue("drover"));
    const hues = ["agent-leads", "drover", "smp-calibration", "falco", "infra"].map(threadTagHue);
    expect(new Set(hues).size).toBe(hues.length);
    expect(threadTagHue("x")).toBeGreaterThanOrEqual(0);
    expect(threadTagHue("x")).toBeLessThan(360);
  });
});

describe("group list edits", () => {
  const groups = [group("a", ["x"]), group("b", ["y"]), group("c", ["z"])];

  it("validates names against the other groups", () => {
    expect(threadGroupNameError(" ", groups)).toBe("empty");
    expect(threadGroupNameError("B", groups)).toBe("duplicate");
    expect(threadGroupNameError("B", groups, "b")).toBeNull();
    expect(threadGroupNameError("x".repeat(81), groups)).toBe("too-long");
  });

  it("upserts in place or appends", () => {
    expect(upsertThreadGroup(groups, { ...groups[1]!, name: "renamed" })[1]!.name).toBe("renamed");
    expect(upsertThreadGroup(groups, group("d", [])).map((g) => g.id)).toEqual([
      "a",
      "b",
      "c",
      "d",
    ]);
  });

  it("moves groups within bounds", () => {
    expect(moveThreadGroup(groups, "b", -1).map((g) => g.id)).toEqual(["b", "a", "c"]);
    expect(moveThreadGroup(groups, "c", 1)).toBe(groups);
    expect(moveThreadGroup(groups, "missing", 1)).toBe(groups);
  });
});
