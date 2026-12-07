import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { useGT } from "gt-react";
import { memo, type ReactNode } from "react";

import { CollapsibleSectionHeader } from "../../ui/collapsible-section-header";
import { openThreadGroupsDialog } from "./threadGroupsDialogState";
import { HideThreadTags } from "./ThreadTagChips";
import {
  sidebarThreadGroupRowId,
  type SidebarThreadGroupSection,
  UNGROUPED_SECTION_ID,
} from "./useSidebarThreadGroups";

/** A tag group's header in the sidebar: name, thread count, and a collapse chevron. */
const SidebarThreadGroupHeader = memo(function SidebarThreadGroupHeader(props: {
  section: SidebarThreadGroupSection;
  onToggle: (sectionId: string) => void;
}) {
  const gt = useGT();
  const { section } = props;
  const label = section.name ?? gt({ context: "sidebar section for untagged threads" })`Ungrouped`;
  return (
    <li
      data-testid="sidebar-thread-group"
      data-thread-group={section.id}
      className="relative mx-0.5 mt-1 h-8 list-none first:mt-0"
    >
      <CollapsibleSectionHeader
        data-sidebar-row={sidebarThreadGroupRowId(section.id)}
        expanded={!section.collapsed}
        onClick={() => props.onToggle(section.id)}
        onContextMenu={(event) => {
          if (section.id === UNGROUPED_SECTION_ID) return;
          event.preventDefault();
          openThreadGroupsDialog({ mode: "edit", groupId: section.id });
        }}
        accessory={<span className="font-normal tabular-nums">{section.count}</span>}
      >
        {label}
      </CollapsibleSectionHeader>
    </li>
  );
});

/** Each group's header followed by its rows, for the sidebar list. */
export function threadGroupSectionItems(
  groups: {
    readonly sections: readonly SidebarThreadGroupSection[];
    readonly toggle: (sectionId: string) => void;
  },
  renderRow: (thread: EnvironmentThreadShell, groupRow: string) => ReactNode,
): ReactNode[] {
  return groups.sections.flatMap((section) => [
    <SidebarThreadGroupHeader
      key={`thread-group:${section.id}`}
      section={section}
      onToggle={groups.toggle}
    />,
    ...section.threads.map((thread) => (
      <HideThreadTags
        key={scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id))}
        tags={section.hiddenTags}
      >
        {renderRow(thread, sidebarThreadGroupRowId(section.id))}
      </HideThreadTags>
    )),
  ]);
}
