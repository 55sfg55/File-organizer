import { invoke } from "@tauri-apps/api/core";
import type { DetailsPanel } from "../../shared/details-panel";
import { renderHierarchyViews, type HierarchyNode } from "../../shared/hierarchy-view";
import type { AbstractionConnection, AbstractionRecord, FileSummary, TreeEntry, TreeView } from "../../shared/types";
import { addAbstractionsToLibrary } from "../abstractions";
import { abstractions } from "../abstractions/data";

const selectButton = document.querySelector<HTMLButtonElement>("#select-folder")!;
const prepareButton = document.querySelector<HTMLButtonElement>("#prepare-abstractions")!;
const viewSwitch = document.querySelector<HTMLElement>("#view-switch")!;
const modeTitle = document.querySelector<HTMLElement>("#mode-title")!;
const explorerMode = document.querySelector<HTMLElement>("#explorer-mode")!;
const treeElement = document.querySelector<HTMLElement>("#folder-tree")!;
const canvasTree = document.querySelector<HTMLElement>("#canvas-tree")!;
const rootName = document.querySelector<HTMLElement>("#root-name")!;
const selectionWorkspace = document.querySelector<HTMLElement>("#abstraction-selection-workspace")!;
const selectionTree = document.querySelector<HTMLElement>("#selection-tree")!;
const selectionTreePane = document.querySelector<HTMLElement>("#selection-tree-pane")!;
const selectionCanvasPane = document.querySelector<HTMLElement>("#selection-canvas-pane")!;
const selectionCanvasContent = document.querySelector<HTMLElement>("#selection-canvas-content")!;
const selectionViewButtons = document.querySelectorAll<HTMLButtonElement>(".selection-view-option");
const selectionStatus = document.querySelector<HTMLElement>("#selection-status")!;
const selectionWarning = document.querySelector<HTMLElement>("#selection-warning")!;
const selectionResult = document.querySelector<HTMLElement>("#abstraction-selection-result")!;
const selectionConfirmation = document.querySelector<HTMLDialogElement>("#selection-add-confirmation")!;
const selectionConfirmationMessage = document.querySelector<HTMLElement>("#selection-confirmation-message")!;
const cancelSelectionButton = document.querySelector<HTMLButtonElement>("#cancel-abstraction-selection")!;
const keepSelectionButton = document.querySelector<HTMLButtonElement>("#keep-abstraction-selection")!;
const cancelConfirmationButton = document.querySelector<HTMLButtonElement>("#cancel-selection-confirmation")!;
const confirmSelectionButton = document.querySelector<HTMLButtonElement>("#confirm-selection-add")!;

const maxFolderDepth = 3;
const maxFiles = 25;
const entriesByPath = new Map<string, TreeEntry>();
const hierarchyNodesByPath = new Map<string, HierarchyNode>();
const parentPathById = new Map<string, string>();
const folderModes = new Map<string, "parent" | "stop">();
const fileOverrides = new Map<string, boolean>();
const childLoads = new Map<string, Promise<HierarchyNode[]>>();

let filesystemRoot: HierarchyNode | null = null;
let validationVersion = 0;
let selectedFolderPaths = new Set<string>();
let selectedFilePaths = new Set<string>();
let preparedSelection = new Set<string>();
let selectionView: TreeView = "regular";
let selectionValidation: Promise<void> = Promise.resolve();
let addingSelection = false;

function formatSize(bytes: number): string {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

function formatDate(timestamp: number | null): string {
  if (timestamp === null) return "Unavailable";
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime()) ? "Unavailable" : date.toLocaleString();
}

async function showSummary(entry: TreeEntry, details: DetailsPanel): Promise<void> {
  const summary = await invoke<FileSummary>("get_file_summary", { path: entry.path });
  details.show({
    name: summary.name,
    type: summary.kind,
    subtitle: summary.extension,
    icon: entry.is_dir ? "▰" : "▤",
    properties: [
      { label: "Location", value: summary.path },
      { label: "Size", value: entry.is_dir ? "—" : formatSize(summary.size) },
      { label: "Kind", value: summary.kind },
      { label: "Created", value: formatDate(summary.created) },
      { label: "Modified", value: formatDate(summary.modified) },
    ],
  });
}

