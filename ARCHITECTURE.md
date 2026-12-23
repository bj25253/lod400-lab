# LOD 400 LAB — Architecture Reference (v50)

## 1. Directory Structure & Public / Dev Boundary

```text
/  (Public Repository / GitHub Pages Root)
├── index.html                  # Public entry (currently mounts viewer; v51 will host formal homepage)
├── viewer.html                 # Dedicated public viewer entry (Zero-Build ES Module)
├── catalog.html                # [v51 reserved] Public catalog index entry
├── details/                    # [v51 reserved] Static per-node OGP detail entries (details/{nodeId}.html)
├── css/
│   └── style.css               # Shared studio theme, responsive layout, dev-mode height & capture-mode CSS
├── js/
│   ├── viewer-shell.js         # Shared 3-column DOM shell & page bootstrapper (renderViewerShell / bootViewerPage)
│   ├── viewer.js               # Single shared 3D/2D/LOI/URL core engine (mountViewer / APP_ROOT / resolveAsset)
│   └── pbr-materials.js        # Shared Three.js procedural PBR material & fastener/weld factory
├── nodes/
│   ├── catalog.json            # Public single source of truth (published nodes only)
│   └── <node-id>/
│       ├── loi.json            # Node metadata, specs, parts LOI, camera presets & optional fields
│       └── model.js            # Exports buildModel(...) and optional pure-SVG build2DSection(...)
├── ARCHITECTURE.md             # System architecture & AI handoff contract
└── HANDOFF.md                  # Per-release delta manifest & verification record

dev/  (Dev-Only — NEVER include in public release zips or GitHub Pages public deploys)
├── studio.html                 # Local dev entry (data-viewer-mode="dev", shares ../js/viewer-shell.js)
├── dev-catalog.json            # Local WIP node overlay (draft / review / approved)
└── README.md                   # Local dev workflow & clean public export guide
```

> **Strict Release Isolation Rule**: Public release packages (`lod400lab-vXX-update.zip`) and public deployments MUST ONLY contain public files and `status === "published"` nodes. `dev/`, `dev/dev-catalog.json`, unpublished WIP node folders, test data, and temporary preview HTMLs MUST remain strictly excluded from public release archives.

## 2. Shared Modular Viewer Architecture

Public and development entries share **one** 3D WebGL engine, **one** 2D SVG invocation path, **one** PBR material factory, and **one** DOM shell builder — never duplicate `viewer.js` across environments:

- **`js/viewer-shell.js`**:
  - Exports `renderViewerShell(mountTarget, { mode })` and `bootViewerPage(options)`.
  - Auto-boots when an HTML shell sets `<body data-viewer-autoboot="true">`.
  - Renders the identical 3-column workspace DOM for `index.html`, `viewer.html`, `dev/studio.html`, and future `details/{nodeId}.html`.
  - In `mode === 'dev'` only, renders the lightweight `#dev-toolbar` strip (showing `nodeId`, quick `specId` selector, publish `status` badge, `2D: READY / 3D-ONLY` indicator, `All / Published / WIP` filter, cache-bypass `再読込` button, and `#dev-error-panel` stage diagnostics). In `mode === 'public'`, zero dev DOM nodes are created.
- **`js/viewer.js`**:
  - Exports `APP_ROOT = new URL('../', import.meta.url)`, `resolveAsset(relPath)`, and `mountViewer(options)` with zero module top-level DOM side effects.
  - Supports `mode: 'public' | 'dev'`, `defaultNode`, `catalogPath`, `devOverlayPath` (loaded only in `dev`), and optional `dataProvider` (used by offline single-file Canvas previews without altering engine code).
  - Enforces strict `status === 'published'` filtering in public mode; merges optional `dev/dev-catalog.json` overlay in dev mode.
  - Manages URL state (`?node=&spec=&view=&capture=1`), `pushState` / `replaceState` / `popstate`, `requestId` async race guard, WebGL fallback to 2D/LOI, stage-level error classification (`catalog` / `loi.json` / `loi.validate` / `model.js` / `buildModel` / `build2DSection`), and `window.__LOD400_VIEWER`.
- **`js/pbr-materials.js`**:
  - Stateless Three.js PBR material/texture helpers (`createProceduralTextures`, `buildStudioEnvMap`, `materialFactory`, `createWeldBeadMesh`, `createS10TBolts`). Invoked only when `webglReady === true`.
