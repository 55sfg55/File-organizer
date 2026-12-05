# File Organizer

A Tauri desktop app for exploring a filesystem and organizing saved abstractions.

## Project structure

- `src/app/workspace.ts` wires mode navigation, view switching, and shared canvas controls.
- `src/features/abstractions/` makes placeholder abstractions selectable.
- `src/features/filesystem/` adapts filesystem entries and owns item summaries.
- `src/features/map/` supplies placeholder hierarchy data and item details.
- `src/shared/hierarchy-view.ts` renders the shared canvas and regular tree views.
- `src/shared/canvas-navigation.ts` provides shared canvas zoom, wheel, and drag behavior.
- `src/shared/details-panel.ts` manages the collapsible, cross-workspace details tab.
- `src/shared/types.ts` contains shared UI data types.
- `src/styles.css` contains the workspace and feature styles.

The filesystem explorer is connected to Tauri commands. Abstractions and maps currently use placeholder data.

## Development

- `npm run tauri dev:web` starts the Vite frontend.
- `npm run tauri dev` starts the Tauri desktop app.
- `npm run tauri build` type-checks and builds the frontend.
- `cargo tauri build` builds the app.