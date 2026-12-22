import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { describe, expect, it } from "vite-plus/test";

import { arrangeBoard, visibleSteps } from "./board";

const NOW = "2026-01-02T00:00:00.000Z";

const thread = (id: string, overrides: Record<string, unknown> = {}) =>
  ({
    id,
    hasPendingApprovals: false,
    hasPendingUserInput: false,
    pendingSubagentRequest: null,
    runtime: null,
    latestRun: null,
    settledOverride: null,
    settledAt: null,
    snoozedUntil: null,
    snoozedAt: null,
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  }) as unknown as EnvironmentThreadShell;

const arrange = (threads: EnvironmentThreadShell[]) =>
  Object.fromEntries(
    Object.entries(arrangeBoard(threads, NOW, () => undefined)).map(([column, cards]) => [
      column,
      cards.map((card) => card.thread.id),
    ]),
  );

describe("arrangeBoard", () => {
  it("作業状態ごとの列に分け、スヌーズ中は出さない", () => {
    expect(
      arrange([
        thread("idle"),
        thread("running", { runtime: { status: "running" } }),
        thread("offline", { runtime: { status: "running" }, connectionPhase: "offline" }),
        thread("asks", { runtime: { status: "running" }, hasPendingUserInput: true }),
        thread("broken", { runtime: { status: "failed" } }),
        thread("settled", { settledOverride: "settled" }),
        thread("snoozed", { snoozedUntil: "2026-01-03T00:00:00.000Z", snoozedAt: NOW }),
      ]),
    ).toEqual({
      input: ["asks"],
      working: ["running", "offline"],
      failed: ["broken"],
      ready: ["idle"],
      settled: ["settled"],
    });
  });

  it("新しく動いたものから並べる", () => {
    expect(
      arrange([thread("old"), thread("new", { updatedAt: "2026-01-01T12:00:00.000Z" })]).ready,
    ).toEqual(["new", "old"]);
  });
});

describe("visibleSteps", () => {
  const steps = (...statuses: ("pending" | "running" | "completed")[]) =>
    statuses.map((status, index) => ({ id: String(index), text: String(index), status })) as never;

  it("完了数を数え、いまの手順のまわりだけを見せる", () => {
    const list = steps("completed", "completed", "completed", "running", "pending", "pending");
    expect(visibleSteps(list, false)).toMatchObject({ done: 3, start: 2 });
    expect(visibleSteps(list, true).steps).toHaveLength(6);
  });

  it("全部終わっていれば末尾を見せる", () => {
    const list = steps("completed", "completed", "completed", "completed", "completed");
    const shown = visibleSteps(list, false);
    expect(shown).toMatchObject({ done: 5, start: 1 });
    expect(shown.steps).toHaveLength(4);
  });
});
