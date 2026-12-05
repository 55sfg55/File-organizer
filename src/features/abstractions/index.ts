import type { DetailsPanel, ItemDetails } from "../../shared/details-panel";
import type { AbstractionConnection, AbstractionRecord, AbstractionType } from "../../shared/types";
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
const maxAbstractionListTextLength = 24;

let selectAbstractionCallback: ((id: string) => void) | null = null;

export function truncateAbstractionListText(text: string): string {
  return text.length > maxAbstractionListTextLength
    ? `${text.slice(0, maxAbstractionListTextLength - 3)}...`
    : text;
}

export function addAbstractionsToLibrary(
  records: AbstractionRecord[],
  connections: AbstractionConnection[],
): { records: number; connections: number } {
  const selectAbstraction = selectAbstractionCallback;
  if (!selectAbstraction) throw new Error("Abstraction library is not initialized");

  const knownRecordIds = new Set(abstractions.map((record) => record.id));
  const inputRecordIds = new Set<string>();
  for (const record of records) {
    if (inputRecordIds.has(record.id)) throw new Error(`Duplicate abstraction ID: ${record.id}`);
    inputRecordIds.add(record.id);
  }
  const newRecords = records.filter((record) => !knownRecordIds.has(record.id));
  const availableRecordIds = new Set([...knownRecordIds, ...newRecords.map((record) => record.id)]);

  const knownConnectionIds = new Map(abstractionConnections.map((connection) => [connection.id, connection]));
  const knownConnectionPairs = new Set(
    abstractionConnections.map((connection) => `${connection.parentId}\0${connection.childId}`),
  );
  const inputConnectionIds = new Set<string>();
  const newConnections: AbstractionConnection[] = [];
  for (const connection of connections) {
    if (inputConnectionIds.has(connection.id)) throw new Error(`Duplicate connection ID: ${connection.id}`);
    inputConnectionIds.add(connection.id);
    if (!availableRecordIds.has(connection.parentId) || !availableRecordIds.has(connection.childId)) {
      throw new Error(`Connection ${connection.id} references an unknown abstraction`);
    }

    const existing = knownConnectionIds.get(connection.id);
    if (existing && (existing.parentId !== connection.parentId || existing.childId !== connection.childId)) {
      throw new Error(`Connection ID is already in use: ${connection.id}`);
    }
    const pair = `${connection.parentId}\0${connection.childId}`;
    if (knownConnectionPairs.has(pair)) continue;
    knownConnectionPairs.add(pair);
    newConnections.push(connection);
  }

  abstractions.push(...newRecords);
  abstractionConnections.push(...newConnections);
  for (const record of [...newRecords].reverse()) {
    listByType[record.detail.type].prepend(createAbstractionButton(record, selectAbstraction));
  }
  return { records: newRecords.length, connections: newConnections.length };
}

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
  name.textContent = truncateAbstractionListText(detail.name);
  name.title = detail.name;
  const summary = document.createElement("small");
  const summaryText = detail.description ?? detail.originalLocation ?? detail.type;
  summary.textContent = truncateAbstractionListText(summaryText);
  summary.title = summaryText;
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
  selectAbstractionCallback = selectAbstraction;

  for (const record of abstractions) {
    listByType[record.detail.type].append(createAbstractionButton(record, selectAbstraction));
  }
  return selectAbstraction;
}
