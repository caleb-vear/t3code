import { describe, expect, it } from "vite-plus/test";
import * as Schema from "effect/Schema";
import * as Struct from "effect/Struct";

import { DEFAULT_SERVER_SETTINGS, ServerSettings, ServerSettingsPatch } from "./settings.ts";
import { THREAD_GROUPS_MAX } from "./threadGroups.ts";

const decodeServerSettings = Schema.decodeUnknownSync(ServerSettings);
const encodeServerSettings = Schema.encodeSync(ServerSettings);
// What an unforked client decodes the host's settings with: no threadGroups field.
const decodeUpstreamServerSettings = Schema.decodeSync(
  ServerSettings.mapFields(Struct.omit(["threadGroups"])),
);
const decodePatch = Schema.decodeUnknownSync(ServerSettingsPatch);

const drover = { id: "g-drover", name: "Drover", tags: ["drover"], match: "any" } as const;

describe("threadGroups server setting", () => {
  it("defaults to no groups", () => {
    expect(DEFAULT_SERVER_SETTINGS.threadGroups).toEqual([]);
    expect(decodeServerSettings({}).threadGroups).toEqual([]);
  });

  it("drops bad entries alone instead of failing the settings", () => {
    const settings = decodeServerSettings({
      threadGroups: [
        drover,
        { id: "", name: "No id", tags: [] },
        "not a group",
        { id: "g-ops", name: "Ops", tags: ["infra", "falco"] },
      ],
    });
    expect(settings.threadGroups).toEqual([
      drover,
      { id: "g-ops", name: "Ops", tags: ["infra", "falco"], match: "any" },
    ]);
  });

  it("round-trips through encode", () => {
    const settings = decodeServerSettings({ threadGroups: [drover] });
    expect(decodeServerSettings(encodeServerSettings(settings)).threadGroups).toEqual([drover]);
  });

  // Unforked desktop and mobile clients connect to the forked host and decode its settings
  // with the upstream schema, which has no threadGroups field.
  it("does not break a client whose schema lacks the field", () => {
    const forkedWire = encodeServerSettings(decodeServerSettings({ threadGroups: [drover] }));
    expect(forkedWire).toHaveProperty("threadGroups");
    const decoded = decodeUpstreamServerSettings(forkedWire);
    expect(decoded).not.toHaveProperty("threadGroups");
    expect(decoded.hideTaggedThreads).toBe(false);
  });

  it("patches replace the list and cap its length", () => {
    expect(decodePatch({ threadGroups: [drover] }).threadGroups).toEqual([drover]);
    expect(() =>
      decodePatch({
        threadGroups: Array.from({ length: THREAD_GROUPS_MAX + 1 }, (_, index) => ({
          ...drover,
          id: `g-${index}`,
        })),
      }),
    ).toThrow();
  });
});