function toHierarchyNode(entry: TreeEntry, parentId?: string): HierarchyNode {
  entriesByPath.set(entry.path, entry);
  if (parentId) parentPathById.set(entry.path, parentId);
  const node: HierarchyNode = {
    id: entry.path,
    name: entry.name,
    type: entry.is_dir ? "folder" : "file",
  };
  hierarchyNodesByPath.set(entry.path, node);

  if (entry.is_dir) {
    node.loadChildren = async () => {
      const entries = await invoke<TreeEntry[]>("list_directory", { path: entry.path });
      return entries.map((child) => toHierarchyNode(child, entry.path));
    };
  }

  return node;
}

function getNodeSelection(node: HierarchyNode, inherited: boolean): {
  state: "parent" | "stop" | "included" | "excluded";
  included: boolean;
  descendantsIncluded: boolean;
} {
  if (node.type === "folder") {
    const mode = folderModes.get(node.id);
    if (mode === "parent") return { state: "parent", included: true, descendantsIncluded: true };
    if (mode === "stop") return { state: "stop", included: true, descendantsIncluded: false };
    return {
      state: inherited ? "included" : "excluded",
      included: inherited,
      descendantsIncluded: inherited,
    };
  }

  const included = fileOverrides.get(node.id) ?? inherited;
  return {
    state: included ? "included" : "excluded",
    included,
    descendantsIncluded: false,
  };
}

function renderSelectionNode(node: HierarchyNode, inherited: boolean, depth: number, view: TreeView): HTMLElement {
  const selection = getNodeSelection(node, inherited);
  const expanded = node.expanded ?? node.id === filesystemRoot?.id;
  const item = document.createElement("div");
  item.className = view === "canvas"
    ? `selection-canvas-node-column${expanded && (node.children?.length ?? 0) > 0 ? " expanded" : ""}`
    : "selection-tree-node";
  item.setAttribute("role", "treeitem");
  item.setAttribute("aria-level", String(depth + 1));

  const row = document.createElement("div");
  row.className = `selection-tree-row${view === "canvas" ? " selection-canvas-row" : ""} selection-state-${selection.state}`;

  if (node.type === "folder") {
    const canExpand = node.children === undefined
      ? node.loadChildren !== undefined
      : node.children.length > 0;
    if (canExpand) {
      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "selection-tree-toggle";
      toggle.textContent = node.loading ? "…" : expanded ? "⌄" : "›";
      toggle.setAttribute("aria-label", `${expanded ? "Collapse" : "Expand"} ${node.name}`);
      toggle.setAttribute("aria-expanded", String(expanded));
      toggle.disabled = node.loading === true;
      toggle.addEventListener("click", () => {
        void toggleSelectionFolder(node);
      });
      row.append(toggle);
    } else {
      const spacer = document.createElement("span");
      spacer.className = "selection-tree-toggle selection-tree-spacer";
      row.append(spacer);
    }
  } else {
    const spacer = document.createElement("span");
    spacer.className = "selection-tree-toggle selection-tree-spacer";
    row.append(spacer);
  }

  const icon = document.createElement("span");
  icon.className = `hierarchy-node-icon selection-tree-icon type-${node.type}`;
  icon.textContent = node.type === "folder" ? "▰" : "▤";
  const name = document.createElement("span");
  name.className = "selection-tree-name";
  name.textContent = node.name;
  const kind = document.createElement("small");
  kind.className = "selection-tree-kind";
  kind.textContent = node.type === "folder" ? "Folder" : "File";
  const label = document.createElement("span");
  label.className = "selection-tree-label";
  label.textContent = selection.state === "parent"
    ? "Parent · includes descendants"
    : selection.state === "stop" ? "Stop · folder only" : selection.included ? "Included" : "Not selected";
  const copy = document.createElement("span");
  copy.className = "selection-tree-copy";
  copy.append(name, kind, label);
  row.append(icon, copy);

  if (node.type === "folder") {
    const role = document.createElement("select");
    role.className = "selection-folder-role";
    role.setAttribute("aria-label", `Selection role for ${node.name}`);
    const options = [
      { value: "inherit", text: "Inherit" },
      { value: "parent", text: "Parent: include descendants" },
      { value: "stop", text: "Stop here" },
    ];
    options.forEach(({ value, text }) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = text;
      role.append(option);
    });
    role.value = folderModes.get(node.id) ?? "inherit";
    role.addEventListener("change", () => {
      if (role.value === "inherit") folderModes.delete(node.id);
      else if (role.value === "parent" || role.value === "stop") folderModes.set(node.id, role.value);
      renderSelectionTree();
      refreshSelectionStatus();
    });
    row.append(role);
  } else {
    const fileControl = document.createElement("input");
    fileControl.type = "checkbox";
    fileControl.className = "selection-file-toggle";
    fileControl.checked = selection.included;
    fileControl.setAttribute("aria-label", `Include ${node.name}`);
    fileControl.addEventListener("change", () => {
      if (fileControl.checked === inherited) fileOverrides.delete(node.id);
      else fileOverrides.set(node.id, fileControl.checked);
      renderSelectionTree();
      refreshSelectionStatus();
    });
    row.append(fileControl);
  }

  item.append(row);
  if (node.error) {
    const error = document.createElement("p");
    error.className = "selection-tree-error";
    error.textContent = node.error;
    item.append(error);
  }

  if (node.type === "folder" && expanded && node.children) {
    const children = document.createElement("div");
    children.className = view === "canvas" ? "selection-canvas-children" : "selection-tree-children";
    children.setAttribute("role", "group");
    const childrenInherited = selection.descendantsIncluded;
    node.children.forEach((child) => {
      children.append(renderSelectionNode(child, childrenInherited, depth + 1, view));
    });
    item.append(children);
  }

  return item;
}

