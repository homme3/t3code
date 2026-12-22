import { describe, expect, it } from "vite-plus/test";

import {
  arrangeFolders,
  assignProject,
  findCollection,
  moveCollection,
  saveCollection,
  type ProjectCollections,
} from "./projectCollections";

const project = (key: string) => ({
  projectKey: key,
  memberProjects: [{ physicalProjectKey: `local:/${key}` }],
});
const collection = (id: string, projectKeys: string[] = [], collapsed = false) => ({
  id,
  name: id,
  collapsed,
  projectKeys,
});
const folder = (key: string, threads: string[], hiddenThreads: string[] = []) => ({
  group: project(key),
  threads,
  hiddenThreads,
});
const arrange = (
  collections: ProjectCollections,
  folders: ReturnType<typeof folder>[],
  showEmptyCollections = true,
) => {
  const result = arrangeFolders<string, ReturnType<typeof folder>>({
    folders,
    collections,
    isOpenThread: (thread) => thread === "open",
    showEmptyCollections,
  });
  return {
    threads: result.folders.flatMap((entry) => entry.threads),
    rows: result.entries.map((entry) =>
      entry.kind === "folder"
        ? entry.folder.group.projectKey
        : entry.kind === "collection"
          ? `[${entry.collection.id}]`
          : "[]",
    ),
    entries: result.entries,
  };
};

describe("プロジェクトの出し入れ", () => {
  it("別のグループに入れると元のグループから外れ、null で外せる", () => {
    const inA = assignProject([collection("a"), collection("b")], project("x"), "a");
    const inB = assignProject(inA, project("x"), "b");
    expect(inB[0]!.projectKeys).toEqual([]);
    expect(findCollection(inB, project("x"))?.id).toBe("b");
    expect(findCollection(assignProject(inB, project("x"), null), project("x"))).toBeUndefined();
  });

  it("本体のまとめ方の設定で projectKey が変わっても所属を保つ", () => {
    const saved = assignProject([collection("a")], project("x"), "a");
    expect(findCollection(saved, { ...project("x"), projectKey: "github.com/me/x" })?.id).toBe("a");
  });

  it("編集で外せるのは選択肢に出たプロジェクトだけ", () => {
    const saved = saveCollection([collection("a", ["x", "offline"])], {
      id: "a",
      name: "仕事",
      choices: [
        { project: project("x"), selected: false },
        { project: project("y"), selected: true },
      ],
    });
    expect(saved).toEqual([{ ...collection("a", ["offline", "y", "local:/y"]), name: "仕事" }]);
  });
});

it("グループを上下どちらへも動かせる", () => {
  const all = [collection("a"), collection("b"), collection("c")];
  expect(moveCollection(all, "a", "c").map(({ id }) => id)).toEqual(["b", "c", "a"]);
  expect(moveCollection(all, "c", "a").map(({ id }) => id)).toEqual(["c", "a", "b"]);
});

describe("並び", () => {
  it("グループ順に並べ、残りを最後に置く", () => {
    const { rows, threads } = arrange(
      [collection("b", ["y"]), collection("empty"), collection("a", ["x"])],
      [folder("x", ["1"]), folder("z", ["2"]), folder("y", ["3"])],
    );
    expect(rows).toEqual(["[b]", "y", "[empty]", "[a]", "x", "[]", "z"]);
    expect(threads).toEqual(["3", "1", "2"]);
  });

  it("グループがなければ本体の並びのまま", () => {
    expect(arrange([], [folder("x", []), folder("y", [])]).rows).toEqual(["x", "y"]);
  });

  it("絞り込み中は空のグループを出さない", () => {
    expect(arrange([collection("a")], [folder("x", [])], false).rows).toEqual(["x"]);
  });

  it("閉じたグループは開いているスレッドだけを残す", () => {
    const { rows, threads, entries } = arrange(
      [collection("a", ["x", "y"], true)],
      [folder("x", ["1", "open"], ["2"]), folder("y", ["3"])],
    );
    expect(rows).toEqual(["[a]"]);
    expect(threads).toEqual(["open"]);
    expect(entries[0]).toMatchObject({ threads: ["open"], hiddenThreads: ["1", "2", "3"] });
  });
});
