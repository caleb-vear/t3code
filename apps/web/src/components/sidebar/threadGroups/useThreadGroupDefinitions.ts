import type { ThreadGroup } from "@t3tools/contracts";

import {
  usePrimarySettings,
  usePrimarySettingsAvailable,
  useUpdatePrimarySettings,
} from "../../../hooks/useSettings";

const NO_GROUPS: ReadonlyArray<ThreadGroup> = [];

/**
 * Group definitions live in the primary (host) environment's server settings, so every device
 * served by that host sees the same groups.
 */
export function useThreadGroupDefinitions() {
  const groups = usePrimarySettings((settings) => settings.threadGroups ?? NO_GROUPS);
  const canEdit = usePrimarySettingsAvailable();
  const updateSettings = useUpdatePrimarySettings();
  const save = (next: ReadonlyArray<ThreadGroup>) => updateSettings({ threadGroups: next });
  return { groups, canEdit, save };
}
