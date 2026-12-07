/**
 * Smart sidebar groups built from thread tags (personal fork feature).
 *
 * Groups live in the host's server settings under `threadGroups`. Upstream clients decode
 * `ServerSettings` with Effect's default `onExcessProperty: "ignore"`, so they drop the key
 * instead of failing; see threadGroups.test.ts.
 */
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as SchemaTransformation from "effect/SchemaTransformation";

import { TrimmedNonEmptyString } from "./baseSchemas.ts";
import { ThreadTag } from "./threadTags.ts";

export const THREAD_GROUP_NAME_MAX_LENGTH = 80;
export const THREAD_GROUPS_MAX = 50;

/** `any`: a thread with at least one of the tags. `all`: a thread with every tag. */
export const ThreadGroupMatch = Schema.Literals(["any", "all"]);
export type ThreadGroupMatch = typeof ThreadGroupMatch.Type;

export const ThreadGroup = Schema.Struct({
  id: TrimmedNonEmptyString.check(Schema.isMaxLength(64)),
  name: TrimmedNonEmptyString.check(Schema.isMaxLength(THREAD_GROUP_NAME_MAX_LENGTH)),
  tags: Schema.Array(ThreadTag),
  match: ThreadGroupMatch.pipe(Schema.withDecodingDefault(Effect.succeed("any" as const))),
  /** A sidebar project key; the group then only takes that project's threads. */
  projectKey: Schema.optionalKey(TrimmedNonEmptyString),
});
export type ThreadGroup = typeof ThreadGroup.Type;

const decodeThreadGroupOption = Schema.decodeUnknownOption(ThreadGroup);

/** Stored groups. A bad entry drops alone, so a hand edit or later rule never resets the list. */
export const StoredThreadGroups = Schema.Array(Schema.Unknown).pipe(
  Schema.decodeTo(
    Schema.Array(ThreadGroup),
    SchemaTransformation.transform<
      ReadonlyArray<typeof ThreadGroup.Encoded>,
      ReadonlyArray<unknown>
    >({
      decode: (values) =>
        values
          .filter((value) => Option.isSome(decodeThreadGroupOption(value)))
          .slice(0, THREAD_GROUPS_MAX) as ReadonlyArray<typeof ThreadGroup.Encoded>,
      encode: (values) => values,
    }),
  ),
  Schema.withDecodingDefault(Effect.succeed([])),
);

/** Spread into `ServerSettings`. */
export const ThreadGroupSettingsFields = {
  threadGroups: StoredThreadGroups,
};

/** Spread into `ServerSettingsPatch`; a patch replaces the whole ordered list. */
export const ThreadGroupSettingsPatchFields = {
  threadGroups: Schema.optionalKey(
    Schema.Array(ThreadGroup).check(Schema.isMaxLength(THREAD_GROUPS_MAX)),
  ),
};