function renderSelectionTree(): void {
  if (!filesystemRoot) return;
  if (selectionView === "canvas") {
    selectionTree.replaceChildren();
    selectionCanvasContent.replaceChildren(renderSelectionNode(filesystemRoot, false, 0, selectionView));
  } else {
    selectionCanvasContent.replaceChildren();
    selectionTree.replaceChildren(renderSelectionNode(filesystemRoot, false, 0, selectionView));
  }
}

function setSelectionView(view: TreeView): void {
  selectionView = view;
  selectionTreePane.classList.toggle("hidden", view !== "regular");
  selectionCanvasPane.classList.toggle("hidden", view !== "canvas");
  selectionViewButtons.forEach((button) => {
    const selected = button.dataset.selectionView === view;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  renderSelectionTree();
}

async function loadSelectionChildren(node: HierarchyNode): Promise<HierarchyNode[]> {
  if (node.children !== undefined) return node.children;
  if (!node.loadChildren) return [];
  const existingLoad = childLoads.get(node.id);
  if (existingLoad) return existingLoad;

  node.loading = true;
  node.error = undefined;
  renderSelectionTree();
  let load: Promise<HierarchyNode[]> = Promise.resolve([]);
  load = node.loadChildren()
    .then((children) => {
      node.children = children;
      return children;
    })
    .catch((error: unknown) => {
      node.error = `Could not load folder: ${String(error)}`;
      throw error;
    })
    .finally(() => {
      node.loading = false;
      if (childLoads.get(node.id) === load) childLoads.delete(node.id);
      renderSelectionTree();
    });
  childLoads.set(node.id, load);
  return load;
}

async function toggleSelectionFolder(node: HierarchyNode): Promise<void> {
  if (node.loading) return;
  const expanded = node.expanded ?? node.id === filesystemRoot?.id;
  if (node.children === undefined && node.loadChildren) {
    try {
      await loadSelectionChildren(node);
      node.expanded = true;
    } catch (error) {
      node.expanded = true;
      selectionWarning.textContent = `Could not load ${node.name}: ${String(error)}`;
      selectionWarning.hidden = false;
    }
  } else {
    node.expanded = !expanded;
  }
  renderSelectionTree();
}

async function scanIncludedFolder(
  folder: HierarchyNode,
  depth: number,
  folders: Set<string>,
  files: Set<string>,
  result: { tooDeep: boolean; tooManyFiles: boolean; errors: string[] },
): Promise<void> {
  folders.add(folder.id);
  if (folderModes.get(folder.id) === "stop") return;

  let children: HierarchyNode[];
  try {
    children = await loadSelectionChildren(folder);
  } catch (error) {
    result.errors.push(`${folder.name}: ${String(error)}`);
    return;
  }

  for (const child of children) {
    const childDepth = depth + 1;
    if (child.type === "file" && fileOverrides.get(child.id) === false) continue;
    if (childDepth > maxFolderDepth) result.tooDeep = true;
    if (child.type === "file") {
      files.add(child.id);
      if (files.size > maxFiles) result.tooManyFiles = true;
      continue;
    }

    folders.add(child.id);
    await scanIncludedFolder(child, childDepth, folders, files, result);
  }
}

async function updateSelectionStatus(): Promise<void> {
  const version = ++validationVersion;
  const hasExplicitSelection = folderModes.size > 0 || [...fileOverrides.values()].some(Boolean);
  const folders = new Set([...folderModes.entries()]
    .filter(([, mode]) => mode === "stop")
    .map(([path]) => path));
  const files = new Set([...fileOverrides.entries()]
    .filter(([, included]) => included)
    .map(([path]) => path));
  const result = { tooDeep: false, tooManyFiles: files.size > maxFiles, errors: [] as string[] };
  selectionStatus.textContent = "Checking selection…";
  selectionWarning.hidden = true;
  keepSelectionButton.disabled = !hasExplicitSelection;

  for (const [path, mode] of folderModes) {
    if (mode !== "parent") continue;
    const folder = hierarchyNodesByPath.get(path);
    if (!folder) {
      result.errors.push(`Could not find selected folder: ${path}`);
      continue;
    }
    await scanIncludedFolder(folder, 0, folders, files, result);
  }

  if (version !== validationVersion) return;
  selectedFolderPaths = folders;
  selectedFilePaths = files;

  const fileCount = result.tooManyFiles ? `more than ${maxFiles}` : String(files.size);
  selectionStatus.textContent = `${folders.size} folders and ${fileCount} files selected.`;
  const warnings: string[] = [];
  if (result.tooDeep) warnings.push(`Selection exceeds ${maxFolderDepth} indentations.`);
  if (result.tooManyFiles) warnings.push(`Selection exceeds ${maxFiles} files.`);
  if (result.errors.length) warnings.push(`Could not inspect: ${result.errors.join("; ")}`);
  if (warnings.length) {
    selectionWarning.textContent = `${warnings.join(" ")} You can still add the selected nodes, or adjust the selection first.`;
    selectionWarning.hidden = false;
  }
  keepSelectionButton.disabled = !hasExplicitSelection;
}

function refreshSelectionStatus(): void {
  selectionValidation = updateSelectionStatus();
}

function addSelectionToLibrary(): { records: number; connections: number } {
  const selectedPaths = new Set([...selectedFolderPaths, ...selectedFilePaths]);
  const records: AbstractionRecord[] = [];
  for (const path of selectedPaths) {
    const entry = entriesByPath.get(path);
    if (!entry) throw new Error(`Selected filesystem entry is unavailable: ${path}`);
    const parentPath = parentPathById.get(path);
    records.push({
      id: `filesystem:${path}`,
      detail: {
        name: entry.name,
        type: entry.is_dir ? "Folder" : "File",
        originalLocation: entry.is_dir ? entry.path : parentPath ?? filesystemRoot?.id ?? entry.path,
      },
    });
  }

  const connections: AbstractionConnection[] = [];
  for (const path of selectedPaths) {
    const parentPath = parentPathById.get(path);
    if (!parentPath) continue;
    const parentId = `filesystem:${parentPath}`;
    if (!selectedPaths.has(parentPath) && !abstractions.some((record) => record.id === parentId)) continue;
    const childId = `filesystem:${path}`;
    connections.push({
      id: `filesystem-connection:${encodeURIComponent(parentPath)}:${encodeURIComponent(path)}`,
      parentId,
      childId,
    });
  }
  return addAbstractionsToLibrary(records, connections);
}

function setSelectionWorkspace(open: boolean): void {
  explorerMode.classList.toggle("selection-mode", open);
  selectionWorkspace.classList.toggle("hidden", !open);
  selectButton.classList.toggle("hidden", open);
  viewSwitch.classList.toggle("hidden", open);
  modeTitle.textContent = open ? "Select folders and files to convert" : "Filesystem explorer";
  if (open) {
    renderSelectionTree();
    refreshSelectionStatus();
  }
}

async function loadFolder(path: string, details: DetailsPanel): Promise<void> {
  validationVersion += 1;
  setSelectionWorkspace(false);
  rootName.textContent = path.split(/[\\/]/).filter(Boolean).pop() ?? path;
  treeElement.replaceChildren();
  canvasTree.replaceChildren();
  details.clear();
  entriesByPath.clear();
  hierarchyNodesByPath.clear();
  parentPathById.clear();
  folderModes.clear();
  fileOverrides.clear();
  childLoads.clear();
  preparedSelection.clear();
  selectionResult.textContent = "";
  selectionResult.hidden = true;
  filesystemRoot = null;
  prepareButton.disabled = true;
  prepareButton.textContent = "Choose for abstractions";

  try {
    const entries = await invoke<TreeEntry[]>("list_directory", { path });
    const rootEntry: TreeEntry = {
      name: rootName.textContent ?? path,
      path,
      is_dir: true,
      size: 0,
    };
    entriesByPath.set(path, rootEntry);

    const root: HierarchyNode = {
      id: path,
      name: rootEntry.name,
      type: "folder",
      children: entries.map((entry) => toHierarchyNode(entry, path)),
    };
    hierarchyNodesByPath.set(path, root);
    filesystemRoot = root;
    prepareButton.disabled = false;
    renderHierarchyViews(canvasTree, treeElement, root, (node) => {
      const entry = entriesByPath.get(node.id);
      if (entry) void showSummary(entry, details).catch((error: unknown) => console.error(error));
    });
  } catch (error) {
    const message = `Could not load folder: ${String(error)}`;
    treeElement.textContent = message;
    canvasTree.textContent = message;
  }
}

export function initializeFilesystem(details: DetailsPanel, onSelectionAdded: () => void): void {
  selectButton.addEventListener("click", async () => {
    const folder = await invoke<string | null>("select_folder");
    if (folder) await loadFolder(folder, details);
  });
  prepareButton.addEventListener("click", () => {
    if (filesystemRoot) setSelectionWorkspace(true);
  });
  cancelSelectionButton.addEventListener("click", () => setSelectionWorkspace(false));
  const addSelection = (): void => {
    try {
      const added = addSelectionToLibrary();
      preparedSelection = new Set([...selectedFolderPaths, ...selectedFilePaths]);
      prepareButton.textContent = `Edit selection (${preparedSelection.size})`;
      selectionResult.textContent = added.records || added.connections
        ? `Added ${added.records} abstractions and ${added.connections} connections to this session's abstraction lists.`
        : "All selected nodes already exist in the in-memory library.";
      selectionResult.hidden = false;
      selectionWarning.hidden = true;
      setSelectionWorkspace(false);
      onSelectionAdded();
    } catch (error) {
      selectionWarning.textContent = `Could not add the selection: ${String(error)}`;
      selectionWarning.hidden = false;
    }
  };

  keepSelectionButton.addEventListener("click", async () => {
    if (addingSelection) return;
    addingSelection = true;
    keepSelectionButton.disabled = true;
    try {
      let validatedVersion: number;
      do {
        validatedVersion = validationVersion;
        await selectionValidation;
      } while (validatedVersion !== validationVersion);

      if (selectedFolderPaths.size + selectedFilePaths.size === 0) return;
      if (!selectionWarning.hidden) {
        selectionConfirmationMessage.textContent = `${selectionWarning.textContent} Are you sure you want to add the selected nodes?`;
        selectionConfirmation.showModal();
        return;
      }
      addSelection();
    } catch (error) {
      selectionWarning.textContent = `Could not add the selection: ${String(error)}`;
      selectionWarning.hidden = false;
    } finally {
      addingSelection = false;
    }
  });
  cancelConfirmationButton.addEventListener("click", () => selectionConfirmation.close());
  confirmSelectionButton.addEventListener("click", () => {
    selectionConfirmation.close();
    addSelection();
  });
  selectionConfirmation.addEventListener("close", () => {
    if (selectionWorkspace.classList.contains("hidden")) return;
    keepSelectionButton.disabled = !(folderModes.size > 0 || [...fileOverrides.values()].some(Boolean));
    keepSelectionButton.focus();
  });

  selectionViewButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const view = button.dataset.selectionView;
      if (view === "canvas" || view === "regular") setSelectionView(view);
    });
  });
  setSelectionView("regular");
}
