import { useAtomValue } from "@effect/atom-react";
import { thrownErrorMessage } from "@t3tools/client-runtime/errors";
import {
  buildPendingUserInputAnswers,
  isPendingUserInputOptionSelected,
  setPendingUserInputCustomAnswer,
  togglePendingUserInputOptionSelection,
} from "@t3tools/client-runtime/state/pending-user-input";
import {
  type AtomCommandResult,
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import {
  fullAccessOverrideExplanation,
  PUSH_HOOKS_APPROVAL_QUESTION,
  seedUserInputDraftAnswers,
  type ThreadPendingApproval,
  type ThreadPendingUserInput,
  userInputDraftKey,
} from "@t3tools/client-runtime/state/thread-requests";
import { AuthOrchestrationOperateScope, type ScopedThreadRef } from "@t3tools/contracts";
import { useMessages } from "gt-react";
import { type ReactNode, useId, useState } from "react";

import ChatMarkdown from "../../components/ChatMarkdown";
import { ApprovalText } from "../../components/chat/ApprovalText";
import { ComposerPendingApprovalActions } from "../../components/chat/ComposerPendingApprovalActions";
import { PushHooksApprovalDetails } from "../../components/chat/PushHooksApprovalDetails";
import { Button } from "../../components/ui/button";
import { CheckboxMark } from "../../components/ui/checkbox";
import { Textarea } from "../../components/ui/textarea";
import { cn } from "../../lib/utils";
import { useChildThreadInputs, useThreadError } from "../../state/entities";
import { useEnvironmentScope } from "../../state/session";
import { environmentThreadDetails, threadEnvironment } from "../../state/threads";
import { useOrchestrationCommand } from "../../state/use-orchestration-command";
import { clearBoardAnswerDraft, setBoardAnswerDraft, useBoardAnswerDrafts } from "./answerDrafts";
import { boardMessages } from "./messages";

const NO_ANSWERS = {};

/** 送信に成功したあとは、サーバーが依頼を取り下げるまで二重に送らせない。 */
function useResponder() {
  const m = useMessages();
  const [responding, setResponding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const respond = async (send: () => Promise<AtomCommandResult<unknown, unknown>>) => {
    if (responding) return false;
    setResponding(true);
    setError(null);
    const result = await send();
    if (result._tag === "Success") return true;
    if (!isAtomCommandInterrupted(result)) {
      setError(
        thrownErrorMessage(squashAtomCommandFailure(result), m) ?? boardMessages().sendFailed,
      );
    }
    setResponding(false);
    return false;
  };
  return { responding, error, respond };
}

function Note({ children, warning = false }: { children: ReactNode; warning?: boolean }) {
  return (
    <p className={cn("text-xs", warning ? "text-warning-foreground" : "text-muted-foreground")}>
      {children}
    </p>
  );
}

function RequestError({ error }: { error: string | null }) {
  return error === null ? null : (
    <p role="alert" className="text-xs text-destructive-foreground">
      {error}
    </p>
  );
}

function ApprovalRequest({
  threadRef,
  approval,
}: {
  threadRef: ScopedThreadRef;
  approval: ThreadPendingApproval;
}) {
  const m = useMessages();
  const copy = boardMessages();
  const permitted = useEnvironmentScope(threadRef.environmentId, AuthOrchestrationOperateScope);
  const send = useOrchestrationCommand(threadEnvironment.respondToApproval, {
    reportFailure: false,
  });
  const { responding, error, respond } = useResponder();
  const live = approval.responseCapability === "live";
  return (
    <div className="flex flex-col gap-2 text-xs">
      {approval.pushHooks ? (
        <>
          <p>{m(PUSH_HOOKS_APPROVAL_QUESTION)}</p>
          <PushHooksApprovalDetails pushHooks={approval.pushHooks} />
        </>
      ) : (
        <ApprovalText text={approval.detail || approval.requestKind} />
      )}
      {approval.appName ? <Note>{approval.appName}</Note> : null}
      {approval.reason ? <Note>{approval.reason}</Note> : null}
      {approval.fullAccessOverride ? (
        <Note>{fullAccessOverrideExplanation(approval.fullAccessOverride, m)}</Note>
      ) : null}
      {!live ? (
        <Note warning>{copy.notResumable}</Note>
      ) : !permitted ? (
        <Note warning>{copy.noPermission}</Note>
      ) : (
        <div className="flex flex-wrap gap-2">
          <ComposerPendingApprovalActions
            environmentId={threadRef.environmentId}
            requestId={approval.requestId}
            isResponding={responding}
            canRespond
            options={approval.options}
            onRespondToApproval={(requestId, decision) =>
              respond(() =>
                send({
                  environmentId: threadRef.environmentId,
                  input: { threadId: threadRef.threadId, requestId, decision },
                }),
              )
            }
          />
        </div>
      )}
      <RequestError error={error} />
    </div>
  );
}

function QuestionRequest({
  threadRef,
  request,
}: {
  threadRef: ScopedThreadRef;
  request: ThreadPendingUserInput;
}) {
  const copy = boardMessages();
  const headingId = useId();
  const { environmentId, threadId } = threadRef;
  const { requestId, questions } = request;
  const permitted = useEnvironmentScope(environmentId, AuthOrchestrationOperateScope);
  const sendAnswers = useOrchestrationCommand(threadEnvironment.respondToUserInput, {
    reportFailure: false,
  });
  const sendDismiss = useOrchestrationCommand(threadEnvironment.dismissUserInput, {
    reportFailure: false,
  });
  const { responding, error, respond } = useResponder();
  const requestKey = userInputDraftKey(environmentId, threadId, requestId);
  const stored = useBoardAnswerDrafts((state) => state[requestKey] ?? NO_ANSWERS);
  const drafts = seedUserInputDraftAnswers(questions, stored);
  const answers = buildPendingUserInputAnswers(questions, drafts);
  const resumable = request.responseCapability !== "not_resumable";
  const disabled = responding || !permitted || !resumable;

  const submit = async () => {
    if (disabled || answers === null) return;
    const sent = await respond(() =>
      sendAnswers({ environmentId, input: { threadId, requestId, answers } }),
    );
    if (sent) clearBoardAnswerDraft(requestKey);
  };
  const dismiss = async () => {
    const sent = await respond(() =>
      sendDismiss({ environmentId, input: { threadId, requestId } }),
    );
    if (sent) clearBoardAnswerDraft(requestKey);
  };

  return (
    <form
      className="flex flex-col gap-3 text-xs"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      {questions.map((question) => {
        const draft = drafts[question.id];
        const labelId = `${headingId}-${question.id}`;
        return (
          <div key={question.id} role="group" aria-labelledby={labelId}>
            <div id={labelId} className="mb-1.5">
              <ChatMarkdown
                text={question.question}
                cwd={undefined}
                threadRef={threadRef}
                lineBreaks
                className="text-xs text-foreground"
              />
            </div>
            <div className="flex flex-col gap-1">
              {question.options.map((option) => {
                const value = option.value ?? option.label;
                const selected = isPendingUserInputOptionSelected(question, draft, value);
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={selected}
                    disabled={disabled}
                    className={cn(
                      "flex w-full cursor-pointer items-start gap-2 rounded-md border px-2 py-1.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:cursor-not-allowed disabled:opacity-60",
                      selected ? "border-primary bg-primary/8" : "border-border hover:bg-muted/50",
                    )}
                    onClick={() =>
                      setBoardAnswerDraft(
                        requestKey,
                        question.id,
                        togglePendingUserInputOptionSelection(question, draft, value),
                      )
                    }
                  >
                    {question.multiSelect ? (
                      <CheckboxMark checked={selected} variant="contrast" />
                    ) : null}
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5 wrap-anywhere">
                      <span className="font-medium">{option.label}</span>
                      {option.description && option.description !== option.label ? (
                        <span className="text-muted-foreground">{option.description}</span>
                      ) : null}
                    </span>
                  </button>
                );
              })}
              {question.allowCustomAnswer === false ? null : (
                <Textarea
                  size="sm"
                  rows={1}
                  aria-labelledby={labelId}
                  disabled={disabled}
                  placeholder={
                    question.options.length > 0 ? copy.customAnswerOr : copy.customAnswer
                  }
                  value={draft?.customAnswer ?? ""}
                  onChange={(event) =>
                    setBoardAnswerDraft(
                      requestKey,
                      question.id,
                      setPendingUserInputCustomAnswer(question, draft, event.currentTarget.value),
                    )
                  }
                  onKeyDown={(event) => {
                    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
                    if (!event.metaKey && !event.ctrlKey) return;
                    event.preventDefault();
                    void submit();
                  }}
                />
              )}
            </div>
          </div>
        );
      })}
      {!resumable ? (
        <Note warning>{copy.notResumable}</Note>
      ) : !permitted ? (
        <Note warning>{copy.noPermission}</Note>
      ) : null}
      <RequestError error={error} />
      <div className="flex flex-wrap justify-end gap-2">
        {request.dismissible ? (
          <Button
            type="button"
            size="xs"
            variant="ghost"
            disabled={responding || !permitted}
            onClick={() => void dismiss()}
          >
            {copy.dismiss}
          </Button>
        ) : null}
        <Button type="submit" size="xs" disabled={disabled || answers === null}>
          {copy.send}
        </Button>
      </div>
    </form>
  );
}

function ThreadRequests({ threadRef, title }: { threadRef: ScopedThreadRef; title?: string }) {
  const copy = boardMessages();
  const pending = useAtomValue(environmentThreadDetails.pendingRequestsAtom(threadRef));
  const loadError = useThreadError(threadRef);
  if (pending === null) {
    return <Note>{loadError === null ? copy.loadingRequest : copy.loadFailed}</Note>;
  }
  if (pending.approvals.length + pending.userInputs.length === 0) {
    return <Note>{copy.answerInSession}</Note>;
  }
  return (
    <>
      {title === undefined ? null : <Note>{copy.from(title)}</Note>}
      {pending.approvals.map((approval) => (
        <ApprovalRequest key={approval.requestId} threadRef={threadRef} approval={approval} />
      ))}
      {pending.userInputs.map((request) => (
        <QuestionRequest key={request.requestId} threadRef={threadRef} request={request} />
      ))}
    </>
  );
}

/** 子スレッドの承認や質問は親のカードにまとまるので、一緒に出す。 */
export function BoardRequests({
  threadRef,
  ownRequest,
}: {
  threadRef: ScopedThreadRef;
  ownRequest: boolean;
}) {
  const children = useChildThreadInputs(threadRef);
  return (
    <div className="relative z-10 flex flex-col gap-3 rounded-lg border border-border bg-background p-2.5">
      {ownRequest || children.length === 0 ? <ThreadRequests threadRef={threadRef} /> : null}
      {children.map((child) => (
        <ThreadRequests
          key={`${child.environmentId}:${child.id}`}
          threadRef={{ environmentId: child.environmentId, threadId: child.id }}
          title={child.title}
        />
      ))}
    </div>
  );
}
