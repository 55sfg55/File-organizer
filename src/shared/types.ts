export interface TreeEntry {
  name: string;
  path: string;
  is_dir: boolean;
  size: number;
}

export interface FileSummary {
  name: string;
  path: string;
  extension: string;
  size: number;
  modified: string | null;
  kind: string;
}

export type WorkspaceMode = "explorer" | "abstractions" | "map";
export type TreeView = "canvas" | "regular";
