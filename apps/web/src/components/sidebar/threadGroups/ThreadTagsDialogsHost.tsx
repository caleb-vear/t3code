import { scopedThreadKey } from "@t3tools/client-runtime/environment";
import { useSyncExternalStore } from "react";

import { ThreadGroupsDialog } from "./ThreadGroupsDialog";
import {
  readThreadTagsDialogState,
  subscribeThreadTagsDialogState,
} from "./threadGroupsDialogState";
import { ThreadTagEditorDialog } from "./ThreadTagEditorDialog";

/** Mounted once at the app root, so the sidebar, chat header and palette can all open these. */
export function ThreadTagsDialogsHost() {
  const { tagEditor, groups } = useSyncExternalStore(
    subscribeThreadTagsDialogState,
    readThreadTagsDialogState,
  );
  return (
    <>
      {tagEditor ? (
        <ThreadTagEditorDialog key={scopedThreadKey(tagEditor)} threadRef={tagEditor} />
      ) : null}
      {groups ? <ThreadGroupsDialog request={groups} /> : null}
    </>
  );
}
