/**
 * Raises an alert for an account once, not on every mail call: credentials and logins are used for
 * each fetch, send and watch, so a broken account would otherwise raise one each time. `clear`
 * re-arms the account (it works again), so a later break is reported anew.
 */
export const createAlertOnce = <T extends { id: string }>(show: (account: T) => void) => {
  const raised = new Set<string>();
  return {
    raise: (account: T) => {
      if (raised.has(account.id)) return;
      raised.add(account.id);
      show(account);
    },
    clear: (accountId: string) => {
      raised.delete(accountId);
    },
  };
};
