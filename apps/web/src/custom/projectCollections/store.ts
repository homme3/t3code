import { create } from "zustand";

import { useLocalStorage, writeLocalStorageValue } from "../../hooks/useLocalStorage";
import { randomUUID } from "../../lib/utils";
import {
  assignProject,
  moveCollection,
  ProjectCollections,
  saveCollection,
  type CollectableProject,
} from "./projectCollections";

const STORAGE_KEY = "t3code:custom:project-collections:v1";
const NO_COLLECTIONS: ProjectCollections = [];

export function useProjectCollections(): ProjectCollections {
  return useLocalStorage(STORAGE_KEY, NO_COLLECTIONS, ProjectCollections)[0];
}

function update(change: (collections: ProjectCollections) => ProjectCollections) {
  writeLocalStorageValue(STORAGE_KEY, change, NO_COLLECTIONS, ProjectCollections);
}

export const projectCollectionActions = {
  save: (
    input: Omit<Parameters<typeof saveCollection>[1], "id"> & { readonly id: string | null },
  ) =>
    update((collections) =>
      saveCollection(collections, { ...input, id: input.id ?? randomUUID() }),
    ),
  remove: (id: string) =>
    update((collections) => collections.filter((collection) => collection.id !== id)),
  toggle: (id: string) =>
    update((collections) =>
      collections.map((collection) =>
        collection.id === id ? { ...collection, collapsed: !collection.collapsed } : collection,
      ),
    ),
  move: (id: string, targetId: string) =>
    update((collections) => moveCollection(collections, id, targetId)),
  assign: (project: CollectableProject, id: string | null) =>
    update((collections) => assignProject(collections, project, id)),
};

/** 開いているダイアログ。`id` が null なら新規作成。 */
interface DialogRequest {
  readonly id: string | null;
  readonly name: string;
  /** 新規作成のとき、最初から選んでおくプロジェクト。 */
  readonly project?: CollectableProject;
}

export const useProjectCollectionUi = create<{
  readonly dialog: DialogRequest | null;
  readonly draggedCollectionId: string | null;
}>(() => ({ dialog: null, draggedCollectionId: null }));

export function openProjectCollectionDialog(dialog: DialogRequest) {
  useProjectCollectionUi.setState({ dialog });
}
