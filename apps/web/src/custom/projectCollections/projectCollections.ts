import * as Schema from "effect/Schema";

/** ユーザーが決めた、サイドバーのプロジェクトのまとまり。画面上の呼び名は「グループ」。 */
const ProjectCollection = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  collapsed: Schema.Boolean,
  projectKeys: Schema.Array(Schema.String),
});
export type ProjectCollection = typeof ProjectCollection.Type;

export const ProjectCollections = Schema.Array(ProjectCollection);
export type ProjectCollections = typeof ProjectCollections.Type;

export interface CollectableProject {
  readonly projectKey: string;
  readonly memberProjects: ReadonlyArray<{ readonly physicalProjectKey: string }>;
}

// projectKey は本体の「リポジトリごとにまとめる」設定で変わるので、実体のキーも一緒に覚える。
function keysOf(project: CollectableProject): string[] {
  return [
    ...new Set([
      project.projectKey,
      ...project.memberProjects.map((member) => member.physicalProjectKey),
    ]),
  ];
}

export function findCollection(
  collections: ProjectCollections,
  project: CollectableProject,
): ProjectCollection | undefined {
  const keys = keysOf(project);
  return collections.find((collection) => keys.some((key) => collection.projectKeys.includes(key)));
}

/** `id` が null ならグループから外す。1つのプロジェクトが入るグループは1つだけ。 */
export function assignProject(
  collections: ProjectCollections,
  project: CollectableProject,
  id: string | null,
): ProjectCollections {
  const keys = keysOf(project);
  return collections.map((collection) => {
    const rest = collection.projectKeys.filter((key) => !keys.includes(key));
    if (collection.id === id) return { ...collection, projectKeys: [...rest, ...keys] };
    return rest.length === collection.projectKeys.length
      ? collection
      : { ...collection, projectKeys: rest };
  });
}

/** 名前と中身を保存する。グループがなければ末尾に作る。 */
export function saveCollection(
  collections: ProjectCollections,
  input: {
    readonly id: string;
    readonly name: string;
    /** 選択肢に出したプロジェクトだけを変える。未接続のマシンのプロジェクトは所属を保つ。 */
    readonly choices: ReadonlyArray<{
      readonly project: CollectableProject;
      readonly selected: boolean;
    }>;
  },
): ProjectCollections {
  const exists = collections.some((collection) => collection.id === input.id);
  let next: ProjectCollections = exists
    ? collections.map((collection) =>
        collection.id === input.id ? { ...collection, name: input.name } : collection,
      )
    : [...collections, { id: input.id, name: input.name, collapsed: false, projectKeys: [] }];
  for (const { project, selected } of input.choices) {
    const isMember = findCollection(next, project)?.id === input.id;
    if (selected !== isMember) next = assignProject(next, project, selected ? input.id : null);
  }
  return next;
}

/** `id` のグループを `targetId` の位置へ動かす。 */
export function moveCollection(
  collections: ProjectCollections,
  id: string,
  targetId: string,
): ProjectCollections {
  const from = collections.findIndex((collection) => collection.id === id);
  const to = collections.findIndex((collection) => collection.id === targetId);
  if (from < 0 || to < 0 || from === to) return collections;
  const next = [...collections];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

interface FolderLike<TThread> {
  readonly group: CollectableProject;
  readonly threads: readonly TThread[];
  readonly hiddenThreads: readonly TThread[];
}

export type ProjectCollectionEntry<TThread, TFolder> =
  | {
      readonly kind: "collection";
      readonly collection: ProjectCollection;
      /** 閉じている間も見せておく、開いているスレッド。 */
      readonly threads: readonly TThread[];
      readonly hiddenThreads: readonly TThread[];
    }
  | { readonly kind: "uncollected" }
  | { readonly kind: "folder"; readonly folder: TFolder };

export function arrangeFolders<TThread, TFolder extends FolderLike<TThread>>(input: {
  readonly folders: readonly TFolder[];
  readonly collections: ProjectCollections;
  readonly isOpenThread: (thread: TThread) => boolean;
  readonly showEmptyCollections: boolean;
}): {
  readonly folders: readonly TFolder[];
  readonly entries: ReadonlyArray<ProjectCollectionEntry<TThread, TFolder>>;
} {
  const membersById = new Map<string | undefined, TFolder[]>();
  for (const folder of input.folders) {
    const id = findCollection(input.collections, folder.group)?.id;
    const members = membersById.get(id);
    if (members) members.push(folder);
    else membersById.set(id, [folder]);
  }
  const folders: TFolder[] = [];
  const entries: Array<ProjectCollectionEntry<TThread, TFolder>> = [];
  const pushFolders = (members: readonly TFolder[]) => {
    folders.push(...members);
    for (const folder of members) entries.push({ kind: "folder", folder });
  };
  for (const collection of input.collections) {
    const members = membersById.get(collection.id) ?? [];
    if (members.length === 0 && !input.showEmptyCollections) continue;
    if (!collection.collapsed) {
      entries.push({ kind: "collection", collection, threads: [], hiddenThreads: [] });
      pushFolders(members);
      continue;
    }
    const openOnly = members.map((folder) => ({
      ...folder,
      threads: folder.threads.filter(input.isOpenThread),
    }));
    folders.push(...openOnly);
    entries.push({
      kind: "collection",
      collection,
      threads: openOnly.flatMap((folder) => folder.threads),
      hiddenThreads: members.flatMap((folder) => [
        ...folder.threads.filter((thread) => !input.isOpenThread(thread)),
        ...folder.hiddenThreads,
      ]),
    });
  }
  const uncollected = membersById.get(undefined) ?? [];
  if (entries.length > 0 && uncollected.length > 0) entries.push({ kind: "uncollected" });
  pushFolders(uncollected);
  return { folders, entries };
}
