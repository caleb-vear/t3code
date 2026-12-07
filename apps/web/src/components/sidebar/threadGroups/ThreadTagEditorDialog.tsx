import { thrownErrorMessage } from "@t3tools/client-runtime/errors";
import {
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import {
  collectKnownThreadTags,
  threadTagsOf,
} from "@t3tools/client-runtime/state/thread-groups/threadGroups";
import type { ScopedThreadRef } from "@t3tools/contracts";
import { T, useGT, useMessages } from "gt-react";
import { useState } from "react";

import { useQuietThreadShells, useServerConfigs, useThreadShell } from "../../../state/entities";
import { useAtomCommand } from "../../../state/use-atom-command";
import { Button } from "../../ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "../../ui/dialog";
import { toastManager } from "../../ui/toast";
import { closeThreadTagEditor } from "./threadGroupsDialogState";
import { ThreadTagPicker } from "./ThreadTagPicker";
import { threadTagCommands } from "./threadTagState";
import { serverSupportsThreadTags } from "./threadTagSupport";
import { useThreadGroupDefinitions } from "./useThreadGroupDefinitions";

/** Picks a thread's tags. Each check sends `thread.tag.set` to the thread's own environment. */
export function ThreadTagEditorDialog(props: { threadRef: ScopedThreadRef }) {
  const gt = useGT();
  const m = useMessages();
  const thread = useThreadShell(props.threadRef);
  const threads = useQuietThreadShells();
  const { groups } = useThreadGroupDefinitions();
  const supported = serverSupportsThreadTags(useServerConfigs().get(props.threadRef.environmentId));
  const setTags = useAtomCommand(threadTagCommands.setTags, { reportFailure: false });
  // Local until the server echoes the change, so quick clicks never flicker back.
  const [pending, setPending] = useState<ReadonlyMap<string, boolean>>(() => new Map());
  const serverTags = thread === null ? [] : threadTagsOf(thread);
  const selected = [
    ...serverTags.filter((tag) => pending.get(tag) !== false),
    ...[...pending].flatMap(([tag, tagged]) => (tagged && !serverTags.includes(tag) ? [tag] : [])),
  ];
  const knownTags = collectKnownThreadTags(
    threads,
    groups.flatMap((group) => group.tags),
  );
  const toggle = async (tag: string, tagged: boolean) => {
    setPending((current) => new Map(current).set(tag, tagged));
    const result = await setTags({
      environmentId: props.threadRef.environmentId,
      input: { threadId: props.threadRef.threadId, changes: [{ tag, tagged }] },
    });
    setPending((current) => {
      const next = new Map(current);
      next.delete(tag);
      return next;
    });
    if (result._tag === "Failure" && !isAtomCommandInterrupted(result)) {
      toastManager.add({
        type: "error",
        title: tagged ? gt`Could not add tag` : gt`Could not remove tag`,
        description:
          thrownErrorMessage(squashAtomCommandFailure(result), m) ??
          gt`This thread's server may be too old for tags. Update it and try again.`,
      });
    }
  };
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) closeThreadTagEditor();
      }}
    >
      <DialogPopup className="sm:max-w-sm" data-testid="thread-tag-editor">
        <DialogHeader>
          <DialogTitle>
            <T>Tags</T>
          </DialogTitle>
          <DialogDescription>
            {thread?.title ?? gt`This thread has not loaded yet.`}
          </DialogDescription>
        </DialogHeader>
        <DialogPanel>
          {supported ? null : (
            <p role="status" className="text-sm text-muted-foreground">
              <T>This thread's server is too old for tags. Update it to tag this thread.</T>
            </p>
          )}
          <ThreadTagPicker
            autoFocus
            knownTags={knownTags}
            selected={selected}
            disabled={thread === null || !supported}
            onToggle={(tag, checked) => void toggle(tag, checked)}
          />
        </DialogPanel>
        <DialogFooter>
          <Button type="button" onClick={closeThreadTagEditor}>
            <T>Done</T>
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
