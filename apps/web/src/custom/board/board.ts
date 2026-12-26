import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { effectiveSnoozed } from "@t3tools/client-runtime/state/thread-settled";
import {
  hasUnseenCompletion,
  resolveThreadListRowStatus,
  type ThreadListStatus,
} from "@t3tools/client-runtime/state/thread-status";
import type { OrchestrationV2ConversationMessage } from "@t3tools/contracts";

import type { TaskListPlan } from "../../session-logic";

export const BOARD_COLUMNS = ["input", "working", "failed", "ready", "settled"] as const;
export type BoardColumnId = (typeof BOARD_COLUMNS)[number];

export const SETTLED_LIMIT = 20;

type BoardThread = Pick<EnvironmentThreadShell, "settledOverride" | "settledAt" | "updatedAt"> &
  Parameters<typeof resolveThreadListRowStatus>[0] &
  Parameters<typeof effectiveSnoozed>[0];

export interface BoardCardModel<T> {
  readonly thread: T;
  readonly status: ThreadListStatus;
  readonly unread: boolean;
}

function columnForStatus(status: ThreadListStatus): BoardColumnId {
  switch (status) {
    case "approval":
    case "input":
    case "action":
    case "request":
      return "input";
    case "failed":
    case "limited":
      return "failed";
    case "ready":
      return "ready";
    // 接続の状態が付くのは実行中のスレッドだけなので、切断中も実行中の列に残す。
    default:
      return "working";
  }
}

const newestFirst = (left: string, right: string) => Date.parse(right) - Date.parse(left);

export function arrangeBoard<T extends BoardThread>(
  threads: ReadonlyArray<T>,
  now: string,
  lastVisitedAt: (thread: T) => string | undefined,
): Record<BoardColumnId, ReadonlyArray<BoardCardModel<T>>> {
  const columns: Record<BoardColumnId, BoardCardModel<T>[]> = {
    input: [],
    working: [],
    failed: [],
    ready: [],
    settled: [],
  };
  for (const thread of threads) {
    if (effectiveSnoozed(thread, { now })) continue;
    const seen = { ...thread, lastVisitedAt: lastVisitedAt(thread) };
    const status = resolveThreadListRowStatus(seen);
    const column = thread.settledOverride === "settled" ? "settled" : columnForStatus(status);
    columns[column].push({ thread, status, unread: hasUnseenCompletion(seen) });
  }
  for (const id of BOARD_COLUMNS) {
    columns[id].sort((left, right) =>
      id === "settled"
        ? newestFirst(
            left.thread.settledAt ?? left.thread.updatedAt,
            right.thread.settledAt ?? right.thread.updatedAt,
          )
        : newestFirst(left.thread.updatedAt, right.thread.updatedAt),
    );
  }
  return columns;
}

type PlanSteps = TaskListPlan["steps"];

const COLLAPSED_STEP_COUNT = 4;

/** 折りたたみ時に見せる範囲。いまの手順の1つ前から並べ、終わりに近いときは末尾に寄せる。 */
export function visibleSteps(steps: PlanSteps, expanded: boolean) {
  const done = steps.filter((step) => step.status === "completed").length;
  if (expanded || steps.length <= COLLAPSED_STEP_COUNT) return { done, start: 0, steps };
  const running = steps.findIndex((step) => step.status === "running");
  const next = running >= 0 ? running : steps.findIndex((step) => step.status === "pending");
  const current = next >= 0 ? next : steps.length - 1;
  const start = Math.max(0, Math.min(current - 1, steps.length - COLLAPSED_STEP_COUNT));
  return { done, start, steps: steps.slice(start, start + COLLAPSED_STEP_COUNT) };
}

/** 書き終わった最後の返答。 */
export function latestReply(
  messages: ReadonlyArray<
    Pick<OrchestrationV2ConversationMessage, "id" | "role" | "text" | "streaming">
  >,
) {
  return (
    messages.findLast(
      (message) => message.role === "assistant" && !message.streaming && message.text.trim() !== "",
    ) ?? null
  );
}
