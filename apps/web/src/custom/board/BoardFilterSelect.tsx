import {
  Select,
  SelectGroup,
  SelectGroupLabel,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
import type { ProjectCollections } from "../projectCollections/projectCollections";
import {
  ALL_PROJECTS,
  collectionFilter,
  type FilterableProject,
  projectFilter,
} from "./boardFilter";
import { boardMessages } from "./messages";

export function BoardFilterSelect({
  value,
  label,
  collections,
  projects,
  onChange,
}: {
  readonly value: string;
  readonly label: string;
  readonly collections: ProjectCollections;
  readonly projects: ReadonlyArray<FilterableProject>;
  readonly onChange: (value: string) => void;
}) {
  const copy = boardMessages();
  return (
    <Select value={value} onValueChange={(next) => onChange(next ?? ALL_PROJECTS)}>
      <SelectTrigger
        aria-label={copy.filter}
        size="compact"
        variant="ghost"
        className="w-auto max-w-60 min-w-0"
      >
        <SelectValue>{label}</SelectValue>
      </SelectTrigger>
      <SelectPopup align="end" alignItemWithTrigger={false}>
        <SelectItem value={ALL_PROJECTS}>{copy.allProjects}</SelectItem>
        {collections.length > 0 ? (
          <SelectGroup>
            <SelectGroupLabel>{copy.groups}</SelectGroupLabel>
            {collections.map((collection) => (
              <SelectItem key={collection.id} value={collectionFilter(collection.id)}>
                {collection.name}
              </SelectItem>
            ))}
          </SelectGroup>
        ) : null}
        <SelectGroup>
          <SelectGroupLabel>{copy.projects}</SelectGroupLabel>
          {projects.map((project) => (
            <SelectItem key={project.projectKey} value={projectFilter(project.projectKey)}>
              {project.displayName}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectPopup>
    </Select>
  );
}
