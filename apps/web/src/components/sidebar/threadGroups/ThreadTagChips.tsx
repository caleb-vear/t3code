import {
  threadTagHue,
  visibleThreadTags,
} from "@t3tools/client-runtime/state/thread-groups/threadGroups";
import type { CSSProperties } from "react";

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

/** A thread's tags on its sidebar row: two at most, then a count of the rest. */
export function ThreadTagChips(props: { tags: ReadonlyArray<string> | undefined }) {
  const tags = props.tags ?? [];
  if (tags.length === 0) return null;
  const { shown, overflow } = visibleThreadTags(tags);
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
