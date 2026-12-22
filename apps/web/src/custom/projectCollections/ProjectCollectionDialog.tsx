import { useState } from "react";

import { DialogWindow } from "../../components/DialogWindow";
import { Button } from "../../components/ui/button";
import { Checkbox } from "../../components/ui/checkbox";
import {
  Dialog,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "../../components/ui/dialog";
import { Input } from "../../components/ui/input";
import type { SidebarProjectSnapshot } from "../../sidebarProjectGrouping";
import { collectionMessages } from "./messages";
import { findCollection } from "./projectCollections";
import { projectCollectionActions, useProjectCollections, useProjectCollectionUi } from "./store";

const close = () => useProjectCollectionUi.setState({ dialog: null });

/** グループの作成と編集。サイドバーに1つだけ置く。 */
export function ProjectCollectionDialogHost(props: {
  readonly projects: readonly SidebarProjectSnapshot[];
}) {
  const request = useProjectCollectionUi((state) => state.dialog);
  if (!request) return null;
  return (
    <DialogWindow key={request.id ?? "new"} onWindowClosed={close}>
      <ProjectCollectionDialog request={request} projects={props.projects} />
    </DialogWindow>
  );
}

function ProjectCollectionDialog(props: {
  readonly request: NonNullable<ReturnType<typeof useProjectCollectionUi.getState>["dialog"]>;
  readonly projects: readonly SidebarProjectSnapshot[];
}) {
  const m = collectionMessages();
  const { request, projects } = props;
  const collections = useProjectCollections();
  const [name, setName] = useState(request.name);
  // 触ったものだけを覚え、残りは今の所属から求める。
  const [changed, setChanged] = useState<ReadonlyMap<string, boolean>>(
    () => new Map(request.project ? [[request.project.projectKey, true]] : []),
  );
  const trimmedName = name.trim();
  const choices = projects.map((project) => {
    const current = findCollection(collections, project);
    return {
      project,
      other: current && current.id !== request.id ? current : undefined,
      selected:
        changed.get(project.projectKey) ?? (current !== undefined && current.id === request.id),
    };
  });
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogPopup className="sm:max-w-md">
        <form
          className="flex min-h-0 flex-col"
          onSubmit={(event) => {
            event.preventDefault();
            if (trimmedName.length === 0) return;
            projectCollectionActions.save({ id: request.id, name: trimmedName, choices });
            close();
          }}
        >
          <DialogHeader>
            <DialogTitle>{request.id === null ? m.createTitle : m.editTitle}</DialogTitle>
          </DialogHeader>
          <DialogPanel>
            <Input
              aria-label={m.groupName}
              placeholder={m.groupName}
              dir="auto"
              autoFocus
              value={name}
              maxLength={80}
              onChange={(event) => setName(event.target.value)}
            />
            <div role="group" aria-label={m.projects} className="mt-3 flex flex-col">
              {choices.map(({ project, other, selected }) => (
                <label
                  key={project.projectKey}
                  className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent"
                >
                  <Checkbox
                    checked={selected}
                    onCheckedChange={(checked) =>
                      setChanged((current) => new Map(current).set(project.projectKey, checked))
                    }
                  />
                  <span className="min-w-0 flex-1 truncate" dir="auto">
                    {project.displayName}
                  </span>
                  {other ? (
                    <span className="max-w-1/2 truncate text-xs text-muted-foreground">
                      {m.inOtherGroup(other.name)}
                    </span>
                  ) : null}
                </label>
              ))}
            </div>
          </DialogPanel>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={close}>
              {m.cancel}
            </Button>
            <Button type="submit" disabled={trimmedName.length === 0}>
              {request.id === null ? m.create : m.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogPopup>
    </Dialog>
  );
}
