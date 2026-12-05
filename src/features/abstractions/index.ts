import type { DetailsPanel, ItemDetails } from "../../shared/details-panel";
import type { AbstractionRecord, AbstractionType } from "../../shared/types";
import { abstractionConnections, abstractions, mapCollectionIds } from "./data";

const placeholderDates = {
  created: "Nov 20, 2026",
  modified: "Dec 3, 2026",
  added: "Dec 4, 2026",
};

const fileSizes: Record<string, string> = {
  docx: "486 KB",
  md: "4 KB",
  pdf: "1.8 MB",
  pptx: "3.4 MB",
  svg: "12 KB",
  txt: "2 KB",
  xlsx: "212 KB",
};

const listByType: Record<AbstractionType, HTMLElement> = {
  Collection: document.querySelector<HTMLElement>("#abstraction-collections")!,
  Folder: document.querySelector<HTMLElement>("#abstraction-folders")!,
  File: document.querySelector<HTMLElement>("#abstraction-files")!,
};

export function createAbstractionDetails(record: AbstractionRecord): ItemDetails {
  const { detail } = record;
  const displayType = mapCollectionIds.has(record.id) ? "Collection/Map" : detail.type;
  const extension = detail.type === "File" ? detail.name.split(".").pop()?.toLowerCase() ?? "" : "";
  const connectionIds = abstractionConnections
    .filter((connection) => connection.parentId === record.id || connection.childId === record.id)
    .map((connection) => connection.id);
  const properties = [
    { label: "ID", value: record.id },
    ...(detail.description ? [{ label: "Description", value: detail.description }] : []),
    ...(detail.originalLocation ? [{ label: "Original location", value: detail.originalLocation }] : []),
    ...(detail.type === "File"
      ? [
          { label: "Kind", value: "File" },
          { label: "Extension", value: extension.toUpperCase() || "—" },
          { label: "Size", value: fileSizes[extension] ?? "—" },
        ]
      : []),
    { label: "Created", value: placeholderDates.created },
    { label: "Modified", value: placeholderDates.modified },
    { label: "Added to abstractions", value: placeholderDates.added },
    { label: "Connection IDs", value: connectionIds.length ? connectionIds.join(", ") : "None" },
    { label: "Type", value: displayType },
  ];

  return {
    name: detail.name,
    type: displayType,
    subtitle: "Saved abstraction",
    icon: detail.type === "Collection" ? "◈" : detail.type === "Folder" ? "▰" : "▤",
    properties,
  };
}

function createAbstractionButton(
  record: AbstractionRecord,
  selectAbstraction: (id: string) => void,
): HTMLLIElement {
  const listItem = document.createElement("li");
  const button = document.createElement("button");
  const { detail } = record;
  button.type = "button";
  button.className = "abstraction-item";
  button.dataset.abstractionId = record.id;
  button.dataset.name = detail.name;
  button.dataset.type = detail.type;
  if (detail.description) button.dataset.description = detail.description;
  if (detail.originalLocation) button.dataset.location = detail.originalLocation;
  button.setAttribute("aria-label", `Select ${detail.name}`);
  button.addEventListener("click", () => selectAbstraction(record.id));

  const name = document.createElement("span");
  name.textContent = detail.name;
  const summary = document.createElement("small");
  summary.textContent = detail.description ?? detail.originalLocation ?? detail.type;
  button.append(name, summary);
  listItem.append(button);
  return listItem;
}

export function initializeAbstractions(
  details: DetailsPanel,
  onSelectAbstraction: (id: string) => void,
): (id: string) => void {
  const selectAbstraction = (id: string): void => {
    const record = abstractions.find((abstraction) => abstraction.id === id);
    if (!record) throw new Error(`Unknown abstraction ID: ${id}`);
    const button = [...document.querySelectorAll<HTMLButtonElement>(".abstraction-item")]
      .find((item) => item.dataset.abstractionId === id);
    if (!button) throw new Error(`No list item exists for abstraction ID: ${id}`);

    document.querySelectorAll<HTMLButtonElement>("#abstractions-mode .abstraction-item.selected").forEach((selected) => {
      selected.classList.remove("selected");
    });
    button.classList.add("selected");
    document.querySelectorAll<HTMLButtonElement>("#abstraction-map-list .map-reference").forEach((reference) => {
      reference.classList.toggle("selected", reference.dataset.mapId === id);
    });

    details.show(createAbstractionDetails(record));
    onSelectAbstraction(id);
  };

  for (const record of abstractions) {
    listByType[record.detail.type].append(createAbstractionButton(record, selectAbstraction));
  }
  return selectAbstraction;
}
