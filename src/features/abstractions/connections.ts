import type { DetailsPanel } from "../../shared/details-panel";
import { renderHierarchyViews, type HierarchyMultiParentLayout, type HierarchyNode } from "../../shared/hierarchy-view";
import { attachHierarchySearch } from "../../shared/hierarchy-search";
import type { AbstractionRecord, TreeView } from "../../shared/types";
import { createAbstractionDetails } from "./index";
import { abstractionConnections, abstractions } from "./data";

const canvas = document.querySelector<HTMLElement>("#connections-canvas")!;
const tree = document.querySelector<HTMLElement>("#connections-tree")!;
const canvasContent = document.querySelector<HTMLElement>("#connections-canvas-content")!;
const treeContent = document.querySelector<HTMLElement>("#connections-tree-content")!;
const viewButtons = document.querySelectorAll<HTMLButtonElement>(".connections-view-option");
const drawer = document.querySelector<HTMLElement>("#connections-drawer")!;
const drawerToggle = document.querySelector<HTMLButtonElement>("#connections-tab")!;
const drawerContent = document.querySelector<HTMLElement>("#connections-content")!;
const previewDetails = document.querySelector<HTMLInputElement>("#connections-preview-details")!;
const searchInput = document.querySelector<HTMLInputElement>("#connections-search-input")!;
const searchRefresh = document.querySelector<HTMLButtonElement>("#connections-search-refresh")!;

function getAbstraction(id: string): AbstractionRecord {
  const record = abstractions.find((abstraction) => abstraction.id === id);
  if (!record) throw new Error(`Unknown abstraction ID: ${id}`);
  return record;
}

function createAbstractionNode(id: string): HierarchyNode {
  const { detail } = getAbstraction(id);
  const type = detail.type === "Collection"
    ? "collection"
    : detail.type === "Folder" ? "folder" : "file";
  const node: HierarchyNode = { id, name: detail.name, type };

  if (abstractionConnections.some((connection) => connection.parentId === id)) {
    node.loadChildren = async () => abstractionConnections
      .filter((connection) => connection.parentId === id)
      .map((connection) => createAbstractionNode(connection.childId));
  }
  return node;
}

function createFocusedHierarchy(id: string): HierarchyNode | HierarchyMultiParentLayout {
  const parentConnections = abstractionConnections.filter((connection) => connection.childId === id);
  if (!parentConnections.length) return createAbstractionNode(id);

  const parents = parentConnections.map((connection) => {
    const parent = createAbstractionNode(connection.parentId);
    parent.loadChildren = undefined;
    return parent;
  });
  if (parents.length === 1 && parents[0]) {
    parents[0].children = [createAbstractionNode(id)];
    parents[0].expanded = true;
    return parents[0];
  }

  return { parents, child: createAbstractionNode(id) };
}

function setView(view: TreeView): void {
  canvas.classList.toggle("hidden", view !== "canvas");
  tree.classList.toggle("hidden", view !== "regular");
  viewButtons.forEach((button) => {
    const selected = button.dataset.connectionsView === view;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
}

export function initializeAbstractionConnections(
  details: DetailsPanel,
  activateAbstraction: (id: string) => void,
): (id: string) => void {
  let selectedAbstractionId: string | null = null;
  const hierarchySearch = attachHierarchySearch({
    input: searchInput,
    refreshButton: searchRefresh,
    containers: [canvasContent, treeContent],
    getSelectedRootId: () => selectedAbstractionId,
    getChildIds: (id) => abstractionConnections
      .filter((connection) => connection.parentId === id)
      .map((connection) => connection.childId),
    getName: (id) => abstractions.find((abstraction) => abstraction.id === id)?.detail.name ?? null,
  });
  const showSelectedAbstraction = (id: string): void => {
    selectedAbstractionId = id;
    const root = createFocusedHierarchy(id);
    renderHierarchyViews(
      canvasContent,
      treeContent,
      root,
      (node) => {
        if (!abstractions.some((abstraction) => abstraction.id === node.id)) return;
        selectedAbstractionId = node.id;
        if (previewDetails.checked) {
          details.showTemporary(createAbstractionDetails(getAbstraction(node.id)));
        }
      },
      id,
      (node) => {
        if (abstractions.some((abstraction) => abstraction.id === node.id)) activateAbstraction(node.id);
      },
      hierarchySearch.updateRenderedHighlights,
    );
  };

  const setExpanded = (expanded: boolean): void => {
    drawer.classList.toggle("expanded", expanded);
    drawerToggle.setAttribute("aria-expanded", String(expanded));
    drawerToggle.setAttribute("aria-label", `${expanded ? "Collapse" : "Expand"} connections panel`);
    drawerContent.hidden = !expanded;
  };
  drawerToggle.addEventListener("click", () => {
    setExpanded(!drawer.classList.contains("expanded"));
  });
  setExpanded(false);
  previewDetails.addEventListener("change", () => {
    if (previewDetails.checked && selectedAbstractionId) {
      details.showTemporary(createAbstractionDetails(getAbstraction(selectedAbstractionId)));
    } else {
      details.restore();
    }
  });

  const prompt = document.createElement("p");
  prompt.className = "connections-empty";
  prompt.textContent = "Select an abstraction to see its parent and children.";
  canvasContent.replaceChildren(prompt.cloneNode(true));
  treeContent.replaceChildren(prompt);

  viewButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const view = button.dataset.connectionsView;
      if (view === "canvas" || view === "regular") setView(view);
    });
  });

  setView("canvas");
  return showSelectedAbstraction;
}
