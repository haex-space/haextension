/** The last net: an error no code handled would otherwise only show in the console. */
export default defineNuxtPlugin((nuxtApp) => {
  const report = (err: unknown) =>
    void nuxtApp.runWithContext(() => useFailureToast()("unexpected", err));
  nuxtApp.hook("vue:error", report);
  window.addEventListener("unhandledrejection", (event) => report(event.reason));
});
