import type { ScopedThreadRef } from "@t3tools/contracts";

// A plain store, so menus can open these dialogs without importing React.

export type ThreadGroupsDialogRequest =
  | { readonly mode: "manage" }
  | { readonly mode: "new"; readonly tags?: ReadonlyArray<string> }
  | { readonly mode: "edit"; readonly groupId: string };

export interface ThreadTagsDialogState {
  readonly tagEditor: ScopedThreadRef | null;
  readonly groups: ThreadGroupsDialogRequest | null;
}

let state: ThreadTagsDialogState = { tagEditor: null, groups: null };
const listeners = new Set<() => void>();

function setState(patch: Partial<ThreadTagsDialogState>) {
  state = { ...state, ...patch };
  for (const listener of listeners) listener();
}

export function subscribeThreadTagsDialogState(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function readThreadTagsDialogState(): ThreadTagsDialogState {
  return state;
}

/** Opens the tag picker for one thread; tags go to that thread's own environment. */
export function openThreadTagEditor(threadRef: ScopedThreadRef) {
  setState({ tagEditor: threadRef });
}

export function closeThreadTagEditor() {
  setState({ tagEditor: null });
}

export function openThreadGroupsDialog(request: ThreadGroupsDialogRequest) {
  setState({ groups: request });
}

export function closeThreadGroupsDialog() {
  setState({ groups: null });
}
