import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { partitionThreadsByGroup } from "@t3tools/client-runtime/state/thread-groups/threadGroups";
import * as Schema from "effect/Schema";

import { useLocalStorage } from "../../../hooks/useLocalStorage";
import type { SidebarProjectSnapshot } from "../../../sidebarProjectGrouping";
import { useThreadGroupDefinitions } from "./useThreadGroupDefinitions";

const COLLAPSED_GROUPS_KEY = "t3code:sidebar:thread-groups-collapsed";
const CollapsedGroupIds = Schema.Array(Schema.String);
const NO_COLLAPSED_IDS: ReadonlyArray<string> = [];
export const UNGROUPED_SECTION_ID = "ungrouped";

export interface SidebarThreadGroupSection {
  /** A group id, or UNGROUPED_SECTION_ID. */
  readonly id: string;
  /** Null for the ungrouped section, which the header names itself. */
  readonly name: string | null;
  /** The group's own tags, which its rows leave off their chips. */
  readonly hiddenTags: ReadonlyArray<string>;
  readonly collapsed: boolean;
  /** Every thread in the section. */
  readonly count: number;
  /** The rows to draw: all of them, or only the open thread while collapsed. */
  readonly threads: readonly EnvironmentThreadShell[];
}

/** The sidebar tree row of a group header; its rows name it as their parent. */
export function sidebarThreadGroupRowId(sectionId: string) {
  return `thread-group:${sectionId}`;
}

function threadShellKey(thread: Pick<EnvironmentThreadShell, "environmentId" | "id">) {
  return scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id));
}

/**
 * Active threads split into the user's tag groups, or null when no groups are defined or project
 * folders already organise the list. Empty groups are left out.
 */
export function useSidebarThreadGroups(input: {
  readonly activeThreads: readonly EnvironmentThreadShell[];
  readonly routeRowThreadKey: string | null;
  /** Null turns grouping off, as boring mode's project folders do. */
  readonly projectGroups: readonly SidebarProjectSnapshot[] | null;
}): {
  readonly sections: readonly SidebarThreadGroupSection[];
  readonly toggle: (sectionId: string) => void;
} | null {
  const { groups } = useThreadGroupDefinitions();
  const [collapsedIds, setCollapsedIds] = useLocalStorage(
    COLLAPSED_GROUPS_KEY,
    NO_COLLAPSED_IDS,
    CollapsedGroupIds,
  );
  if (input.projectGroups === null || groups.length === 0) return null;
  const projectKeyByPhysicalKey = new Map<string, string>();
  for (const project of input.projectGroups) {
    for (const ref of project.memberProjectRefs) {
      projectKeyByPhysicalKey.set(`${ref.environmentId}:${ref.projectId}`, project.projectKey);
    }
  }
  const partition = partitionThreadsByGroup(
    input.activeThreads,
    groups,
    (thread) => projectKeyByPhysicalKey.get(`${thread.environmentId}:${thread.projectId}`) ?? null,
  );
  const section = (
    id: string,
    name: string | null,
    hiddenTags: ReadonlyArray<string>,
    threads: readonly EnvironmentThreadShell[],
  ): SidebarThreadGroupSection => {
    const collapsed = collapsedIds.includes(id);
    return {
      id,
      name,
      hiddenTags,
      collapsed,
      count: threads.length,
      // A closed group still lists the open thread, as closed shelves and folders do.
      threads: collapsed
        ? threads.filter((thread) => threadShellKey(thread) === input.routeRowThreadKey)
        : threads,
    };
  };
  const sections = partition.sections
    .filter((entry) => entry.threads.length > 0)
    .map((entry) => section(entry.group.id, entry.group.name, entry.group.tags, entry.threads));
  if (partition.ungrouped.length > 0) {
    sections.push(section(UNGROUPED_SECTION_ID, null, [], partition.ungrouped));
  }
  return {
    sections,
    toggle: (sectionId) =>
      setCollapsedIds((current) =>
        current.includes(sectionId)
          ? current.filter((id) => id !== sectionId)
          : [...current, sectionId],
      ),
  };
}
