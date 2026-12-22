import { filterVisibleThreadListThreads } from "@t3tools/client-runtime/state/thread-list";
import { scopedThreadKey } from "@t3tools/client-runtime/environment";

import { resolveThreadLastVisitedAt, useSnoozeWakeClock } from "../../components/Sidebar.logic";
import { SidebarInset } from "../../components/ui/sidebar";
import {
  WorkspaceBreadcrumb,
  WorkspaceBreadcrumbItem,
  WorkspaceBreadcrumbText,
} from "../../components/WorkspaceBreadcrumb";
import { WorkspacePageHeader } from "../../components/WorkspacePageHeader";
import { isElectron } from "../../env";
import { useNowMinute } from "../../hooks/useNowMinute";
import { workspaceAreaProps } from "../../lib/workspaceFocus";
import {
  useAllEnvironmentShellsBootstrapped,
  useDelegatedUnderParent,
  useProjects,
  useQuietThreadShells,
} from "../../state/entities";
import { useUiStateStore } from "../../uiStateStore";
import { arrangeBoard, BOARD_COLUMNS, SETTLED_LIMIT } from "./board";
import { BoardCard } from "./BoardCard";
import { boardMessages } from "./messages";

export function BoardPage() {
  const copy = boardMessages();
  const threads = useQuietThreadShells();
  const delegatedUnderParent = useDelegatedUnderParent();
  const bootstrapped = useAllEnvironmentShellsBootstrapped();
  const projects = useProjects();
  const localVisits = useUiStateStore((state) => state.threadLastVisitedAtById);
  const minuteMs = Date.parse(`${useNowMinute()}:00.000Z`);
  const nowMs = Math.max(minuteMs, useSnoozeWakeClock(threads));
  const projectByKey = new Map(
    projects.map((project) => [`${project.environmentId}:${project.id}`, project]),
  );
  const columns = arrangeBoard(
    filterVisibleThreadListThreads(threads, { delegatedUnderParent }),
    new Date(nowMs).toISOString(),
    (thread) =>
      resolveThreadLastVisitedAt(
        thread.lastVisitedAt,
        localVisits[scopedThreadKey({ environmentId: thread.environmentId, threadId: thread.id })],
      ),
  );
  return (
    <SidebarInset
      {...workspaceAreaProps("board", 1)}
      className="h-dvh min-h-0 overflow-hidden overscroll-y-none"
    >
      <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-background">
        <WorkspacePageHeader electron={isElectron} className="border-b">
          <WorkspaceBreadcrumb ariaLabel={copy.board} className="flex-1">
            <WorkspaceBreadcrumbItem current>
              <WorkspaceBreadcrumbText>{copy.board}</WorkspaceBreadcrumbText>
            </WorkspaceBreadcrumbItem>
          </WorkspaceBreadcrumb>
        </WorkspacePageHeader>
        <div className="flex min-h-0 flex-1 gap-3 overflow-x-auto p-3">
          {BOARD_COLUMNS.map((id) => {
            const all = columns[id];
            const cards = id === "settled" ? all.slice(0, SETTLED_LIMIT) : all;
            return (
              <section
                key={id}
                aria-labelledby={`board-column-${id}`}
                className="flex min-h-0 w-60 min-w-60 flex-1 flex-col rounded-xl bg-muted/40"
              >
                <h2
                  id={`board-column-${id}`}
                  className="flex shrink-0 items-center gap-2 px-3 py-2.5 text-sm font-medium"
                >
                  {copy.columns[id]}
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {cards.length}
                    {all.length > cards.length ? "+" : ""}
                  </span>
                </h2>
                <div
                  data-board-column
                  className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-2 pb-2"
                >
                  {cards.length === 0 ? (
                    <p className="px-1 py-2 text-xs text-muted-foreground">
                      {bootstrapped ? copy.empty : copy.loading}
                    </p>
                  ) : (
                    cards.map((card) => (
                      <BoardCard
                        key={`${card.thread.environmentId}:${card.thread.id}`}
                        card={card}
                        project={projectByKey.get(
                          `${card.thread.environmentId}:${card.thread.projectId}`,
                        )}
                        nowMs={nowMs}
                      />
                    ))
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </SidebarInset>
  );
}
