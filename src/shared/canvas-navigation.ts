interface CanvasNavigationOptions {
  stage: HTMLElement;
  content: HTMLElement;
  zoomIn: HTMLButtonElement;
  zoomOut: HTMLButtonElement;
  zoomReset: HTMLButtonElement;
}

const MIN_ZOOM = 0.10;
const MAX_ZOOM = 2;
const ZOOM_STEP = 0.1;

export function attachCanvasNavigation({
  stage,
  content,
  zoomIn,
  zoomOut,
  zoomReset,
}: CanvasNavigationOptions): void {
  let zoom = 1;

  const setZoom = (nextZoom: number, anchor?: { x: number; y: number }): void => {
    const previousZoom = zoom;
    zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, nextZoom));
    if (zoom === previousZoom) return;

    const bounds = stage.getBoundingClientRect();
    const anchorX = anchor ? anchor.x - bounds.left : stage.clientWidth / 2;
    const anchorY = anchor ? anchor.y - bounds.top : stage.clientHeight / 2;
    const contentX = stage.scrollLeft + anchorX;
    const contentY = stage.scrollTop + anchorY;

    content.style.setProperty("zoom", String(zoom));
    zoomReset.textContent = `${Math.round(zoom * 100)}%`;
    stage.scrollLeft = contentX * zoom / previousZoom - anchorX;
    stage.scrollTop = contentY * zoom / previousZoom - anchorY;
  };

  zoomIn.addEventListener("click", () => setZoom(zoom + ZOOM_STEP));
  zoomOut.addEventListener("click", () => setZoom(zoom - ZOOM_STEP));
  zoomReset.addEventListener("click", () => setZoom(1));

  stage.addEventListener("wheel", (event) => {
    event.preventDefault();
    setZoom(zoom + (event.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP), {
      x: event.clientX,
      y: event.clientY,
    });
  }, { passive: false });

  let panStart: { x: number; y: number; left: number; top: number } | null = null;
  stage.addEventListener("pointerdown", (event) => {
    const target = event.target;
    if (target instanceof Element && target.closest("button, input, select, textarea, .hierarchy-node-card, .selection-tree-row")) return;

    panStart = {
      x: event.clientX,
      y: event.clientY,
      left: stage.scrollLeft,
      top: stage.scrollTop,
    };
    stage.setPointerCapture(event.pointerId);
    stage.classList.add("panning");
  });

  stage.addEventListener("pointermove", (event) => {
    if (!panStart) return;
    stage.scrollLeft = panStart.left - (event.clientX - panStart.x);
    stage.scrollTop = panStart.top - (event.clientY - panStart.y);
  });

  const finishPan = (): void => {
    panStart = null;
    stage.classList.remove("panning");
  };
  stage.addEventListener("pointerup", finishPan);
  stage.addEventListener("pointercancel", finishPan);
}
