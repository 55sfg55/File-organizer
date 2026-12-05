import { attachCanvasNavigation } from "../shared/canvas-navigation";
import { attachDrawerResize } from "../shared/drawer-resize";
import { initializeDetailsPanel } from "../shared/details-panel";
import type { TreeView, WorkspaceMode } from "../shared/types";
import { initializeAbstractions } from "../features/abstractions";
import { initializeAbstractionConnections } from "../features/abstractions/connections";
import { initializeFilesystem } from "../features/filesystem";
import { initializeMapView } from "../features/map";

const selectButton = document.querySelector<HTMLButtonElement>("#select-folder")!;
const viewSwitch = document.querySelector<HTMLElement>("#view-switch")!;
const mapActions = document.querySelector<HTMLElement>("#map-actions")!;
const explorerMode = document.querySelector<HTMLElement>("#explorer-mode")!;
const abstractionsMode = document.querySelector<HTMLElement>("#abstractions-mode")!;
const mapMode = document.querySelector<HTMLElement>("#map-mode")!;
const filesystemCanvas = document.querySelector<HTMLElement>("#filesystem-canvas")!;
const filesystemTree = document.querySelector<HTMLElement>("#folder-tree")!;
const mapCanvas = document.querySelector<HTMLElement>("#map-canvas")!;
const mapTree = document.querySelector<HTMLElement>("#map-tree")!;
const modeTitle = document.querySelector<HTMLElement>("#mode-title")!;

function setMode(mode: WorkspaceMode): void {
  const isSelectionWorkspace = mode === "explorer" && explorerMode.classList.contains("selection-mode");
  explorerMode.classList.toggle("hidden", mode !== "explorer");
  abstractionsMode.classList.toggle("hidden", mode !== "abstractions");
  mapMode.classList.toggle("hidden", mode !== "map");
  selectButton.classList.toggle("hidden", mode !== "explorer" || isSelectionWorkspace);
  viewSwitch.classList.toggle("hidden", mode === "abstractions" || isSelectionWorkspace);
  mapActions.classList.toggle("hidden", mode !== "map");
  if (isSelectionWorkspace) modeTitle.textContent = "Select folders and files to convert";
  else if (mode === "explorer") modeTitle.textContent = "Filesystem explorer";
  else if (mode === "abstractions") modeTitle.textContent = "Abstractions";
  else modeTitle.textContent = "Map view";

  document.querySelectorAll<HTMLButtonElement>(".mode-tab").forEach((button) => {
    const isActive = button.dataset.mode === mode;
    button.classList.toggle("active", isActive);
    if (isActive) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
}

function setView(view: TreeView): void {
  filesystemCanvas.classList.toggle("hidden", view !== "canvas");
  filesystemTree.classList.toggle("hidden", view !== "regular");
  mapCanvas.classList.toggle("hidden", view !== "canvas");
  mapTree.classList.toggle("hidden", view !== "regular");

  document.querySelectorAll<HTMLButtonElement>(".view-option").forEach((button) => {
    const isActive = button.dataset.view === view;
    button.classList.toggle("active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });
}

export function initializeWorkspace(): void {
  const details = initializeDetailsPanel();
  let showSelectedAbstraction: ((id: string) => void) | null = null;
  const focusAbstractionConnections = (id: string): void => {
    if (!showSelectedAbstraction) throw new Error("Connections panel is not initialized");
    showSelectedAbstraction(id);
  };
  initializeFilesystem(details, () => setMode("explorer"));
  const selectAbstraction = initializeAbstractions(details, focusAbstractionConnections);
  showSelectedAbstraction = initializeAbstractionConnections(details, selectAbstraction);
  initializeMapView(details, focusAbstractionConnections);

  attachCanvasNavigation({
    stage: document.querySelector<HTMLElement>("#canvas-stage")!,
    content: document.querySelector<HTMLElement>("#canvas-tree")!,
    zoomIn: document.querySelector<HTMLButtonElement>("#filesystem-zoom-in")!,
    zoomOut: document.querySelector<HTMLButtonElement>("#filesystem-zoom-out")!,
    zoomReset: document.querySelector<HTMLButtonElement>("#filesystem-zoom-reset")!,
  });
  attachCanvasNavigation({
    stage: document.querySelector<HTMLElement>("#selection-canvas-stage")!,
    content: document.querySelector<HTMLElement>("#selection-canvas-content")!,
    zoomIn: document.querySelector<HTMLButtonElement>("#selection-zoom-in")!,
    zoomOut: document.querySelector<HTMLButtonElement>("#selection-zoom-out")!,
    zoomReset: document.querySelector<HTMLButtonElement>("#selection-zoom-reset")!,
  });
  attachCanvasNavigation({
    stage: document.querySelector<HTMLElement>("#map-canvas-stage")!,
    content: document.querySelector<HTMLElement>("#map-canvas-content")!,
    zoomIn: document.querySelector<HTMLButtonElement>("#map-zoom-in")!,
    zoomOut: document.querySelector<HTMLButtonElement>("#map-zoom-out")!,
    zoomReset: document.querySelector<HTMLButtonElement>("#map-zoom-reset")!,
  });
  attachCanvasNavigation({
    stage: document.querySelector<HTMLElement>("#connections-canvas-stage")!,
    content: document.querySelector<HTMLElement>("#connections-canvas-content")!,
    zoomIn: document.querySelector<HTMLButtonElement>("#connections-zoom-in")!,
    zoomOut: document.querySelector<HTMLButtonElement>("#connections-zoom-out")!,
    zoomReset: document.querySelector<HTMLButtonElement>("#connections-zoom-reset")!,
  });
  attachDrawerResize(
    document.querySelector<HTMLElement>("#connections-drawer")!,
    document.querySelector<HTMLElement>("#connections-resizer")!,
  );
  attachDrawerResize(
    document.querySelector<HTMLElement>("#details-drawer")!,
    document.querySelector<HTMLElement>("#details-resizer")!,
  );
  document.querySelectorAll<HTMLButtonElement>(".mode-tab").forEach((button) => {
    button.addEventListener("click", () => {
      const mode = button.dataset.mode;
      if (mode === "explorer" || mode === "abstractions" || mode === "map") setMode(mode);
    });
  });

  document.querySelectorAll<HTMLButtonElement>(".view-option").forEach((button) => {
    button.addEventListener("click", () => {
      const view = button.dataset.view;
      if (view === "canvas" || view === "regular") setView(view);
    });
  });

  setMode("explorer");
  setView("canvas");
}
