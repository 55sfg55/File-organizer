export interface DetailProperty {
  label: string;
  value: string;
}

export interface ItemDetails {
  name: string;
  type: string;
  icon?: string;
  subtitle?: string;
  properties: DetailProperty[];
}

export interface DetailsPanel {
  show: (details: ItemDetails) => void;
  showTemporary: (details: ItemDetails) => void;
  restore: () => void;
  clear: () => void;
}

export function initializeDetailsPanel(): DetailsPanel {
  const drawer = document.querySelector<HTMLElement>("#details-drawer")!;
  const toggle = document.querySelector<HTMLButtonElement>("#details-tab")!;
  const content = document.querySelector<HTMLElement>("#details-content")!;
  const empty = document.querySelector<HTMLElement>("#details-empty")!;
  const selected = document.querySelector<HTMLElement>("#details-data")!;
  const properties = document.querySelector<HTMLElement>("#details-properties")!;
  let currentDetails: ItemDetails | null = null;

  const setExpanded = (expanded: boolean): void => {
    drawer.classList.toggle("expanded", expanded);
    toggle.setAttribute("aria-expanded", String(expanded));
    toggle.setAttribute("aria-label", `${expanded ? "Collapse" : "Expand"} details panel`);
    content.hidden = !expanded;
  };

  toggle.addEventListener("click", () => {
    setExpanded(!drawer.classList.contains("expanded"));
  });

  const render = (details: ItemDetails): void => {
    document.querySelector<HTMLElement>("#details-name")!.textContent = details.name;
    document.querySelector<HTMLElement>("#details-type")!.textContent = details.type;
    document.querySelector<HTMLElement>("#details-subtitle")!.textContent = details.subtitle ?? "";
    document.querySelector<HTMLElement>("#details-icon")!.textContent = details.icon ?? "◈";
    properties.replaceChildren(...details.properties.map(({ label, value }) => {
      const row = document.createElement("div");
      const term = document.createElement("dt");
      term.textContent = label;
      const description = document.createElement("dd");
      description.textContent = value;
      row.append(term, description);
      return row;
    }));

    empty.classList.add("hidden");
    selected.classList.remove("hidden");
  };

  const clear = (): void => {
    currentDetails = null;
    selected.classList.add("hidden");
    empty.classList.remove("hidden");
    properties.replaceChildren();
  };

  const show = (details: ItemDetails): void => {
    currentDetails = details;
    render(details);
  };

  const restore = (): void => {
    if (currentDetails) render(currentDetails);
    else clear();
  };

  setExpanded(false);
  return { show, showTemporary: render, restore, clear };
}
