import type { ContextMenuItem } from "@t3tools/contracts";

import { collectionMessages } from "./messages";
import {
  findCollection,
  type CollectableProject,
  type ProjectCollections,
} from "./projectCollections";
import { openProjectCollectionDialog, projectCollectionActions } from "./store";

const ASSIGN_PREFIX = "custom:collection:";
const NEW_ID = "custom:collection-new";
const REMOVE_ID = "custom:collection-remove";

/** プロジェクトの右クリックメニューに足す項目。 */
export function projectCollectionMenuItems(
  collections: ProjectCollections,
  project: CollectableProject,
): ContextMenuItem[] {
  const m = collectionMessages();
  const current = findCollection(collections, project);
  return [
    {
      id: "custom:collections",
      label: m.addToGroup,
      children: [
        ...collections.map((collection) => ({
          id: `${ASSIGN_PREFIX}${collection.id}`,
          label: collection.name,
          checked: collection.id === current?.id,
        })),
        { id: NEW_ID, label: m.newGroup, separatorBefore: collections.length > 0 },
      ],
    },
    ...(current ? [{ id: REMOVE_ID, label: m.removeFromGroup }] : []),
  ];
}

/** 上の項目が選ばれたときだけ処理して true を返す。 */
export function runProjectCollectionMenuItem(
  value: string | null,
  project: CollectableProject,
): boolean {
  if (value === NEW_ID) openProjectCollectionDialog({ id: null, name: "", project });
  else if (value === REMOVE_ID) projectCollectionActions.assign(project, null);
  else if (value?.startsWith(ASSIGN_PREFIX))
    projectCollectionActions.assign(project, value.slice(ASSIGN_PREFIX.length));
  else return false;
  return true;
}
