# FlowCraft

**FlowCraft** is a modern, local-first visual flowchart and workflow builder built with React, TypeScript, `@xyflow/react`, Zustand, and Tailwind CSS. Design engineering workflows, validate logic paths, auto-layout complex diagrams, and export publication-ready PNG, SVG, or JSON files directly in the browser — with no backend or authentication required.

> **Local-first storage:** All workflows are saved locally in your browser via `localStorage` (`flowcraft-library-v1`). Workflows are **not** synced across devices or browsers. Use **Export JSON** to back up or transfer workflows between machines.

---

## Key Features

- **Interactive Visual Canvas:** Dotted grid workspace powered by `@xyflow/react` v13 with smooth pan/zoom, live zoom percentage controls, fit-to-view, and toggleable minimap.
- **7 Custom Node Silhouettes:** Memoized React components for **Start**, **End**, **Process**, **Decision** (SVG diamond), **Input / Output** (SVG parallelogram), **Database** (SVG cylinder), and **Text Note**.
- **Drag-and-Drop & Touch Quick-Add:** Drag nodes accurately onto the canvas at any zoom level, or tap `+` for mobile/touch and keyboard insertion.
- **Connection Validation & Edge Styling:** Blocks invalid, self, duplicate, incoming-to-Start, outgoing-from-End, and Text Note edges. Supports **Smooth Step**, **Straight**, and **Bezier** routing, animated dashed flows, and one-click decision branch labels (`Yes`, `No`, `Retry`, `Error`).
- **Functional Properties Inspector:** Context-aware editor for single nodes (label, description, 7 semantic accent colors, coordinates, duplicate, delete), single edges, multi-selection bulk actions, and empty-canvas diagram stats.
- **Bounded Undo / Redo Engine:** 50-operation history stack with continuous drag coalescing, 700ms text-edit coalescing, and automatic redo invalidation on new mutations.
- **Local Persistence & Workflow Library:** Versioned `localStorage` schema (`schemaVersion: 1`) with 900ms debounced auto-save, manual Save (`Ctrl/Cmd + S`), live save status pill, corrupted-storage backup preservation, quota error handling, and full library management (create, rename, duplicate, search, switch, delete).
- **8 Built-in Workflow Templates:** Dynamic inline SVG previews for *User Authentication Flow*, *CI/CD Deployment Pipeline*, *REST API Request Lifecycle*, *E-Commerce Checkout*, *Bug Tracking and Resolution*, *Employee Leave Approval*, *Banking Loan Approval*, and *Blank Workflow*.
- **Automatic Graph Layout:** Lazily loaded `@dagrejs/dagre` layout supporting Top-to-Bottom (`TB`) and Left-to-Right (`LR`), configurable spacing presets, cycles, disconnected components, and side-aligned Text Notes — undoable as a single step.
- **Non-Blocking Workflow Validation:** Cycle-safe BFS validator flagging missing Start/End nodes, disconnected nodes, unreachable nodes, insufficient Decision branches, and broken edge references.
- **PNG, SVG & JSON Import/Export:** Full-bounds `2×` Retina PNG export, standalone validated SVG export (light, dark, theme, or transparent background), and schema-validated JSON import/export with input sanitization.
- **Accessibility & Theming:** Synchronized Light & Dark themes, keyboard focus rings, modal focus trapping, `prefers-reduced-motion` support, and a React Error Boundary that preserves saved workflows.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| UI Framework | React 19, TypeScript 6 |
| Build Tool | Vite 8 (Rolldown bundler & code-splitting) |
| Styling | Tailwind CSS v4 (CSS custom properties theme tokens) |
| Canvas Engine | `@xyflow/react` v13 |
| State Management | Zustand v5 |
| Icons | Lucide React |
| Auto Layout *(lazy)* | `@dagrejs/dagre` v3 |
| Image Export *(lazy)* | Standalone Pure SVG Renderer + HTML5 Canvas (`2×` PNG) |
| Linting & Tests | ESLint (`typescript-eslint`, `react-hooks`), Node.js native test runner |

---

## Architecture Overview

