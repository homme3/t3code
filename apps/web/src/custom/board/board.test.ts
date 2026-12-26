import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { describe, expect, it } from "vite-plus/test";

import { arrangeBoard, latestReply, visibleSteps } from "./board";
import { collectionFilter, projectFilter, resolveBoardFilter } from "./boardFilter";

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

describe("resolveBoardFilter", () => {
  const project = (name: string, ...environments: string[]) =>
    ({
      projectKey: name,
      displayName: name,
      memberProjects: environments.map((environmentId) => ({
        environmentId,
        id: name,
        physicalProjectKey: `${environmentId}/${name}`,
      })),
    }) as never;
  const projects = [project("a", "mac", "vps"), project("b", "mac"), project("c", "mac")];
  const collections = [{ id: "work", name: "仕事", collapsed: false, projectKeys: ["a", "mac/b"] }];
  const resolve = (value: string) => {
    const filter = resolveBoardFilter(value, collections, projects);
    return filter && [filter.label, ...filter.projectKeys];
  };

  it("グループは中の全プロジェクト、プロジェクトは全マシンの分を対象にする", () => {
    expect(resolve(collectionFilter("work"))).toEqual(["仕事", "mac:a", "vps:a", "mac:b"]);
    expect(resolve(projectFilter("a"))).toEqual(["a", "mac:a", "vps:a"]);
  });

  it("消えたグループを選んだままなら絞り込まない", () => {
    expect(resolve(collectionFilter("deleted"))).toBeNull();
  });
});

describe("latestReply", () => {
  it("書きかけ・空・ユーザーの発言を飛ばす", () => {
    const message = (id: string, role: string, text: string, streaming = false) => ({
      id,
      role,
      text,
      streaming,
    });
    expect(
      latestReply([
        message("old", "assistant", "前"),
        message("reply", "assistant", "答え"),
        message("blank", "assistant", " "),
        message("ask", "user", "次"),
        message("partial", "assistant", "途中", true),
      ] as never)?.id,
    ).toBe("reply");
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
