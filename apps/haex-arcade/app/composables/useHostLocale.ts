/** Keeps the app's language in step with the host's. */
export function useHostLocale() {
  const { $haexVault } = useNuxtApp();
  const { defaultLocale, locales, setLocale } = useI18n({ useScope: "global" });

  watch(
    () => $haexVault?.state.value.context?.locale,
    (hostLocale) => {
      if (!hostLocale) return;
      const locale = locales.value.find((l) => l.code === hostLocale)?.code ?? defaultLocale;
      setLocale(locale).catch((error: unknown) => console.error("[haex-arcade] Failed to switch locale:", error));
    },
    { immediate: true },
  );
}
