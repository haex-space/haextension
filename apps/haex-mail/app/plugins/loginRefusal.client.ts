import { watchLoginRefusals } from "~/lib/loginRefusal";

/**
 * Tells the user in haex-vault when a mail server refuses an account's login. The host answers a
 * refused login with an error and ends the account's new-mail watch without a word, so without this
 * the account would just stop. Every mail call passes `client.request`, so one hook covers them all.
 */
export default defineNuxtPlugin((nuxtApp) => {
  const install = (): boolean => {
    // Read the plugin directly, as `openers.client.ts` does: the store's `client` getter throws
    // before the client exists.
    const client = (nuxtApp as ReturnType<typeof useNuxtApp>).$haexVault?.client;
    if (!client) return false;
    const accounts = () => nuxtApp.runWithContext(() => useAccountsStore());
    watchLoginRefusals(client, {
      onRefused: (server) => {
        void Promise.resolve(accounts())
          .then((store) => store.loginRefused(server))
          .catch((err: unknown) => console.warn("[haex-mail] failed to report a refused login", err));
      },
      onAccepted: (server) => {
        void Promise.resolve(accounts())
          .then((store) => store.loginAccepted(server))
          .catch((err: unknown) => console.warn("[haex-mail] failed to clear a login alert", err));
      },
    });
    return true;
  };

  if (!install()) nuxtApp.hooks.hookOnce("app:mounted", () => void install());
});
