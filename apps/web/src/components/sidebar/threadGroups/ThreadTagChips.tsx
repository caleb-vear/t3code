import {
  threadTagHue,
  visibleThreadTags,
} from "@t3tools/client-runtime/state/thread-groups/threadGroups";
import { createContext, type CSSProperties, type ReactNode, use } from "react";

import { cn } from "~/lib/utils";
import { Badge } from "../../ui/badge";

export function threadTagColor(tag: string): string {
  return `hsl(${threadTagHue(tag)} 70% 50%)`;
}

export function ThreadTagChip(props: { tag: string; className?: string }) {
  return (
    <Badge
      variant="label"
      size="sm"
      className={cn("max-w-24 min-w-0", props.className)}
      style={{ "--label": threadTagColor(props.tag) } as CSSProperties}
    >
      <span className="truncate">{props.tag}</span>
    </Badge>
  );
}

const NO_HIDDEN_TAGS: ReadonlyArray<string> = [];
const HiddenThreadTags = createContext(NO_HIDDEN_TAGS);

/** Rows inside a tag group skip the group's own tags, which its header already names. */
export function HideThreadTags(props: { tags: ReadonlyArray<string>; children: ReactNode }) {
  return <HiddenThreadTags value={props.tags}>{props.children}</HiddenThreadTags>;
}

/** A thread's tags on its sidebar row: two at most, then a count of the rest. */
export function ThreadTagChips(props: { tags: ReadonlyArray<string> | undefined }) {
  const hidden = use(HiddenThreadTags);
  const { shown, overflow } = visibleThreadTags(props.tags ?? NO_HIDDEN_TAGS, hidden);
  if (shown.length === 0 && overflow === 0) return null;
  return (
    <span
      data-testid="sidebar-thread-tags"
      className="pointer-events-none inline-flex min-w-0 shrink items-center gap-1 overflow-hidden"
    >
      {shown.map((tag) => (
        <ThreadTagChip key={tag} tag={tag} />
      ))}
      {overflow > 0 ? (
        <span className="shrink-0 text-2xs tabular-nums text-secondary-label">+{overflow}</span>
      ) : null}
    </span>
  );
}
