import {
  collectKnownThreadTags,
  moveThreadGroup,
  removeThreadGroup,
  threadGroupNameError,
  upsertThreadGroup,
} from "@t3tools/client-runtime/state/thread-groups/threadGroups";
import type { ThreadGroup, ThreadGroupMatch } from "@t3tools/contracts";
import { T, useGT } from "gt-react";
import { ArrowDownIcon, ArrowUpIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useId, useState } from "react";

import { useSidebarProjectGroups } from "../../../hooks/useSidebarProjectGroups";
import { randomUUID } from "../../../lib/utils";
import { useQuietThreadShells } from "../../../state/entities";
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
import { Input } from "../../ui/input";
import { Label } from "../../ui/label";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "../../ui/select";
import { Toggle, ToggleGroup } from "../../ui/toggle-group";
import {
  closeThreadGroupsDialog,
  openThreadGroupsDialog,
  type ThreadGroupsDialogRequest,
} from "./threadGroupsDialogState";
import { ThreadTagChip } from "./ThreadTagChips";
import { ThreadTagPicker } from "./ThreadTagPicker";
import { useThreadGroupDefinitions } from "./useThreadGroupDefinitions";

const ANY_PROJECT = "__any__";

function newGroupId() {
  return `group-${randomUUID()}`;
}

