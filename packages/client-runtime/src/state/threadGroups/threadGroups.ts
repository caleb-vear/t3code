/**
 * Smart sidebar groups and thread tag helpers (personal fork feature). Pure functions only, so
 * web and mobile can share them and tests need no runtime.
 */
import {
  THREAD_GROUP_NAME_MAX_LENGTH,
  ThreadTag,
  type ThreadGroup,
  type ThreadGroupMatch,
} from "@t3tools/contracts";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

export type { ThreadGroup, ThreadGroupMatch };

/** The fields grouping reads from a thread; `source.tags` is where the shell keeps them. */
export interface GroupableThread {
  readonly source?: { readonly tags?: ReadonlyArray<string> | undefined } | undefined;
}

const NO_TAGS: ReadonlyArray<string> = [];

export function threadTagsOf(thread: GroupableThread): ReadonlyArray<string> {
  return thread.source?.tags ?? NO_TAGS;
}

function threadGroupMatches(
  group: Pick<ThreadGroup, "tags" | "match" | "projectKey">,
  tags: ReadonlyArray<string>,
  projectKey: string | null,
): boolean {
  if (group.projectKey !== undefined && group.projectKey !== projectKey) return false;
  if (group.tags.length === 0) return false;
  return group.match === "all"
    ? group.tags.every((tag) => tags.includes(tag))
    : group.tags.some((tag) => tags.includes(tag));
}

export interface ThreadGroupSection<T> {
  readonly group: ThreadGroup;
  readonly threads: readonly T[];
}

export interface ThreadGroupPartition<T> {
  readonly sections: ReadonlyArray<ThreadGroupSection<T>>;
  readonly ungrouped: readonly T[];
}

/**
 * Splits already-sorted threads into groups like mail rules: each thread goes to the first group
 * it matches, in group order, and keeps its relative order there. The rest are ungrouped.
 */
export function partitionThreadsByGroup<T extends GroupableThread>(
  threads: readonly T[],
  groups: ReadonlyArray<ThreadGroup>,
  projectKeyOf: (thread: T) => string | null = () => null,
): ThreadGroupPartition<T> {
  const buckets = groups.map((): T[] => []);
  const ungrouped: T[] = [];
  for (const thread of threads) {
    const tags = threadTagsOf(thread);
    const index =
      tags.length === 0
        ? -1
        : groups.findIndex((group) => threadGroupMatches(group, tags, projectKeyOf(thread)));
    if (index === -1) ungrouped.push(thread);
    else buckets[index]!.push(thread);
  }
  return {
    sections: groups.map((group, index) => ({ group, threads: buckets[index]! })),
    ungrouped,
  };
}

/** Every tag on the given threads, sorted case-insensitively, each spelling once. */
export function collectKnownThreadTags(
  threads: Iterable<GroupableThread>,
  extra: Iterable<string> = [],
): ReadonlyArray<string> {
  const tags = new Set<string>(extra);
  for (const thread of threads) {
    for (const tag of threadTagsOf(thread)) tags.add(tag);
  }
  return [...tags].sort((left, right) =>
    left.localeCompare(right, undefined, { sensitivity: "base" }),
  );
}

const decodeThreadTag = Schema.decodeUnknownOption(ThreadTag);

/** The tag the user typed, trimmed, or null when the server would reject it. */
export function parseThreadTag(input: string): string | null {
  return Option.getOrNull(decodeThreadTag(input.trim()));
}

export interface ThreadTagChange {
  readonly tag: string;
  readonly tagged: boolean;
}

/** `thread.tag.set` adds or removes one tag, so a new set becomes one command per change. */
export function planThreadTagChanges(
  current: ReadonlyArray<string>,
  next: ReadonlyArray<string>,
): ReadonlyArray<ThreadTagChange> {
  return [
    ...current.filter((tag) => !next.includes(tag)).map((tag) => ({ tag, tagged: false })),
    ...next
      .filter((tag, index) => !current.includes(tag) && next.indexOf(tag) === index)
      .map((tag) => ({ tag, tagged: true })),
  ];
}

/** Tags shown on a row: the first `max`, and how many more there are. */
/** A row's chips: `hidden` tags (its group's own) are left out before the cap and the count. */
export function visibleThreadTags(
  tags: ReadonlyArray<string>,
  hidden: ReadonlyArray<string> = NO_TAGS,
  max = 2,
): { readonly shown: ReadonlyArray<string>; readonly overflow: number } {
  const rest = hidden.length === 0 ? tags : tags.filter((tag) => !hidden.includes(tag));
  return rest.length <= max
    ? { shown: rest, overflow: 0 }
    : { shown: rest.slice(0, max), overflow: rest.length - max };
}

const TAG_HUE_STEPS = 12;

/**
 * A stable hue for a tag, so it reads the same on every device: FNV-1a with a murmur finalizer,
 * snapped to 12 steps because similar names land on near-identical raw hues.
 */
export function threadTagHue(tag: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < tag.length; index += 1) {
    hash ^= tag.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b);
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0xc2b2ae35);
  hash ^= hash >>> 16;
  return ((hash >>> 0) % TAG_HUE_STEPS) * (360 / TAG_HUE_STEPS);
}

export function threadGroupNameError(
  name: string,
  groups: ReadonlyArray<Pick<ThreadGroup, "id" | "name">>,
  editingId?: string,
): "empty" | "too-long" | "duplicate" | null {
  const trimmed = name.trim();
  if (trimmed === "") return "empty";
  if (trimmed.length > THREAD_GROUP_NAME_MAX_LENGTH) return "too-long";
  return groups.some(
    (group) => group.id !== editingId && group.name.toLowerCase() === trimmed.toLowerCase(),
  )
    ? "duplicate"
    : null;
}

/** Inserts or replaces a group by id, keeping order; a new group goes last. */
export function upsertThreadGroup(
  groups: ReadonlyArray<ThreadGroup>,
  group: ThreadGroup,
): ReadonlyArray<ThreadGroup> {
  const index = groups.findIndex((candidate) => candidate.id === group.id);
  if (index === -1) return [...groups, group];
  return groups.map((candidate, position) => (position === index ? group : candidate));
}

export function removeThreadGroup(
  groups: ReadonlyArray<ThreadGroup>,
  id: string,
): ReadonlyArray<ThreadGroup> {
  return groups.filter((group) => group.id !== id);
}

/** Moves a group one place up (-1) or down (+1); out-of-range moves return the list unchanged. */
export function moveThreadGroup(
  groups: ReadonlyArray<ThreadGroup>,
  id: string,
  offset: -1 | 1,
): ReadonlyArray<ThreadGroup> {
  const from = groups.findIndex((group) => group.id === id);
  const to = from + offset;
  if (from === -1 || to < 0 || to >= groups.length) return groups;
  const next = [...groups];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved!);
  return next;
}
