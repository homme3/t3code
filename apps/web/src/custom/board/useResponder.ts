import { thrownErrorMessage } from "@t3tools/client-runtime/errors";
import {
  type AtomCommandResult,
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import { useMessages } from "gt-react";
import { useState } from "react";

import { boardMessages } from "./messages";

/** 送信に成功したあとは、サーバーが依頼を取り下げるまで二重に送らせない。何度も送れるものは `repeatable`。 */
export function useResponder({ repeatable = false } = {}) {
  const m = useMessages();
  const [responding, setResponding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const respond = async (send: () => Promise<AtomCommandResult<unknown, unknown>>) => {
    if (responding) return false;
    setResponding(true);
    setError(null);
    const result = await send();
    const sent = result._tag === "Success";
    if (!sent && !isAtomCommandInterrupted(result)) {
      setError(
        thrownErrorMessage(squashAtomCommandFailure(result), m) ?? boardMessages().sendFailed,
      );
    }
    if (!sent || repeatable) setResponding(false);
    return sent;
  };
  return { responding, error, respond };
}
