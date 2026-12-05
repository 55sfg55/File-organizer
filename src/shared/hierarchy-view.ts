export type HierarchyItemType = "collection" | "folder" | "file";

export interface HierarchyNode {
  id: string;
  name: string;
  type: HierarchyItemType;
  children?: HierarchyNode[];
  loadChildren?: () => Promise<HierarchyNode[]>;
  expanded?: boolean;
  loading?: boolean;
  error?: string;
}

export interface HierarchyMultiParentLayout {
  parents: HierarchyNode[];
  child: HierarchyNode;
}

type SelectHandler = (node: HierarchyNode) => void;

export function renderHierarchyViews(
  canvasRoot: HTMLElement,
  treeRoot: HTMLElement,
  root: HierarchyNode | HierarchyMultiParentLayout,
  onSelect?: SelectHandler,
  initialSelectedId: string | null = null,
  onDoubleSelect?: SelectHandler,
  afterRender?: () => void,
): void {
  let selectedId = initialSelectedId;

  const render = (): void => {
    if (isMultiParentLayout(root)) {
      canvasRoot.replaceChildren(createMultiParentCanvas(root));
      treeRoot.replaceChildren(createMultiParentTree(root));
    } else {
      canvasRoot.replaceChildren(createCanvasNode(root));
      treeRoot.replaceChildren(createTreeNode(root));
    }
    selectRenderedNode(selectedId);
    afterRender?.();
  };

  const select = (node: HierarchyNode): void => {
    selectedId = node.id;
    selectRenderedNode(selectedId);
    onSelect?.(node);
  };

  const selectRenderedNode = (id: string | null): void => {
    [canvasRoot, treeRoot].forEach((view) => {
      view.querySelectorAll<HTMLElement>("[data-hierarchy-id]").forEach((element) => {
        element.classList.toggle("selected", element.dataset.hierarchyId === id);
      });
    });
  };

  const toggle = (node: HierarchyNode): void => {
    if (node.loading) return;

    if (node.children === undefined && node.loadChildren) {
      node.loading = true;
      node.error = undefined;
      node.expanded = true;
      render();
      void node.loadChildren()
        .then((children) => {
          node.children = children;
          node.expanded = true;
        })
        .catch((error: unknown) => {
          node.error = `Could not load folder: ${String(error)}`;
        })
        .finally(() => {
          node.loading = false;
          render();
        });
      return;
    }

    node.expanded = !(node.expanded ?? node.children !== undefined);
    render();
  };

  function createCanvasNode(node: HierarchyNode): HTMLElement {
    const branch = document.createElement("div");
    branch.className = "hierarchy-node-column";
    branch.dataset.hierarchyId = node.id;

    const card = document.createElement("div");
    card.className = `hierarchy-node-card type-${node.type}`;
    card.dataset.hierarchyId = node.id;

    const selectButton = document.createElement("button");
    selectButton.type = "button";
    selectButton.className = "hierarchy-node-select";
    selectButton.setAttribute("aria-label", `Select ${node.name}`);
    selectButton.addEventListener("click", () => select(node));
    selectButton.addEventListener("dblclick", () => onDoubleSelect?.(node));

    const icon = document.createElement("span");
    icon.className = "hierarchy-node-icon";
    icon.textContent = iconFor(node.type);

    const copy = document.createElement("span");
    copy.className = "hierarchy-node-copy";
    const name = document.createElement("span");
    name.className = "hierarchy-node-name";
    name.textContent = node.name;
    const type = document.createElement("small");
    type.className = "hierarchy-node-type";
    type.textContent = labelFor(node.type);
    copy.append(name, type);
    selectButton.append(icon, copy);
    card.append(selectButton);
    branch.append(card);

    const expandable = canExpand(node);
    if (expandable) {
      const toggleButton = document.createElement("button");
      toggleButton.type = "button";
      toggleButton.className = "hierarchy-node-toggle";
      toggleButton.textContent = node.loading ? "…" : isExpanded(node) ? "⌄" : "›";
      toggleButton.setAttribute("aria-label", `${isExpanded(node) ? "Collapse" : "Expand"} ${node.name}`);
      toggleButton.setAttribute("aria-expanded", String(isExpanded(node)));
      toggleButton.addEventListener("click", () => toggle(node));
      card.append(toggleButton);

      const children = document.createElement("div");
      children.className = "hierarchy-node-children";
      children.hidden = !isExpanded(node);
      children.classList.toggle("empty", node.loading === true || node.error !== undefined || node.children?.length === 0);
      appendChildren(children, node, createCanvasNode);
      branch.classList.toggle("expanded", isExpanded(node) && (node.children?.length ?? 0) > 0);
      branch.append(children);
    }

    return branch;
  }

  function createTreeNode(node: HierarchyNode): HTMLElement {
    const branch = document.createElement("div");
    branch.className = "hierarchy-tree-node";

    const row = document.createElement("div");
    row.className = `hierarchy-tree-row type-${node.type}`;
    row.dataset.hierarchyId = node.id;

    const expandable = canExpand(node);
    if (expandable) {
      const toggleButton = document.createElement("button");
      toggleButton.type = "button";
      toggleButton.className = "hierarchy-tree-toggle";
      toggleButton.textContent = node.loading ? "…" : isExpanded(node) ? "⌄" : "›";
      toggleButton.setAttribute("aria-label", `${isExpanded(node) ? "Collapse" : "Expand"} ${node.name}`);
      toggleButton.setAttribute("aria-expanded", String(isExpanded(node)));
      toggleButton.addEventListener("click", () => toggle(node));
      row.append(toggleButton);
    } else {
      const spacer = document.createElement("span");
      spacer.className = "hierarchy-tree-spacer";
      row.append(spacer);
    }

    const selectButton = document.createElement("button");
    selectButton.type = "button";
    selectButton.className = "hierarchy-tree-select";
    selectButton.setAttribute("aria-label", `Select ${node.name}`);
    selectButton.addEventListener("click", () => select(node));
    selectButton.addEventListener("dblclick", () => onDoubleSelect?.(node));

    const icon = document.createElement("span");
    icon.className = "hierarchy-node-icon";
    icon.textContent = iconFor(node.type);
    const name = document.createElement("span");
    name.className = "hierarchy-tree-name";
    name.textContent = node.name;
    const type = document.createElement("small");
    type.className = "hierarchy-tree-type";
    type.textContent = labelFor(node.type);
    selectButton.append(icon, name, type);
    row.append(selectButton);
    branch.append(row);

    if (expandable) {
      const children = document.createElement("div");
      children.className = "hierarchy-tree-children";
      children.hidden = !isExpanded(node);
      appendChildren(children, node, createTreeNode);
      branch.append(children);
    }

    return branch;
  }

  function createMultiParentCanvas(layout: HierarchyMultiParentLayout): HTMLElement {
    const container = document.createElement("div");
    container.className = "hierarchy-multi-parent-canvas";

    const parents = document.createElement("div");
    parents.className = "hierarchy-multi-parent-canvas-parents";
    layout.parents.forEach((parent) => parents.append(createCanvasNode(parent)));

    const child = document.createElement("div");
    child.className = "hierarchy-multi-parent-canvas-child";
    child.append(createCanvasNode(layout.child));
    container.append(parents, child);
    return container;
  }

  function createMultiParentTree(layout: HierarchyMultiParentLayout): HTMLElement {
    const container = document.createElement("div");
    container.className = "hierarchy-multi-parent-tree";

    const parents = document.createElement("div");
    parents.className = "hierarchy-multi-parent-tree-parents";
    layout.parents.forEach((parent) => parents.append(createTreeNode(parent)));

    const child = document.createElement("div");
    child.className = "hierarchy-multi-parent-tree-child";
    child.append(createTreeNode(layout.child));
    container.append(parents, child);
    return container;
  }

  function appendChildren<T extends HTMLElement>(
    container: HTMLElement,
    node: HierarchyNode,
    createNode: (child: HierarchyNode) => T,
  ): void {
    if (node.loading) {
      container.append(createMessage("Loading…", "hierarchy-loading"));
    } else if (node.error) {
      container.append(createMessage(node.error, "hierarchy-error"));
    } else if (node.children?.length) {
      for (const child of node.children) container.append(createNode(child));
    } else if (node.children) {
      container.append(createMessage("Empty folder", "hierarchy-empty"));
    }
  }

  render();
}

function isMultiParentLayout(root: HierarchyNode | HierarchyMultiParentLayout): root is HierarchyMultiParentLayout {
  return "parents" in root;
}

function canExpand(node: HierarchyNode): boolean {
  return node.children !== undefined || node.loadChildren !== undefined;
}

function isExpanded(node: HierarchyNode): boolean {
  return node.expanded ?? node.children !== undefined;
}

function iconFor(type: HierarchyItemType): string {
  if (type === "collection") return "◈";
  if (type === "folder") return "▰";
  return "▤";
}

function labelFor(type: HierarchyItemType): string {
  return type[0].toUpperCase() + type.slice(1);
}

function createMessage(text: string, className: string): HTMLElement {
  const message = document.createElement("span");
  message.className = className;
  message.textContent = text;
  return message;
}