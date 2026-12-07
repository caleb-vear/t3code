import {
  CommandId,
  ORCHESTRATION_V2_WS_METHODS,
  ThreadTag,
  type ThreadId,
} from "@t3tools/contracts";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Effect from "effect/Effect";
import type { Atom } from "effect/reactivity";

import type { EnvironmentRegistry } from "../../connection/registry.ts";
import { request } from "../../rpc/client.ts";
import { createEnvironmentCommand } from "../runtime.ts";
import type { ThreadTagChange } from "./threadGroups.ts";

export interface SetThreadTagsInput {
  readonly threadId: ThreadId;
  /** Applied in order; `thread.tag.set` adds or removes one tag per command. */
  readonly changes: ReadonlyArray<ThreadTagChange>;
}

/** Sends one `thread.tag.set` per change to the thread's own environment. */
const setThreadTags = Effect.fn("ThreadTagCommands.setThreadTags")(function* (
  input: SetThreadTagsInput,
) {
  const random = yield* SecureRandom.SecureRandom;
  for (const change of input.changes) {
    yield* request(ORCHESTRATION_V2_WS_METHODS.dispatchCommand, {
      type: "thread.tag.set",
      commandId: CommandId.make(yield* random.uuidV4()),
      threadId: input.threadId,
      tag: ThreadTag.make(change.tag),
      tagged: change.tagged,
    });
  }
});

export function createThreadTagCommandAtoms<R, E>(
  runtime: Atom.AtomRuntime<EnvironmentRegistry | SecureRandom.SecureRandom | R, E>,
) {
  return {
    setTags: createEnvironmentCommand(runtime, {
      label: "environment-data:commands:thread:set-tags",
      execute: setThreadTags,
      concurrency: {
        mode: "serial" as const,
        key: ({ environmentId, input }) => JSON.stringify([environmentId, input.threadId]),
      },
    }),
  };
}
