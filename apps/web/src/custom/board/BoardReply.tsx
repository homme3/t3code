import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { sideThreadComposer, sideThreadKindOf } from "@t3tools/client-runtime/side-thread";
import {
  AuthOrchestrationOperateScope,
  missingWorkspacePath,
  type ScopedThreadRef,
} from "@t3tools/contracts";
import { useMessages } from "gt-react";
import { useState } from "react";

import ChatMarkdown from "../../components/ChatMarkdown";
import { markdownPlainText } from "../../components/chat/timelineMinimapItems";
import { threadHandoffSendBlockReason } from "../../components/chat/ThreadHandoffBanner";
import { Button } from "../../components/ui/button";
import { Textarea } from "../../components/ui/textarea";
import { newMessageId } from "../../lib/utils";
import { useConnectedEnvironmentIds } from "../../state/environments";
import { useQuietThreadProjection } from "../../state/entities";
import { useEnvironmentScope } from "../../state/session";
import { startComposerTurn } from "../../state/threads";
import { useOrchestrationCommand } from "../../state/use-orchestration-command";
import { setBoardReplyDraft, useBoardReplyDrafts } from "./answerDrafts";
import { latestReply } from "./board";
import { boardMessages } from "./messages";
import { useResponder } from "./useResponder";

const PREVIEW_LENGTH = 400;
/** 1段落でこれより短ければ、折りたたんだ表示に全文が収まる。 */
const SHORT_REPLY_LENGTH = 80;

function LatestReply({ threadRef, text }: { threadRef: ScopedThreadRef; text: string }) {
  const copy = boardMessages();
  const [expanded, setExpanded] = useState(false);
  const hasMore = text.length > SHORT_REPLY_LENGTH || text.trim().includes("\n");
  const preview = markdownPlainText(text.slice(0, PREVIEW_LENGTH));
  return (
    <section aria-label={copy.latestReply} className="flex flex-col gap-1">
      {expanded ? (
        <div className="relative z-10 max-h-80 overflow-y-auto rounded-lg border border-border bg-background p-2.5">
          <ChatMarkdown
            text={text}
            cwd={undefined}
            threadRef={threadRef}
            className="text-xs text-foreground"
          />
        </div>
      ) : (
        <p className="line-clamp-4 text-xs text-muted-foreground wrap-anywhere">{preview}</p>
      )}
      {hasMore ? (
        <div className="relative z-10 self-start">
          <Button
            size="micro"
            variant="ghost-muted"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? copy.showFewerSteps : copy.showFullReply}
          </Button>
        </div>
      ) : null}
    </section>
  );
}

/** 止まっているセッションの最後の返答と、次の指示の送信欄。モデルと権限はセッションの設定に従う。 */
export function BoardReply({ thread }: { readonly thread: EnvironmentThreadShell }) {
  const m = useMessages();
  const copy = boardMessages();
  const { environmentId, id: threadId } = thread;
  const threadRef = { environmentId, threadId };
  const draftKey = `${environmentId}:${threadId}`;
  const reply = latestReply(useQuietThreadProjection(threadRef)?.projection.messages ?? []);
  const draft = useBoardReplyDrafts((state) => state[draftKey] ?? "");
  const permitted = useEnvironmentScope(environmentId, AuthOrchestrationOperateScope);
  const connected = useConnectedEnvironmentIds().includes(environmentId);
  const startTurn = useOrchestrationCommand(startComposerTurn, { reportFailure: false });
  const { responding, error, respond } = useResponder({ repeatable: true });

  const sideThread = sideThreadKindOf(thread.source);
  const readOnly = sideThread !== null && sideThreadComposer(sideThread) !== "composer";
  const blockReason = !connected
    ? copy.disconnected
    : !permitted
      ? copy.noPermission
      : missingWorkspacePath(thread.runtime?.lastError) !== undefined
        ? copy.answerInSession
        : threadHandoffSendBlockReason(thread, m);
  const text = draft.trim();
  const canSend = blockReason === null && !responding && text.length > 0;

  const submit = async () => {
    if (!canSend) return;
    const sent = await respond(() =>
      startTurn({
        environmentId,
        input: {
          threadId,
          message: { messageId: newMessageId(), role: "user", text, attachments: [] },
          runtimeMode: thread.runtimeMode,
          interactionMode: thread.interactionMode,
        },
      }),
    );
    if (sent) setBoardReplyDraft(draftKey, "");
  };

  return (
    <>
      {reply === null ? null : (
        <LatestReply key={reply.id} threadRef={threadRef} text={reply.text} />
      )}
      {readOnly ? null : (
        <form
          className="relative z-10 flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <Textarea
            size="sm"
            rows={1}
            aria-label={copy.reply}
            placeholder={copy.reply}
            disabled={blockReason !== null || responding}
            value={draft}
            onChange={(event) => setBoardReplyDraft(draftKey, event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
              if (!event.metaKey && !event.ctrlKey) return;
              event.preventDefault();
              void submit();
            }}
          />
          {blockReason === null ? null : (
            <p className="text-xs text-warning-foreground">{blockReason}</p>
          )}
          {error === null ? null : (
            <p role="alert" className="text-xs text-destructive-foreground">
              {error}
            </p>
          )}
          {text.length === 0 ? null : (
            <Button type="submit" size="xs" className="self-end" disabled={!canSend}>
              {copy.send}
            </Button>
          )}
        </form>
      )}
    </>
  );
}
