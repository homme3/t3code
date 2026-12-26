import type { EnvironmentProject } from "@t3tools/client-runtime/state/models";

import {
  findCollection,
  type CollectableProject,
  type ProjectCollections,
} from "../projectCollections/projectCollections";

export const ALL_PROJECTS = "all";
export const collectionFilter = (id: string) => `collection:${id}`;
export const projectFilter = (projectKey: string) => `project:${projectKey}`;

type ProjectRef = Pick<EnvironmentProject, "environmentId" | "id">;

export interface FilterableProject extends CollectableProject {
  readonly displayName: string;
  readonly memberProjects: ReadonlyArray<CollectableProject["memberProjects"][number] & ProjectRef>;
}

export const boardProjectKey = (environmentId: string, projectId: string) =>
  `${environmentId}:${projectId}`;

/** 選んだ対象の名前と、そこに入るプロジェクト。対象がもうなければ null で、全件を見せる。 */
export function resolveBoardFilter(
  value: string,
  collections: ProjectCollections,
  projects: ReadonlyArray<FilterableProject>,
): { readonly label: string; readonly projectKeys: ReadonlySet<string> } | null {
  const select = (label: string, members: ReadonlyArray<FilterableProject>) => ({
    label,
    projectKeys: new Set(
      members.flatMap((project) =>
        project.memberProjects.map((member) => boardProjectKey(member.environmentId, member.id)),
      ),
    ),
  });
  const collection = collections.find(({ id }) => collectionFilter(id) === value);
  if (collection) {
    return select(
      collection.name,
      projects.filter((project) => findCollection(collections, project)?.id === collection.id),
    );
  }
  const project = projects.find(({ projectKey }) => projectFilter(projectKey) === value);
  return project ? select(project.displayName, [project]) : null;
}
