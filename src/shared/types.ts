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
  created: number | null;
  modified: number | null;
  kind: string;
}

export type AbstractionType = "Collection" | "Folder" | "File";

export interface AbstractionDetail {
  name: string;
  type: AbstractionType;
  description?: string;
  originalLocation?: string;
}

export interface AbstractionRecord {
  id: string;
  detail: AbstractionDetail;
}

export interface AbstractionConnection {
  id: string;
  parentId: string;
  childId: string;
}

export type WorkspaceMode = "explorer" | "abstractions" | "map";
export type TreeView = "canvas" | "regular";
