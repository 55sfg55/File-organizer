import type { DetailsPanel } from "../../shared/details-panel";

export function initializeAbstractions(details: DetailsPanel): void {
  document.querySelectorAll<HTMLButtonElement>(".abstraction-item").forEach((item) => {
    item.setAttribute("aria-label", `Select ${item.dataset.name ?? "abstraction"}`);
    item.addEventListener("click", () => {
      document.querySelectorAll(".abstraction-item.selected").forEach((selected) => {
        selected.classList.remove("selected");
      });
      item.classList.add("selected");

      const name = item.dataset.name ?? item.textContent?.trim() ?? "Abstraction";
      const type = item.dataset.type ?? "Abstraction";
      const location = item.dataset.location;
      const description = item.dataset.description;

      details.show({
        name,
        type,
        subtitle: "Saved abstraction",
        icon: type === "Collection" ? "◈" : type === "Folder" ? "▰" : "▤",
        properties: [
          ...(description ? [{ label: "Description", value: description }] : []),
          ...(location ? [{ label: "Original location", value: location }] : []),
          { label: "Type", value: type },
        ],
      });
    });
  });
}
