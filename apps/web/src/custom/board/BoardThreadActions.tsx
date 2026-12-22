import { AuthOrchestrationOperateScope, type ScopedThreadRef } from "@t3tools/contracts";
import { useState } from "react";

import { Button } from "../../components/ui/button";
import { useThreadActionMenu } from "../../hooks/useThreadActionMenu";
import { useEnvironmentScope } from "../../state/session";
import { boardMessages } from "./messages";

type BoardAction = "settle" | "unsettle" | "archive" | "delete";

/** 確認・取り消し・失敗の通知は、スレッドのメニューと同じ処理に任せる。 */
export function BoardThreadActions({
  threadRef,
  actions,
}: {
  threadRef: ScopedThreadRef;
  actions: ReadonlyArray<BoardAction>;
}) {
  const copy = boardMessages();
  const permitted = useEnvironmentScope(threadRef.environmentId, AuthOrchestrationOperateScope);
  const { readMenu } = useThreadActionMenu({
    threadRef,
    projectCwd: null,
    canShareWithGuest: false,
  });
  const [running, setRunning] = useState(false);
  const run = async (action: BoardAction) => {
    setRunning(true);
    await readMenu()?.run(action);
    setRunning(false);
  };
  return (
    <div className="relative z-10 flex flex-wrap gap-1.5 self-start">
      {actions.map((action) => (
        <Button
          key={action}
          size="xs"
          variant={action === "delete" ? "destructive-outline" : "outline"}
          disabled={running || !permitted}
          onClick={() => void run(action)}
        >
          {copy[action]}
        </Button>
      ))}
    </div>
  );
}
