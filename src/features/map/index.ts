import type { DetailsPanel } from "../../shared/details-panel";
import { renderHierarchyViews, type HierarchyNode } from "../../shared/hierarchy-view";

const mapCanvasContent = document.querySelector<HTMLElement>("#map-canvas-content")!;
const mapTreeContent = document.querySelector<HTMLElement>("#map-tree-content")!;

const mapRoot: HierarchyNode = {
  id: "workspace",
  name: "My workspace",
  type: "collection",
  children: [
    { id: "projects", name: "Projects", type: "folder" },
    { id: "references", name: "Design references", type: "collection" },
    { id: "overview", name: "Overview.pdf", type: "file" },
  ],
};

export function initializeMapView(details: DetailsPanel): void {
  renderHierarchyViews(mapCanvasContent, mapTreeContent, mapRoot, (node) => {
    const type = node.type[0].toUpperCase() + node.type.slice(1);
    details.show({
      name: node.name,
      type,
      subtitle: "Map hierarchy item",
      icon: node.type === "collection" ? "◈" : node.type === "folder" ? "▰" : "▤",
      properties: [
        { label: "Type", value: type },
        { label: "Map", value: mapRoot.name },
      ],
    });
  });
}
