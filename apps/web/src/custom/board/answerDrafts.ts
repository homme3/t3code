import type { PendingUserInputDraftAnswer } from "@t3tools/client-runtime/state/pending-user-input";
import { create } from "zustand";

type Answers = Record<string, PendingUserInputDraftAnswer>;

// カードは画面の外に出ると中身を外すので、書きかけの回答はカードの外に置く。
export const useBoardAnswerDrafts = create<Record<string, Answers>>(() => ({}));

export function setBoardAnswerDraft(
  requestKey: string,
  questionId: string,
  draft: PendingUserInputDraftAnswer,
) {
  useBoardAnswerDrafts.setState((state) => ({
    [requestKey]: { ...state[requestKey], [questionId]: draft },
  }));
}

export function clearBoardAnswerDraft(requestKey: string) {
  useBoardAnswerDrafts.setState(
    (state) => Object.fromEntries(Object.entries(state).filter(([key]) => key !== requestKey)),
    true,
  );
}

/** 送る前の指示。キーは `環境:スレッド`。 */
export const useBoardReplyDrafts = create<Record<string, string>>(() => ({}));

export function setBoardReplyDraft(key: string, text: string) {
  useBoardReplyDrafts.setState({ [key]: text });
}
