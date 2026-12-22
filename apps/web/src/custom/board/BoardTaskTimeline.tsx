import { CheckIcon, CircleDotIcon, CircleIcon } from "lucide-react";
import { useState } from "react";

import { Button } from "../../components/ui/button";
import { cn } from "../../lib/utils";
import type { TaskListPlan } from "../../session-logic";
import { visibleSteps } from "./board";
import { boardMessages } from "./messages";

const STEP_ICON = { pending: CircleIcon, running: CircleDotIcon, completed: CheckIcon };
const STEP_COLOR = {
  pending: "text-muted-foreground/40",
  running: "text-primary",
  completed: "text-success",
};

export function BoardTaskTimeline({ plan }: { readonly plan: TaskListPlan }) {
  const [expanded, setExpanded] = useState(false);
  const copy = boardMessages();
  const total = plan.steps.length;
  const { done, start, steps } = visibleSteps(plan.steps, expanded);
  return (
    <div className="flex flex-col gap-2 text-xs">
      <div className="flex items-center gap-2">
        <div aria-hidden className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-success"
            style={{ width: `${(done / total) * 100}%` }}
          />
        </div>
        <span className="shrink-0 text-muted-foreground tabular-nums">
          {copy.steps(done, total)}
        </span>
      </div>
      <ol start={start + 1} className="flex flex-col">
        {steps.map((step, index) => {
          const Icon = STEP_ICON[step.status];
          return (
            <li key={step.id} className="relative flex min-w-0 gap-2 pb-1.5 last:pb-0">
              {index < steps.length - 1 ? (
                <span aria-hidden className="absolute top-4 bottom-0 left-[6.5px] w-px bg-border" />
              ) : null}
              <span
                aria-hidden
                className={cn("flex h-4 shrink-0 items-center", STEP_COLOR[step.status])}
              >
                <Icon className="size-3.5" />
              </span>
              <span
                className={cn(
                  "min-w-0 flex-1 wrap-anywhere",
                  step.status === "running" ? "text-foreground" : "text-muted-foreground",
                )}
              >
                <span className="sr-only">{copy.stepStatus[step.status]}: </span>
                {step.text}
              </span>
            </li>
          );
        })}
      </ol>
      {expanded || steps.length < total ? (
        <div className="relative z-10 self-start">
          <Button
            size="micro"
            variant="ghost-muted"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? copy.showFewerSteps : copy.showAllSteps(total)}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
