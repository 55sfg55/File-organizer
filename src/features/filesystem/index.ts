import { invoke } from "@tauri-apps/api/core";
import type { DetailsPanel } from "../../shared/details-panel";
import { renderHierarchyViews, type HierarchyNode } from "../../shared/hierarchy-view";
import type { FileSummary, TreeEntry } from "../../shared/types";

const selectButton = document.querySelector<HTMLButtonElement>("#select-folder")!;
const treeElement = document.querySelector<HTMLElement>("#folder-tree")!;
const canvasTree = document.querySelector<HTMLElement>("#canvas-tree")!;
const rootName = document.querySelector<HTMLElement>("#root-name")!;

const entriesByPath = new Map<string, TreeEntry>();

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

function toHierarchyNode(entry: TreeEntry): HierarchyNode {
  entriesByPath.set(entry.path, entry);
  const node: HierarchyNode = {
    id: entry.path,
    name: entry.name,
    type: entry.is_dir ? "folder" : "file",
  };

  if (entry.is_dir) {
    node.loadChildren = async () => {
      const entries = await invoke<TreeEntry[]>("list_directory", { path: entry.path });
      return entries.map(toHierarchyNode);
    };
  }

  return node;
}

async function loadFolder(path: string, details: DetailsPanel): Promise<void> {
  rootName.textContent = path.split(/[\\/]/).filter(Boolean).pop() ?? path;
  treeElement.replaceChildren();
  canvasTree.replaceChildren();
  details.clear();
  entriesByPath.clear();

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
      children: entries.map(toHierarchyNode),
    };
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

export function initializeFilesystem(details: DetailsPanel): void {
  selectButton.addEventListener("click", async () => {
    const folder = await invoke<string | null>("select_folder");
    if (folder) await loadFolder(folder, details);
  });
}
