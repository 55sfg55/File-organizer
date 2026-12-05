import type { DetailsPanel } from "../../shared/details-panel";
import { renderHierarchyViews, type HierarchyNode } from "../../shared/hierarchy-view";
import { attachHierarchySearch } from "../../shared/hierarchy-search";
import type { AbstractionRecord } from "../../shared/types";
import { abstractionConnections, abstractions } from "../abstractions/data";
import { createAbstractionDetails, truncateAbstractionListText } from "../abstractions";

interface MapReference {
  id: string;
  collectionId: string;
  name: string;
  description: string;
}

const mapReferences: MapReference[] = [
  {
    id: "workspace",
    collectionId: "workspace",
    name: "My workspace",
    description: "Root collection for this map",
  },
  {
    id: "project-backlog",
    collectionId: "project-backlog",
    name: "Project backlog",
    description: "Work to revisit",
  },
];

const mapCanvasContent = document.querySelector<HTMLElement>("#map-canvas-content")!;
const mapTreeContent = document.querySelector<HTMLElement>("#map-tree-content")!;
const mapName = document.querySelector<HTMLElement>("#map-name")!;
const abstractionMapList = document.querySelector<HTMLElement>("#abstraction-map-list")!;
const mapSelector = document.querySelector<HTMLElement>("#map-selection-list")!;
const mapSelectorTrigger = document.querySelector<HTMLButtonElement>("#map-selector-trigger")!;
const mapSelectorName = document.querySelector<HTMLElement>("#map-selector-name")!;
const mapSelectorOptions = document.querySelector<HTMLElement>("#map-selector-options")!;
const mapSearchInput = document.querySelector<HTMLInputElement>("#map-search-input")!;
const mapSearchRefresh = document.querySelector<HTMLButtonElement>("#map-search-refresh")!;
let selectedMapNodeId: string | null = "workspace";

const mapSearch = attachHierarchySearch({
  input: mapSearchInput,
  refreshButton: mapSearchRefresh,
  containers: [mapCanvasContent, mapTreeContent],
  getSelectedRootId: () => selectedMapNodeId,
  getChildIds: (id) => abstractionConnections
    .filter((connection) => connection.parentId === id)
    .map((connection) => connection.childId),
  getName: (id) => abstractions.find((abstraction) => abstraction.id === id)?.detail.name ?? null,
});

function setDropdownOpen(open: boolean): void {
  mapSelectorOptions.hidden = !open;
  mapSelectorTrigger.setAttribute("aria-expanded", String(open));
}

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
  const childConnections = abstractionConnections.filter((connection) => connection.parentId === id);
  if (childConnections.length) {
    node.loadChildren = async () => childConnections.map((connection) => createAbstractionNode(connection.childId));
  }
  return node;
}

function createMapRoot(map: MapReference): HierarchyNode {
  const root = createAbstractionNode(map.collectionId);
  root.children = abstractionConnections
    .filter((connection) => connection.parentId === map.collectionId)
    .map((connection) => createAbstractionNode(connection.childId));
  root.expanded = true;
  root.loadChildren = undefined;
  return root;
}

function renderMapHierarchy(
  map: MapReference,
  details: DetailsPanel,
  onSelectAbstraction: (id: string) => void,
): void {
  mapName.textContent = map.name;
  renderHierarchyViews(mapCanvasContent, mapTreeContent, createMapRoot(map), (node) => {
    selectedMapNodeId = node.id;
    details.show(createAbstractionDetails(getAbstraction(node.id)));
    if (abstractions.some((abstraction) => abstraction.id === node.id)) onSelectAbstraction(node.id);
  }, selectedMapNodeId, undefined, mapSearch.updateRenderedHighlights);
}

