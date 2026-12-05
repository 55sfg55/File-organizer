interface HierarchySearchOptions {
  input: HTMLInputElement;
  refreshButton: HTMLButtonElement;
  containers: HTMLElement[];
  getSelectedRootId: () => string | null;
  getChildIds: (id: string) => string[];
  getName: (id: string) => string | null;
}

export function attachHierarchySearch({
  input,
  refreshButton,
  containers,
  getSelectedRootId,
  getChildIds,
  getName,
}: HierarchySearchOptions): { updateRenderedHighlights: () => void } {
  let hasSnapshot = false;
  let snapshotRootId: string | null = null;
  let snapshotNames = new Map<string, string>();

  const updateRenderedHighlights = (): void => {
    const query = input.value.trim().toLowerCase();
    const matchingIds = new Set(
      query
        ? [...snapshotNames.entries()]
            .filter(([, name]) => name.toLowerCase().includes(query))
            .map(([id]) => id)
        : [],
    );

    for (const container of containers) {
      container.querySelectorAll<HTMLElement>("[data-hierarchy-id]").forEach((element) => {
        const id = element.dataset.hierarchyId;
        element.classList.toggle("search-match", id !== undefined && matchingIds.has(id));
        element.classList.toggle("search-origin", Boolean(query) && id === snapshotRootId);
      });
    }
  };

  const captureSnapshot = (): void => {
    snapshotRootId = getSelectedRootId();
    snapshotNames = new Map();
    hasSnapshot = true;
    if (snapshotRootId) {
      const visited = new Set<string>();
      const pending = [snapshotRootId];
      while (pending.length) {
        const id = pending.pop();
        if (id === undefined) continue;
        if (visited.has(id)) continue;
        visited.add(id);
        const name = getName(id);
        if (name !== null) snapshotNames.set(id, name);
        getChildIds(id).forEach((childId) => pending.push(childId));
      }
    }
    updateRenderedHighlights();
  };

  input.addEventListener("input", () => {
    if (input.value.trim() && !hasSnapshot) captureSnapshot();
    else updateRenderedHighlights();
  });
  refreshButton.addEventListener("click", captureSnapshot);

  return { updateRenderedHighlights };
}
