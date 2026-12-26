import type {
  EnvironmentProject,
  EnvironmentThreadShell,
} from "@t3tools/client-runtime/state/models";
import type { ScopedThreadRef } from "@t3tools/contracts";
import { Link } from "@tanstack/react-router";
import { useMessages } from "gt-react";
import { useState } from "react";

import { ProjectFavicon } from "../../components/ProjectFavicon";
import { Badge } from "../../components/ui/badge";
import { observeIntersection } from "../../lib/observeIntersection";
import { findLatestTaskList } from "../../session-logic";
import { useQuietThreadProjection } from "../../state/entities";
import { buildThreadRouteParams } from "../../threadRoutes";
import { formatRelativeTimeLabel } from "../../timestampFormat";
import type { BoardCardModel } from "./board";
import { BoardReply } from "./BoardReply";
import { BoardRequests } from "./BoardRequests";
import { BoardTaskTimeline } from "./BoardTaskTimeline";
import { BoardThreadActions } from "./BoardThreadActions";
import { boardMessages } from "./messages";

function CardTasks({ threadRef }: { threadRef: ScopedThreadRef }) {
  const plan = findLatestTaskList(useQuietThreadProjection(threadRef)?.projection ?? null);
  return plan === null ? null : <BoardTaskTimeline plan={plan} />;
}

function statusBadge({ thread, status, unread }: BoardCardModel<EnvironmentThreadShell>) {
  const copy = boardMessages();
  if (status === "ready") {
    if (thread.hasActionableProposedPlan)
      return { label: copy.planReady, variant: "info" as const };
    return unread
      ? { label: copy.unread, variant: "success" as const }
      : { label: copy.status.ready, variant: "secondary" as const };
  }
  const label = copy.status[status];
  if (status === "failed" || status === "limited") return { label, variant: "error" as const };
  if (status === "approval" || status === "input" || status === "action" || status === "request")
    return { label, variant: "warning" as const };
  return { label, variant: "info" as const };
}

export function BoardCard({
  card,
  project,
  nowMs,
}: {
  readonly card: BoardCardModel<EnvironmentThreadShell>;
  readonly project: EnvironmentProject | undefined;
  readonly nowMs: number;
}) {
  const m = useMessages();
  // スレッドの詳細は重いので、見えているカードだけ購読する。外したカードは高さを保ち、スクロール位置をずらさない。
  const [view, setView] = useState<{ visible: boolean; height?: number }>({ visible: false });
  const observe = (element: HTMLElement | null) => {
    if (element === null) return undefined;
    return observeIntersection(
      element,
      (entry) =>
        setView(
          entry.isIntersecting
            ? { visible: true }
            : { visible: false, height: entry.boundingClientRect.height },
        ),
      { root: element.closest("[data-board-column]"), rootMargin: "160px 0px" },
    );
  };
  const { thread, status } = card;
  const threadRef = { environmentId: thread.environmentId, threadId: thread.id };
  const badge = statusBadge(card);
  const needsResponse = status === "approval" || status === "input" || status === "action";
  const stopped = status === "ready" || status === "failed" || status === "limited";
  return (
    <article
      ref={observe}
      style={view.visible ? undefined : { minHeight: view.height }}
      className="relative flex shrink-0 flex-col gap-2 rounded-lg border border-border bg-card p-3 text-card-foreground hover:border-foreground/25"
    >
      <div className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
        {project ? <ProjectFavicon project={project} className="size-3.5" defer /> : null}
        <span className="min-w-0 flex-1 truncate">{project?.title}</span>
        <span className="shrink-0 tabular-nums">
          {formatRelativeTimeLabel(thread.updatedAt, nowMs, m)}
        </span>
      </div>
      <h3 className="text-sm font-medium wrap-anywhere">
        <Link
          to="/$environmentId/$threadId"
          params={buildThreadRouteParams(threadRef)}
          className="outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
        >
          {thread.title}
        </Link>
      </h3>
      <div>
        <Badge size="sm" variant={badge.variant}>
          {badge.label}
        </Badge>
      </div>
      {status === "failed" && thread.runtime?.lastError ? (
        <p className="line-clamp-3 text-xs text-destructive-foreground wrap-anywhere">
          {thread.runtime.lastError}
        </p>
      ) : null}
      {view.visible ? <CardTasks threadRef={threadRef} /> : null}
      {view.visible && needsResponse ? (
        <BoardRequests
          threadRef={threadRef}
          ownRequest={thread.hasPendingApprovals || thread.hasPendingUserInput}
        />
      ) : null}
      {view.visible && stopped && thread.settledOverride !== "settled" ? (
        <BoardReply thread={thread} />
      ) : null}
      {thread.settledOverride === "settled" ? (
        <BoardThreadActions threadRef={threadRef} actions={["unsettle", "archive", "delete"]} />
      ) : stopped ? (
        <BoardThreadActions threadRef={threadRef} actions={["settle"]} />
      ) : null}
    </article>
  );
}
