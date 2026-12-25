/** The last net: an error no code handled would otherwise only show in the console. */
export default defineNuxtPlugin((nuxtApp) => {
  const report = async (err: unknown) => {
    try {
      await nuxtApp.runWithContext(() => useFailureToast()("unexpected", err));
    } catch (reportError) {
      // Must not reject: that would come back here as the next unhandled error, without end.
      console.error("[haex-mail] could not show an unexpected error", err, reportError);
    }
  };
  nuxtApp.hook("vue:error", report);
  window.addEventListener("unhandledrejection", (event) => void report(event.reason));
});
