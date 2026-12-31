# WC (Web Components) module spec

This module is a **Lit-based Web Components** implementation of the ChessBuddy UI.

It’s an alternative frontend to the React app, built with:

- `lit` / `lit-element` custom elements
- MobX state (shared services from `../core/service/*`)
- Material Web Components (`@material/web`)
- `chessboard-element` for the board UI

> Unit tests are intentionally out of scope for this document.

---

## Goals and scope

- Provide a browser UI implemented as Web Components (`<cb-*>`).
- Reuse the domain logic and state from the shared `core/` package.
- Build to static assets (Vite) that can be hosted directly, or served by the `server` module via `/wc.html`.

---

## Tech stack

- Runtime (dev server): **Vite** (`bunx --bun vite`)
- Runtime (static preview): **Bun** `Bun.serve` via `wc/serve.ts`
- UI: **Lit** custom elements
- State: **MobX** + `@adobe/lit-mobx` (`MobxLitElement`)
- Components: **@material/web** (dialogs, tabs, buttons, etc.)
- Chessboard: **chessboard-element** web component

---

## Project layout

- `index.html`
  - Bootstraps the app by rendering `<cb-app></cb-app>`
  - Loads:
    - Google Identity script (`https://accounts.google.com/gsi/client`)
    - `/openings.js` (from `public/` in the repo root)
    - `src/app.ts` as the entry module

- `src/app.ts`
  - Defines the root component `<cb-app>`.
  - Calls `wcInit()` once (static initializer) to register all custom elements.
  - Composes the app UI using shared services from `core/service/index.service.ts`.

- `src/wc-init.ts`
  - Central “registration” file that instantiates all custom element classes.
  - Also instantiates required external/web components (Material components + `ChessBoardElement`).

- `dist/`
  - Vite build output.

---

## Build and dev

### Scripts (from `wc/package.json`)

- `bun run dev`
  - Starts Vite with Bun.

- `bun run build`
  - Builds static output into `wc/dist`.

### Static preview server

- `wc/serve.ts`
  - Minimal Bun static file server.
  - Serves files from `./dist` on port `3002`.
  - Intended for local preview of a built bundle.

---

## Runtime integration with the main server

The backend server module (`server/`) can serve the WC build:

- `/wc.html` → `../wc/dist/index.html`

The WC module’s Vite config also uses `publicDir: '../public'`, so runtime assets (like `/png/*`, `/mp3/*`, `/mp4/*`, `/openings.js`) are expected to be available at the same origin under those paths.

---

## Shared state and services

The WC UI imports shared singleton services from:

- `../../core/service/index.service.ts`

Examples used by `src/app.ts`:

- `playService`, `editService`, `renderingService`
- `analyzerService`
- `messageService`, `mediaService`
- `dashboardService`, `historyService`, `configService`

These services are treated as the single source of truth for the UI.

**Reactive rendering:** Many components extend `MobxLitElement` and use MobX observables so UI re-renders when service state changes.

---

## UI composition

### Root component: `<cb-app>` (`src/app.ts`)

`<cb-app>` composes the main view:

- Left: `<cb-cp>` (analysis/cp widget)
- Center: `<cb-playerinfobar>` (top), `<cb-board>`, `<cb-playerinfobar>` (bottom)
- Right: `<cb-panel>` hosting three pages via slots:
  - `log`, `hist`, `edit`

It also includes two dialogs:

- `<cb-message-dialog>` for modal messages
- `<cb-dialog-mp4>` for video playback

Configuration is handled via:

- `<cb-config-dialog>` and tabbed config child components

### Component registration pattern

The project uses an explicit “touch every component” approach in `wcInit()`:

- Instantiates every custom element class (e.g. `new Board()`), which ensures the decorators run and browser registers the tag.
- Instantiates external components (Material Web + `ChessBoardElement`) to ensure they register too.

---

## Board component

File: `src/board.ts`

Custom element: `<cb-board>`

Responsibilities:

- Render the chessboard using `<chess-board>` (from `chessboard-element`).
- Map between pixel coordinates and squares for click handling.
- Compute markers (edit square, facts, hints, castling) using `playService.mark*` callbacks.
- Handle piece dragging via a custom `drop` event (`ChessBoardEvent`):
  - If `config.getBoardLogic().onPieceDrop(source,target)` returns false, the event is prevented and `snapback` is requested.
- Handle click-to-select and edit mode interactions via `editService`.

The board position comes from:

- blank board (`FEN.CLEAR_GAME`) if `rendering.showBlank`
- edit fen if `edit.showEdit`
- otherwise current `playService.fen`

Theme:

- Toggles `body.dark-mode` based on `rendering.darkTheme`.

---

## Panel and navigation

File: `src/panel.ts`

Custom element: `<cb-panel>`

Responsibilities:

- Top navigation: three Material tabs (play/pause/undo, history/edit toggle, settings).
- Shows one of three slot pages based on state:
  - `log`, `hist`, or `edit`
- Uses `dashboardService`, `historyService`, `editService`, and `playService` to compute button icons and which panel is visible.

---

## Configuration dialog

File: `src/config-dialog.ts`

Custom element: `<cb-config-dialog>`

Responsibilities:

- Renders a Material dialog containing:
  - A Material tab bar
  - A single visible slot for the active tab (`slot name="${config.showTab}"`)
- Delegates state to `ConfigService`:
  - `showConfig`, `showTab`
  - `switchTabAction()`, `closeConfigAction()`

Child config components (instantiated in `wc-init.ts`) include:

- `<cb-config-game>`
- `<cb-config-display>`
- `<cb-config-human>`
- `<cb-config-bot>`
- `<cb-config-clock>`
- `<cb-config-bluetooth>`

---

## Message dialog

File: `src/message-dialog.ts`

Custom element: `<cb-message-dialog>`

Responsibilities:

- Render a Material alert dialog whenever `messageService.show` is true.
- Registers an initializer callback via `message.initialize()` in `updated()`.
- Renders different button sets depending on `message.name` (e.g. about, undo, promotion, end).
- Invokes message callback on dialog close, passing the className of the clicked button.

---

## Assets and external scripts

`index.html` includes:

- Google Identity Services script
- `/openings.js`
- Material icon font css

Static assets used by the UI are expected under repo root `public/` (served at `/png`, `/mp3`, `/mp4`, etc.).

---

## Known limitations / TODOs

- `wc/serve.ts` is a very small static server; it doesn’t set content types or implement SPA fallback. It’s intended for quick local preview of a built bundle.
