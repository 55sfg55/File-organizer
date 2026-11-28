import { invoke } from "@tauri-apps/api/core";

interface TreeEntry {
  name: string;
  path: string;
  is_dir: boolean;
  size: number;
}

interface FileSummary {
  name: string;
  path: string;
  extension: string;
  size: number;
  modified: string | null;
  kind: string;
}

const selectButton = document.querySelector<HTMLButtonElement>("#select-folder")!;
const treeElement = document.querySelector<HTMLElement>("#folder-tree")!;
const rootName = document.querySelector<HTMLElement>("#root-name")!;
const summaryEmpty = document.querySelector<HTMLElement>("#summary-empty")!;
const summaryContent = document.querySelector<HTMLElement>("#summary-content")!;

function formatSize(bytes: number): string {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

async function showSummary(entry: TreeEntry): Promise<void> {
  const summary = await invoke<FileSummary>("get_file_summary", { path: entry.path });
  summaryEmpty.classList.add("hidden");
  summaryContent.classList.remove("hidden");

  document.querySelector<HTMLElement>("#summary-name")!.textContent = summary.name;
  document.querySelector<HTMLElement>("#summary-type")!.textContent = summary.kind;
  document.querySelector<HTMLElement>("#summary-extension")!.textContent = summary.extension;
  document.querySelector<HTMLElement>("#summary-path")!.textContent = summary.path;
  document.querySelector<HTMLElement>("#summary-size")!.textContent = entry.is_dir ? "—" : formatSize(summary.size);
  document.querySelector<HTMLElement>("#summary-kind")!.textContent = summary.kind;
  document.querySelector<HTMLElement>("#summary-modified")!.textContent = summary.modified ?? "Unknown";

  const icon = document.querySelector<HTMLElement>("#summary-icon")!;
  icon.textContent = entry.is_dir ? "▣" : (summary.extension === "—" ? "F" : summary.extension.slice(0, 3));
}

async function createTreeRow(entry: TreeEntry, depth: number): Promise<HTMLElement> {
  const row = document.createElement("div");
  row.className = "tree-row";
  row.style.paddingLeft = `${10 + depth * 18}px`;

  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "tree-toggle";
  toggle.textContent = entry.is_dir ? "›" : "";

  const icon = document.createElement("span");
  icon.className = entry.is_dir ? "tree-icon folder-icon" : "tree-icon file-icon";
  icon.textContent = entry.is_dir ? "▰" : "▪";

  const name = document.createElement("span");
  name.className = "tree-name";
  name.textContent = entry.name;

  row.append(toggle, icon, name);

  let children: HTMLElement | null = null;
  let loaded = false;
  let loading = false;

  row.addEventListener("click", () => {
    document.querySelectorAll(".tree-row.selected").forEach((item) => item.classList.remove("selected"));
    row.classList.add("selected");
    void showSummary(entry);
  });

  if (entry.is_dir) {
    toggle.addEventListener("click", async (event) => {
      event.stopPropagation();
      if (loading) return;

      if (!children) {
        children = document.createElement("div");
        children.className = "tree-children";
        row.after(children);
      }

      if (loaded) {
        const isHidden = children.hidden;
        children.hidden = !isHidden;
        toggle.textContent = isHidden ? "⌄" : "›";
      } else {
        loading = true;
        toggle.textContent = "…";
        try {
          const entries = await invoke<TreeEntry[]>("list_directory", { path: entry.path });
          for (const child of entries) {
            children.append(await createTreeRow(child, depth + 1));
          }
          loaded = true;
          children.hidden = false;
          toggle.textContent = "⌄";
        } catch (error) {
          toggle.textContent = "›";
          console.error(error);
        } finally {
          loading = false;
        }
      }
    });
  } else {
    toggle.textContent = "";
  }

  return row;
}

async function loadFolder(path: string): Promise<void> {
  rootName.textContent = path.split(/[\\/]/).filter(Boolean).pop() ?? path;
  treeElement.replaceChildren();

  try {
    const entries = await invoke<TreeEntry[]>("list_directory", { path });
    for (const entry of entries) {
      treeElement.append(await createTreeRow(entry, 0));
    }
  } catch (error) {
    treeElement.textContent = `Could not load folder: ${String(error)}`;
  }
}

selectButton.addEventListener("click", async () => {
  const folder = await invoke<string | null>("select_folder");
  if (folder) await loadFolder(folder);
});
