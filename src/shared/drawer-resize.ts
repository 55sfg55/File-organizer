const MIN_WIDTH = 260;
const MAX_WIDTH = 4000;
const KEYBOARD_STEP = 16;

export function attachDrawerResize(drawer: HTMLElement, handle: HTMLElement): void {
  let activePointerId: number | null = null;
  let startX = 0;
  let startWidth = 0;

  const setWidth = (width: number): void => {
    const clampedWidth = Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, Math.round(width)));
    drawer.style.setProperty("--drawer-width", `${clampedWidth}px`);
    handle.setAttribute("aria-valuenow", String(clampedWidth));
  };

  handle.addEventListener("pointerdown", (event: PointerEvent) => {
    if (!drawer.classList.contains("expanded")) return;
    event.preventDefault();
    activePointerId = event.pointerId;
    startX = event.clientX;
    startWidth = drawer.getBoundingClientRect().width;
    handle.setAttribute("aria-valuenow", String(Math.round(startWidth)));
    drawer.classList.add("resizing");
    handle.setPointerCapture(event.pointerId);
  });

  handle.addEventListener("pointermove", (event: PointerEvent) => {
    if (event.pointerId !== activePointerId) return;
    setWidth(startWidth + startX - event.clientX);
  });

  const endResize = (event: PointerEvent): void => {
    if (event.pointerId !== activePointerId) return;
    activePointerId = null;
    drawer.classList.remove("resizing");
  };
  handle.addEventListener("pointerup", endResize);
  handle.addEventListener("pointercancel", endResize);

  handle.addEventListener("keydown", (event: KeyboardEvent) => {
    if (!drawer.classList.contains("expanded")) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      setWidth(drawer.getBoundingClientRect().width + KEYBOARD_STEP);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      setWidth(drawer.getBoundingClientRect().width - KEYBOARD_STEP);
    }
  });
}