- **`nodes/<node-id>/model.js`**:
  - `buildModel({ model, spec, registerPart, clipPlane, createSmartMaterial })`: Builds 3D LOD 400 meshes.
  - `build2DSection({ model, spec })`: Pure SVG string generator with zero dependency on `THREE` or WebGL.

## 3. Multi-Entry Compatibility (v51 Readiness)

Because `js/viewer.js` resolves all assets from `import.meta.url` (`APP_ROOT = new URL('../', import.meta.url)`) and `js/viewer-shell.js` mounts into `#viewer-app-root`, all planned v51 public entries work with zero engine changes:

| Entry File | Role | How It Integrates |
| :--- | :--- | :--- |
| `index.html` | Public landing / homepage (v51) | Currently mounts public viewer; in v51 can be replaced with formal homepage linking to `catalog.html`, `viewer.html`, and `details/{nodeId}.html`. |
| `catalog.html` | Public catalog browser (v51) | Reads `nodes/catalog.json` directly and links to `viewer.html?node=<id>` or `details/<id>.html`. |
| `viewer.html` | Dedicated full-screen public viewer | Thin HTML shell (`data-viewer-mode="public" data-viewer-autoboot="true"`) loading `./js/viewer-shell.js`. Preserves all v49 deep links. |
| `details/{nodeId}.html` | Static per-node OGP detail page (v51) | Static `<meta property="og:*">` tags + `<body data-viewer-mode="public" data-viewer-autoboot="true" data-default-node="{nodeId}">` loading `../css/style.css` and `../js/viewer-shell.js`. |
| `dev/studio.html` | Local dev workspace (Dev-Only) | Thin HTML shell (`data-viewer-mode="dev" data-viewer-autoboot="true"`) loading `../css/style.css` and `../js/viewer-shell.js`. |

## 4. URL Parameter Specification

| Parameter | Values / Example | Behavior |
| :--- | :--- | :--- |
| `node` | Permanent node ID (e.g. `x02-lgs-slab-head`) | Loads target node. Invalid/unknown ID safely falls back to `defaultNode` or first catalog node. Node switches use `history.pushState`. |
| `spec` | Valid `loi.specs[].id` (e.g. `eccentric-weld`) | Restores specification. Invalid ID falls back to `loi.defaultSpec`. Spec changes use `history.replaceState`. |
| `view` | `3d` \| `2d` | Restores 3D or 2D view. Falls back to `3d` if 2D is absent; defaults to `2d` if WebGL is unavailable and 2D exists. View toggles use `history.replaceState`. |
| `capture` | `1` | Enables `preserveDrawingBuffer: true`, hides all UI chrome (`body.capture-mode`, including `#viewport-2d-controls` and `#dev-toolbar`), snaps camera to `previewCamera` (or ISO), and sets `window.__LOD400_CAPTURE_READY = true`. |

## 5. Data Field Ownership (Single Source of Truth)

| File | Authoritative Fields | Scope |
| :--- | :--- | :--- |
| `nodes/catalog.json` | `schemaVersion`, `groups[]` (`id`, `code`, `label`, `subtitle`, `accent`, `reserved[]`), published nodes (`id`, `code`, `label`, `sub`, `status: "published"`) | Public |
| `dev/dev-catalog.json` | `schemaVersion`, `groups[]` containing local WIP nodes (`draft` / `review` / `approved`) merged only in `dev/studio.html` | Dev-Only |
| `nodes/<id>/loi.json` | `code`, `lod`, `title`, `subtitle`, `defaultSpec`, `cameraTarget`, `cameraRadius`, `steelFinish`, `specAxes`, `specs[]`, `parts[]`, optional `summary`, `tags`, `related`, `references`, `addedVersion`, `updatedAt`, `previewCamera`, `status` | Shared (publish only when approved) |

## 6. Minimal Workflow to Develop & Publish a New Node

1. Create `nodes/<new-id>/loi.json` and `nodes/<new-id>/model.js` (permanent kebab-case ID).
2. Register the node temporarily in `dev/dev-catalog.json` (`"status": "draft"`) without touching `nodes/catalog.json`.
3. Preview & debug in `dev/studio.html` (or Canvas Dev Preview): verify 3D across all specs (`pbr`/`teach`/`xray`), 2D SVG, LOI fields, and zero `#dev-error-panel` errors.
4. Once approved for public release, remove the entry from `dev/dev-catalog.json`, add it to `nodes/catalog.json` with `"status": "published"`, and export a clean diff-only public update zip excluding `dev/`.
