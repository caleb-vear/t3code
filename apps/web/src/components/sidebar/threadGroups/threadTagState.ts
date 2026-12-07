import { createThreadTagCommandAtoms } from "@t3tools/client-runtime/state/thread-groups/threadTagCommands";

import { connectionAtomRuntime } from "../../../connection/runtime";

export const threadTagCommands = createThreadTagCommandAtoms(connectionAtomRuntime);
