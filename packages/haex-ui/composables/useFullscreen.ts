import { onBeforeUnmount, onMounted, readonly, ref, type Ref } from "vue";

/**
 * Fullscreen for one element of the page. `document.fullscreenEnabled` is false in a frame that
 * is not allowed to, so the button is not offered there. A refused request leaves the button, as
 * the next one may be granted. Esc leaves fullscreen by itself.
 */
export function useFullscreen(target: Ref<HTMLElement | null>) {
  const available = ref(
    typeof document !== "undefined"
    && typeof Element !== "undefined"
    && document.fullscreenEnabled === true
    && "requestFullscreen" in Element.prototype,
  );
  const active = ref(false);

  function onChange() {
    active.value = document.fullscreenElement === target.value;
  }

  async function toggle() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await target.value?.requestFullscreen();
    } catch (error) {
      console.warn("[haex-ui] Full screen was refused:", error);
    }
  }

  onMounted(() => document.addEventListener("fullscreenchange", onChange));
  onBeforeUnmount(() => document.removeEventListener("fullscreenchange", onChange));

  return { available: readonly(available), active: readonly(active), toggle };
}
