# File Organizer

A Tauri desktop app for exploring a filesystem and organizing saved abstractions.

## Project structure

- `src/app/workspace.ts` wires mode navigation, view switching, and shared canvas controls.
- `src/features/abstractions/` makes placeholder abstractions selectable.
- `src/features/filesystem/` adapts filesystem entries, owns item summaries, and manages temporary in-memory abstraction selection.
- `src/features/map/` supplies placeholder hierarchy data and item details.
- `src/shared/hierarchy-view.ts` renders the shared canvas and regular tree views.
- `src/shared/canvas-navigation.ts` provides shared canvas zoom, wheel, and drag behavior.
- `src/shared/details-panel.ts` manages the collapsible, cross-workspace details tab.
- `src/shared/types.ts` contains shared UI data types.
- `src/styles.css` contains the workspace and feature styles.

The filesystem explorer is connected to Tauri commands. Its temporary abstraction-selection workspace supports regular and canvas views, parent and stopping-folder choices, and warns when selections exceed three indentations or 25 files. Confirmed selections are added to the in-memory abstraction and connection lists; they are not persisted to disk.

Map and Connections views have independent searches scoped to the selected abstraction and its descendants. Search scope stays fixed until refreshed; matches are highlighted orange and the original search root is highlighted darker.

## Development

- `npm run tauri dev:web` starts the Vite frontend.
- `npm run tauri dev` starts the Tauri desktop app.
- `npm run tauri build` type-checks and builds the frontend.
- `cargo tauri build` builds the app.