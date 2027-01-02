# ChessBuddy Angular Module Specifications

This module provides an **Angular 22** standalone-component frontend for ChessBuddy, built with:

- **Angular 22** (zoneless change detection, standalone components, signals)
- **MobX** bridged into Angular Signals via `mobxSignal()` (`src/mobx-signal.ts`)
- **Angular Material** (`@angular/material`) for dialogs, tabs, buttons, checkboxes, inputs, and selects
- **Tailwind CSS v4** (`@tailwindcss/vite`) with class-based dark theme synced to `renderingService.darkTheme`
- **`chessboard-element`** (MIT Web Component) embedded via `CUSTOM_ELEMENTS_SCHEMA`

## Build and dev

- `bun run dev`: Starts the Vite dev server (`@analogjs/vite-plugin-angular` + `@tailwindcss/vite`)
- `bun run build`: Builds static assets into `angular/dist`
- `bun run lint`: Runs ESLint on `src/**/*.ts`

## Server integration

Served by the `server` module at `/angular.html` (`../angular/dist/index.html`) with shared static assets from `../public` and `../assets`.