function selectMap(map: MapReference, details: DetailsPanel, onSelectAbstraction: (id: string) => void): void {
  document.querySelectorAll<HTMLButtonElement>(".abstraction-item.selected").forEach((button) => {
    button.classList.remove("selected");
  });
  document.querySelectorAll<HTMLButtonElement>(".map-reference").forEach((button) => {
    button.classList.toggle("selected", button.dataset.mapId === map.id);
  });
  document.querySelectorAll<HTMLButtonElement>(".map-selector-option").forEach((button) => {
    const selected = button.dataset.mapId === map.id;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-selected", String(selected));
  });
  document.querySelectorAll<HTMLButtonElement>(".abstraction-item").forEach((button) => {
    if (button.dataset.abstractionId === map.collectionId) button.classList.add("selected");
  });

  mapSelectorTrigger.dataset.mapId = map.id;
  mapSelectorTrigger.setAttribute("aria-label", `Select map ${map.name}`);
  mapSelectorName.textContent = map.name;
  selectedMapNodeId = map.collectionId;
  setDropdownOpen(false);
  renderMapHierarchy(map, details, onSelectAbstraction);

  details.show({
    name: map.name,
    type: "Collection/Map",
    subtitle: "Collection reference",
    icon: "◈",
    properties: [
      { label: "Collection", value: map.name },
      { label: "Description", value: map.description },
      { label: "Created", value: map.id === "workspace" ? "Nov 20, 2026" : "Nov 24, 2026" },
      { label: "Modified", value: map.id === "workspace" ? "Dec 3, 2026" : "Dec 4, 2026" },
      { label: "Added to abstractions", value: "Dec 4, 2026" },
    ],
  });
  onSelectAbstraction(map.collectionId);
}

function createMapReference(
  map: MapReference,
  details: DetailsPanel,
  onSelectAbstraction: (id: string) => void,
): HTMLLIElement {
  const listItem = document.createElement("li");
  const button = document.createElement("button");
  button.type = "button";
  button.className = "abstraction-item map-reference";
  button.dataset.mapId = map.id;
  button.setAttribute("aria-label", `Select map ${map.name}`);

  const name = document.createElement("span");
  name.textContent = truncateAbstractionListText(map.name);
  name.title = map.name;
  const reference = document.createElement("small");
  const referenceText = `Collection: ${map.name}`;
  reference.textContent = truncateAbstractionListText(referenceText);
  reference.title = referenceText;
  button.append(name, reference);
  button.addEventListener("click", () => selectMap(map, details, onSelectAbstraction));
  listItem.append(button);
  return listItem;
}

function createMapOption(
  map: MapReference,
  details: DetailsPanel,
  onSelectAbstraction: (id: string) => void,
): HTMLLIElement {
  const listItem = document.createElement("li");
  const button = document.createElement("button");
  button.type = "button";
  button.className = "map-selector-option";
  button.dataset.mapId = map.id;
  button.setAttribute("role", "option");
  button.setAttribute("aria-selected", "false");

  const name = document.createElement("span");
  name.textContent = map.name;
  const reference = document.createElement("small");
  reference.textContent = `Collection: ${map.name}`;
  button.append(name, reference);
  button.addEventListener("click", () => selectMap(map, details, onSelectAbstraction));
  listItem.append(button);
  return listItem;
}

export function initializeMapView(
  details: DetailsPanel,
  onSelectAbstraction: (id: string) => void,
): void {
  mapSelectorTrigger.addEventListener("click", () => {
    setDropdownOpen(Boolean(mapSelectorOptions.hidden));
  });
  mapSelector.addEventListener("keydown", (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      setDropdownOpen(false);
      mapSelectorTrigger.focus();
    }
  });
  document.addEventListener("click", (event: MouseEvent) => {
    if (event.target instanceof Node && !mapSelector.contains(event.target)) setDropdownOpen(false);
  });

  for (const map of mapReferences) {
    abstractionMapList.append(createMapReference(map, details, onSelectAbstraction));
    mapSelectorOptions.append(createMapOption(map, details, onSelectAbstraction));
  }

  mapSelectorTrigger.classList.add("selected");
  mapSelectorOptions.querySelector<HTMLButtonElement>(".map-selector-option")?.setAttribute("aria-selected", "true");
  renderMapHierarchy(mapReferences[0], details, onSelectAbstraction);
}
