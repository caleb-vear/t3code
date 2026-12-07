import { useGT } from "gt-react";
import { LayersIcon } from "lucide-react";

import { Menu, MenuItem, MenuItemLabel, MenuPopup, MenuTrigger } from "../../ui/menu";
import { SidebarHeaderIconButton } from "../SidebarThreadHeader";
import { openThreadGroupsDialog } from "./threadGroupsDialogState";
import { useThreadGroupDefinitions } from "./useThreadGroupDefinitions";

/** The sidebar header's entry point for tag groups. */
export function SidebarThreadGroupsMenu() {
  const gt = useGT();
  const { groups, canEdit } = useThreadGroupDefinitions();
  if (!canEdit) return null;
  return (
    <Menu>
      <MenuTrigger
        render={
          <SidebarHeaderIconButton
            label={gt`Thread groups`}
            data-testid="sidebar-thread-groups-menu"
          />
        }
      >
        <LayersIcon />
      </MenuTrigger>
      <MenuPopup align="end">
        <MenuItem onClick={() => openThreadGroupsDialog({ mode: "new" })}>
          <MenuItemLabel>{gt`New group…`}</MenuItemLabel>
        </MenuItem>
        <MenuItem
          disabled={groups.length === 0}
          onClick={() => openThreadGroupsDialog({ mode: "manage" })}
        >
          <MenuItemLabel>{gt`Manage groups…`}</MenuItemLabel>
        </MenuItem>
      </MenuPopup>
    </Menu>
  );
}
