import { drawGrid } from "~/utils/canvas/gridRenderer";
import { renderScene } from "~/utils/canvas/sceneRenderer";
import { retainStencilImages } from "~/utils/canvas/stencilRenderer";
import { renderStroke } from "~/utils/canvas/strokeRenderer";

import { PAPER_COLOR } from "~/utils/canvas/colors";
export function useCanvasRenderer(canvasEl: Ref<HTMLCanvasElement | null>) {
  const canvas = useCanvasStore();
  const stencilStore = useStencilStore();
  const animFrameId = ref(0);

  const render = () => {
    const el = canvasEl.value;
    if (!el) return;

    const ctx = el.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = el.clientWidth;
    const height = el.clientHeight;

    // Size the backing store in whole device pixels; with a fractional ratio
    // (125 %, 150 %) comparing against `width * dpr` would resize it every frame.
    const pixelWidth = Math.round(width * dpr);
    const pixelHeight = Math.round(height * dpr);
    if (el.width !== pixelWidth || el.height !== pixelHeight) {
      el.width = pixelWidth;
      el.height = pixelHeight;
    }
    const scaleX = width > 0 ? pixelWidth / width : dpr;
    const scaleY = height > 0 ? pixelHeight / height : dpr;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PAPER_COLOR;
    ctx.fillRect(0, 0, el.width, el.height);

    // Apply DPR + viewport transform
    const { x: panX, y: panY, zoom } = canvas.viewport;
    ctx.setTransform(scaleX * zoom, 0, 0, scaleY * zoom, scaleX * panX, scaleY * panY);

    // Grid (infinite, adaptive)
    drawGrid(ctx, width, height, canvas.viewport);

    retainStencilImages(stencilStore.stencils);
    renderScene(ctx, canvas.strokes, stencilStore.stencils, (stencil) => ({
      hovered: stencil.id === stencilStore.hoveredId,
      selected: stencilStore.isSelected(stencil.id),
      zoom,
    }));

    // Render current stroke (while drawing) — always on top
    if (canvas.currentStroke) {
      renderStroke(ctx, canvas.currentStroke);
    }
  };

  const startRenderLoop = () => {
    const loop = () => {
      render();
      animFrameId.value = requestAnimationFrame(loop);
    };
    animFrameId.value = requestAnimationFrame(loop);
  };

  const stopRenderLoop = () => {
    cancelAnimationFrame(animFrameId.value);
  };

  return {
    render,
    startRenderLoop,
    stopRenderLoop,
  };
}