/** Create, edit, reorder and delete the sidebar's tag groups. */
export function ThreadGroupsDialog(props: { request: ThreadGroupsDialogRequest }) {
  const { request } = props;
  const gt = useGT();
  const { groups, save } = useThreadGroupDefinitions();
  const editing =
    request.mode === "edit" ? groups.find((g) => g.id === request.groupId) : undefined;
  const showForm = request.mode === "new" || editing !== undefined;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) closeThreadGroupsDialog();
      }}
    >
      <DialogPopup className="sm:max-w-md" data-testid="thread-groups-dialog">
        {showForm ? (
          <ThreadGroupForm
            // A fresh form per group, so switching groups never keeps another's edits.
            key={editing?.id ?? "new"}
            group={editing}
            initialTags={request.mode === "new" ? (request.tags ?? []) : []}
            groups={groups}
            onSave={(group) => {
              save(upsertThreadGroup(groups, group));
              openThreadGroupsDialog({ mode: "manage" });
            }}
            onDelete={
              editing
                ? () => {
                    save(removeThreadGroup(groups, editing.id));
                    openThreadGroupsDialog({ mode: "manage" });
                  }
                : undefined
            }
            onCancel={() =>
              groups.length === 0
                ? closeThreadGroupsDialog()
                : openThreadGroupsDialog({ mode: "manage" })
            }
          />
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>
                <T>Thread groups</T>
              </DialogTitle>
              <DialogDescription>
                <T>
                  Threads go to the first group whose tags they match. Pinned, working, snoozed and
                  settled threads keep their own sections.
                </T>
              </DialogDescription>
            </DialogHeader>
            <DialogPanel>
              {groups.length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-foreground">
                  <T>No groups yet.</T>
                </p>
              ) : (
                <ul className="flex flex-col gap-1" aria-label={gt`Groups`}>
                  {groups.map((group, index) => (
                    <li
                      key={group.id}
                      className="flex items-center gap-2 rounded-md border border-border px-2 py-1.5"
                    >
                      <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <span className="truncate text-sm font-medium">{group.name}</span>
                        <span className="flex min-w-0 flex-wrap items-center gap-1">
                          <span className="text-2xs text-muted-foreground">
                            {group.match === "all" ? gt`All of` : gt`Any of`}
                          </span>
                          {group.tags.map((tag) => (
                            <ThreadTagChip key={tag} tag={tag} />
                          ))}
                        </span>
                      </div>
                      <Button
                        size="icon-xs"
                        variant="ghost-muted"
                        aria-label={gt`Move ${{ name: group.name }} up`}
                        disabled={index === 0}
                        onClick={() => save(moveThreadGroup(groups, group.id, -1))}
                      >
                        <ArrowUpIcon />
                      </Button>
                      <Button
                        size="icon-xs"
                        variant="ghost-muted"
                        aria-label={gt`Move ${{ name: group.name }} down`}
                        disabled={index === groups.length - 1}
                        onClick={() => save(moveThreadGroup(groups, group.id, 1))}
                      >
                        <ArrowDownIcon />
                      </Button>
                      <Button
                        size="icon-xs"
                        variant="ghost-muted"
                        aria-label={gt`Edit ${{ name: group.name }}`}
                        onClick={() => openThreadGroupsDialog({ mode: "edit", groupId: group.id })}
                      >
                        <PencilIcon />
                      </Button>
                      <Button
                        size="icon-xs"
                        variant="ghost-destructive"
                        aria-label={gt`Delete ${{ name: group.name }}`}
                        onClick={() => save(removeThreadGroup(groups, group.id))}
                      >
                        <Trash2Icon />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </DialogPanel>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                className="sm:mr-auto"
                onClick={() => openThreadGroupsDialog({ mode: "new" })}
              >
                <PlusIcon />
                <T>New group</T>
              </Button>
              <Button type="button" onClick={closeThreadGroupsDialog}>
                <T>Done</T>
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogPopup>
    </Dialog>
  );
}

function ThreadGroupForm(props: {
  group: ThreadGroup | undefined;
  initialTags: ReadonlyArray<string>;
  groups: ReadonlyArray<ThreadGroup>;
  onSave: (group: ThreadGroup) => void;
  onDelete: (() => void) | undefined;
  onCancel: () => void;
}) {
  const gt = useGT();
  const id = useId();
  const threads = useQuietThreadShells();
  const projects = useSidebarProjectGroups();
  const [name, setName] = useState(props.group?.name ?? "");
  const [tags, setTags] = useState<ReadonlyArray<string>>(props.group?.tags ?? props.initialTags);
  const [match, setMatch] = useState<ThreadGroupMatch>(props.group?.match ?? "any");
  const [projectKey, setProjectKey] = useState(props.group?.projectKey ?? ANY_PROJECT);
  const [submitted, setSubmitted] = useState(false);
  const nameError = threadGroupNameError(name, props.groups, props.group?.id);
  const knownTags = collectKnownThreadTags(
    threads,
    props.groups.flatMap((group) => group.tags),
  );
  const projectItems: Record<string, string> = { [ANY_PROJECT]: gt`Any project` };
  for (const project of projects) projectItems[project.projectKey] = project.displayName;
  return (
    <form
      className="flex min-h-0 flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        setSubmitted(true);
        if (nameError !== null || tags.length === 0) return;
        props.onSave({
          id: props.group?.id ?? newGroupId(),
          name: name.trim(),
          tags,
          match,
          ...(projectKey === ANY_PROJECT ? {} : { projectKey }),
        });
      }}
    >
      <DialogHeader>
        <DialogTitle>{props.group ? <T>Edit group</T> : <T>New group</T>}</DialogTitle>
        <DialogDescription>
          <T>Threads with these tags appear under this group in the sidebar.</T>
        </DialogDescription>
      </DialogHeader>
      <DialogPanel>
        <div className="flex flex-col gap-4">
          <Label className="flex flex-col items-stretch" htmlFor={`${id}-name`}>
            <T>Name</T>
            <Input
              nativeInput
              id={`${id}-name`}
              autoFocus
              value={name}
              placeholder={gt`Agent leads`}
              aria-invalid={(submitted && nameError !== null) || undefined}
              onChange={(event) => setName(event.target.value)}
            />
          </Label>
          {submitted && nameError !== null ? (
            <p role="alert" className="-mt-2 text-xs text-destructive-foreground">
              {nameError === "duplicate"
                ? gt`A group with this name already exists.`
                : nameError === "too-long"
                  ? gt`Use 80 characters or fewer.`
                  : gt`Enter a name for this group.`}
            </p>
          ) : null}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium">
                <T>Tags</T>
              </span>
              <ToggleGroup
                aria-label={gt`Match`}
                size="sm"
                value={[match]}
                onValueChange={(next) => {
                  const value = next[0];
                  if (value === "any" || value === "all") setMatch(value);
                }}
              >
                <Toggle value="any">
                  <T context="match any of the tags">Any</T>
                </Toggle>
                <Toggle value="all">
                  <T context="match all of the tags">All</T>
                </Toggle>
              </ToggleGroup>
            </div>
            <ThreadTagPicker
              label={gt`Filter or add a tag for this group`}
              knownTags={knownTags}
              selected={tags}
              onToggle={(tag, checked) =>
                setTags((current) =>
                  checked
                    ? current.includes(tag)
                      ? current
                      : [...current, tag]
                    : current.filter((candidate) => candidate !== tag),
                )
              }
            />
            {submitted && tags.length === 0 ? (
              <p role="alert" className="text-xs text-destructive-foreground">
                <T>Choose at least one tag.</T>
              </p>
            ) : null}
          </div>
          <Label className="flex flex-col items-stretch" htmlFor={`${id}-project`}>
            <T>Project</T>
            <Select
              value={projectKey}
              items={projectItems}
              onValueChange={(value) => {
                if (typeof value === "string") setProjectKey(value);
              }}
            >
              <SelectTrigger id={`${id}-project`} className="min-w-0">
                <SelectValue />
              </SelectTrigger>
              <SelectPopup>
                {Object.entries(projectItems).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectPopup>
            </Select>
          </Label>
        </div>
      </DialogPanel>
      <DialogFooter>
        {props.onDelete ? (
          <Button
            type="button"
            variant="ghost-destructive"
            className="sm:mr-auto"
            onClick={props.onDelete}
          >
            <Trash2Icon />
            <T>Delete group</T>
          </Button>
        ) : null}
        <Button type="button" variant="outline" onClick={props.onCancel}>
          <T>Cancel</T>
        </Button>
        <Button type="submit">
          <T>Save group</T>
        </Button>
      </DialogFooter>
    </form>
  );
}
