import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import type { ContextMenuSource } from "@t3tools/contracts";
import { useState, type DragEvent } from "react";

import {
  resolveSidebarFolderDot,
  resolveThreadLastVisitedAt,
} from "../../components/Sidebar.logic";
import { CollapsibleSectionHeader } from "../../components/ui/collapsible-section-header";
import { contextMenuSourceOf } from "../../contextMenuSource";
import { cn } from "../../lib/utils";
import { readLocalApi } from "../../localApi";
import { useUiStateStore } from "../../uiStateStore";
import { collectionMessages } from "./messages";
import type { CollectableProject, ProjectCollection } from "./projectCollections";
import {
  openProjectCollectionDialog,
  projectCollectionActions,
  useProjectCollections,
  useProjectCollectionUi,
} from "./store";

const COLLECTION_DRAG_TYPE = "application/x-t3-custom-project-collection";

const DOT_CLASS_NAME = {
  attention: "bg-warning",
  failed: "bg-error",
  unread: "bg-success",
  working: "bg-info",
} as const;

export function projectCollectionRowId(id: string) {
  return `collection:${id}`;
}

function useDropTarget(accepts: boolean, onDrop: () => void) {
  const [isOver, setIsOver] = useState(false);
  if (isOver && !accepts) setIsOver(false);
  return {
    isOver,
    dropProps: {
      onDragOver: (event: DragEvent) => {
        if (!accepts) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        setIsOver(true);
      },
      onDragLeave: (event: DragEvent) => {
        if (
          event.relatedTarget instanceof Node &&
          event.currentTarget.contains(event.relatedTarget)
        )
          return;
        setIsOver(false);
      },
      onDrop: (event: DragEvent) => {
        if (!accepts) return;
        event.preventDefault();
        setIsOver(false);
        onDrop();
      },
    },
  };
}

interface ProjectDrag {
  readonly draggedProject: CollectableProject | undefined;
  /** 閉じたグループに入れると行が消えて dragend が届かないので、置いた時点で終わらせる。 */
  readonly onProjectDropped: () => void;
}

/** グループの見出し。クリックで開閉し、プロジェクトや別のグループを上に置ける。 */
export function ProjectCollectionHeader(
  props: ProjectDrag & {
    readonly collection: ProjectCollection;
    readonly hiddenThreads: readonly EnvironmentThreadShell[];
  },
) {
  const m = collectionMessages();
  const { collection, draggedProject, hiddenThreads } = props;
  const collections = useProjectCollections();
  const draggedCollectionId = useProjectCollectionUi((state) => state.draggedCollectionId);
  const lastVisitedAtById = useUiStateStore((state) => state.threadLastVisitedAtById);
  const { isOver, dropProps } = useDropTarget(
    draggedProject !== undefined ||
      (draggedCollectionId !== null && draggedCollectionId !== collection.id),
    () => {
      if (draggedProject) {
        projectCollectionActions.assign(draggedProject, collection.id);
        props.onProjectDropped();
      } else if (draggedCollectionId !== null) {
        projectCollectionActions.move(draggedCollectionId, collection.id);
      }
    },
  );
  const dot =
    hiddenThreads.length === 0
      ? null
      : resolveSidebarFolderDot(
          hiddenThreads.map((thread) => ({
            ...thread,
            lastVisitedAt: resolveThreadLastVisitedAt(
              thread.lastVisitedAt,
              lastVisitedAtById[scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id))],
            ),
          })),
        );

  const openMenu = async (position: { x: number; y: number }, source: ContextMenuSource) => {
    const api = readLocalApi();
    if (!api) return;
    const index = collections.findIndex((candidate) => candidate.id === collection.id);
    const previous = collections[index - 1];
    const next = collections[index + 1];
    const clicked = await api.contextMenu.show(
      [
        { id: "edit", label: m.editGroup },
        { id: "up", label: m.moveUp, disabled: !previous },
        { id: "down", label: m.moveDown, disabled: !next },
        { id: "new", label: m.newGroup, separatorBefore: true },
        { id: "delete", label: m.deleteGroup, destructive: true, separatorBefore: true },
      ],
      position,
      source,
    );
    if (clicked === "edit")
      openProjectCollectionDialog({ id: collection.id, name: collection.name });
    else if (clicked === "up" && previous)
      projectCollectionActions.move(collection.id, previous.id);
    else if (clicked === "down" && next) projectCollectionActions.move(collection.id, next.id);
    else if (clicked === "new") openProjectCollectionDialog({ id: null, name: "" });
    else if (
      clicked === "delete" &&
      (await api.dialogs.confirm(m.confirmDelete(collection.name), { variant: "destructive" }))
    )
      projectCollectionActions.remove(collection.id);
  };

  return (
    <li data-testid="project-collection" className="relative mt-2 list-none first:mt-0">
      <CollapsibleSectionHeader
        {...dropProps}
        data-sidebar-row={projectCollectionRowId(collection.id)}
        expanded={!collection.collapsed}
        tone={isOver ? "accent" : "emphasized"}
        draggable
        onDragStart={(event) => {
          event.dataTransfer.setData(COLLECTION_DRAG_TYPE, "");
          event.dataTransfer.effectAllowed = "move";
          useProjectCollectionUi.setState({ draggedCollectionId: collection.id });
        }}
        onDragEnd={() => useProjectCollectionUi.setState({ draggedCollectionId: null })}
        onClick={() => projectCollectionActions.toggle(collection.id)}
        onContextMenu={(event) => {
          event.preventDefault();
          void openMenu({ x: event.clientX, y: event.clientY }, contextMenuSourceOf(event));
        }}
        accessory={
          hiddenThreads.length > 0 ? (
            <span className="flex shrink-0 items-center gap-2 font-normal tabular-nums">
              {dot ? (
                <span className={cn("size-1.5 rounded-full", DOT_CLASS_NAME[dot])}>
                  <span className="sr-only">{m[dot]}</span>
                </span>
              ) : null}
              {hiddenThreads.length}
            </span>
          ) : undefined
        }
      >
        {collection.name}
      </CollapsibleSectionHeader>
    </li>
  );
}

/** グループに入っていないプロジェクトの見出し。ここに置くとグループから外れる。 */
export function UncollectedProjectsHeader(props: ProjectDrag) {
  const { draggedProject } = props;
  const { isOver, dropProps } = useDropTarget(draggedProject !== undefined, () => {
    if (!draggedProject) return;
    projectCollectionActions.assign(draggedProject, null);
    props.onProjectDropped();
  });
  return (
    <li
      {...dropProps}
      data-testid="uncollected-projects"
      className={cn(
        "mt-2 flex h-8 list-none items-center gap-2 px-2 text-xs font-medium",
        isOver ? "text-primary" : "text-sidebar-muted-foreground",
      )}
    >
      {collectionMessages().ungrouped}
      <span
        aria-hidden
        className={cn("h-px flex-1", isOver ? "bg-primary/50" : "bg-sidebar-border/50")}
      />
    </li>
  );
}