```mermaid
flowchart TD
    Main["main.tsx (StrictMode + ErrorBoundary)"] --> App["App.tsx"]
    App --> Shell["AppShell.tsx (ReactFlowProvider + Theme Sync)"]

    Shell --> Top["TopBar.tsx"]
    Shell --> Left["LeftSidebar.tsx (Node Palette)"]
    Shell --> Canvas["FlowCanvas.tsx (@xyflow/react)"]
    Shell --> Right["RightSidebar.tsx (Properties Inspector)"]
    Shell --> Hooks["useKeyboardShortcuts.ts / useAutoSave.ts"]

    Top --> Library["WorkflowLibraryModal.tsx"]
    Top --> Templates["TemplatesModal.tsx"]
    Top --> Export["ExportMenu.tsx"]
    Top --> Layout["AutoLayoutMenu.tsx"]
    Top --> Validation["ValidationPopover.tsx"]

    Export -. "lazy import()" .-> ImgUtil["utils/imageExport.ts + utils/svgRenderer.ts"]
    Layout -. "lazy import()" .-> LayoutUtil["utils/autoLayout.ts (@dagrejs/dagre)"]

    Top & Left & Canvas & Right & Hooks <--> Store["store/useFlowStore.ts (Zustand)"]
    Store --> Graph["utils/flowGraph.ts"]
    Store --> History["utils/history.ts"]
    Store --> Schema["utils/workflowSchema.ts"]
    Store --> Storage["utils/workflowStorage.ts"]
    Validation --> Validator["utils/workflowValidation.ts"]
```

---

## Folder Structure

```text
├── public/
│   ├── favicon.svg
│   └── og-preview.svg
├── src/
│   ├── components/
│   │   ├── canvas/         # FlowCanvas, CanvasControls, EmptyCanvasOverlay, nodeTypes
│   │   ├── layout/         # AppShell, TopBar, LeftSidebar, RightSidebar
│   │   ├── modals/         # WorkflowLibraryModal, TemplatesModal, ExportMenu, AutoLayoutMenu, ValidationPopover
│   │   ├── nodes/          # Start, End, Process, Decision, InputOutput, Database, TextNote
│   │   └── ui/             # Button, ConfirmDialog, ErrorBoundary, NodeIcon, ToastBanner
│   ├── constants/          # Node definitions, accent tokens & minimap colors
│   ├── data/               # Starter workflow & 8 built-in templates
│   ├── hooks/              # useAutoSave, useFocusTrap, useKeyboardShortcuts
│   ├── store/              # useFlowStore (Zustand state, CRUD, library, history)
│   ├── types/              # TypeScript domain & versioned workflow schema types
│   └── utils/              # flowGraph, history, workflowSchema, workflowStorage, workflowValidation, autoLayout, svgRenderer, imageExport, download, cn
├── tests/                  # Automated unit tests (Node.js native test runner)
├── eslint.config.js
├── vercel.json
└── vite.config.ts
```

---

## Getting Started

### Prerequisites
- **Node.js** `>= 22.12.0` (pinned in `.nvmrc`)
- **npm** `>= 10`

### Local Installation

```bash
npm ci
npm run dev
```

### Available Commands

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite development server |
| `npm run lint` | Run ESLint across TypeScript and TSX files |
| `npm test` | Run all automated unit tests (`node --test --experimental-strip-types`) |
| `npm run typecheck` | Run strict TypeScript check (`tsc -b --noEmit`) |
| `npm run build` | Typecheck and build production bundle to `dist/` |
| `npm run preview` | Preview the production `dist/` build locally |

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl / Cmd + S` | Save workflow locally |
| `Ctrl / Cmd + Z` | Undo (up to 50 steps) |
| `Ctrl / Cmd + Shift + Z` or `Ctrl / Cmd + Y` | Redo |
| `Ctrl / Cmd + D` | Duplicate selected nodes |
| `Delete` or `Backspace` | Delete selected nodes/edges |
| `Ctrl / Cmd + A` | Select all canvas elements |
| `Escape` | Clear selection / close active modal |

> Shortcuts (except `Ctrl/Cmd + S`) are automatically suppressed while typing inside form fields or when a modal dialog is open.

---

## Deployment on Vercel

FlowCraft is configured as a static Vite application with security headers and immutable asset caching in [vercel.json](vercel.json).

1. Push this repository to GitHub.
2. Import the repository in Vercel.
3. Confirm project settings:
   - **Framework Preset:** `Vite`
   - **Install Command:** `npm ci`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
   - **Node.js Version:** `22.x`
4. Deploy — no environment variables or API keys are required.

---

## Known Limitations

- Workflows are stored locally in `localStorage` and do **not** sync across browsers or devices; browser storage caps (~5 MB depending on browser) apply.
- Very large diagrams exceeding browser canvas pixel limits automatically fall back from `2×` to `1×` PNG resolution, or prompt the user to export lossless SVG instead.
- Automated browser end-to-end testing depends on a local Chrome remote debugging session or Playwright installation; core logic is verified via unit tests and static checks.
- No real-time multiplayer collaboration, user accounts, or cloud backend is included in this version.
