import { toast } from "vue-sonner";
import { createRepeatGuard } from "~/lib/repeatGuard";
import { getErrorMessage } from "~/lib/utils";

const isNew = createRepeatGuard(10 * 60_000);

/** The texts below `mail.failed` in the global messages. */
export type FailureKey =
  | "rules"
  | "ruleTarget"
  | "rulePreview"
  | "refresh"
  | "watch"
  | "markRead"
  | "storeLocally"
  | "inlineImage"
  | "queuedMoves"
  | "passwordItem"
  | "openRequest"
  | "unexpected";

/**
 * Tells the user about a failure nobody is waiting for: background work and side effects whose
 * caller goes on without them. The same text shows at most once in ten minutes. An action the user
 * waits for shows its own toast each time instead.
 */
export const useFailureToast = () => {
  const { $i18n } = useNuxtApp();
  return (
    key: FailureKey,
    err: unknown,
    { accountId, ...params }: { accountId?: string; rule?: string } = {},
  ) => {
    console.warn(`[haex-mail] ${key} failed`, err);
    // Looked up only now: the accounts store itself reports failures too.
    const account = accountId
      ? (useAccountsStore().accounts.find((a) => a.id === accountId)?.displayName ?? "")
      : "";
    const text = $i18n.t(`mail.failed.${key}`, { ...params, account, reason: getErrorMessage(err) });
    if (isNew(text)) toast.error(text);
  };
};
