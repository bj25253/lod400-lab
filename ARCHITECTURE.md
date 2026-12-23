# LOD 400 LAB — Architecture Reference (v49)

## 1. Directory Structure

```text
/
├── index.html                  # Primary viewer shell (lang="ja", Zero-Build ES Module entry)
├── css/
│   └── style.css               # Studio theme, responsive drawer/mobile tabs, capture-mode CSS
├── js/
│   ├── viewer.js               # Core controller: routing, catalog, 3D/2D lifecycle, LOI UI, capture API
│   └── pbr-materials.js        # Procedural textures, studio envMap, PBR/Teach/Xray material factory
├── nodes/
│   ├── catalog.json            # Single source of truth for discipline grouping, order, display codes & lifecycle
│   └── <node-id>/
│       ├── loi.json            # Node metadata, specs, parts LOI, camera presets & optional fields
│       └── model.js            # Exports buildModel(...) and optional pure-SVG build2DSection(...)
├── ARCHITECTURE.md             # System architecture & AI handoff contract
└── HANDOFF.md                  # Per-release delta manifest & verification record
```

> **Release Isolation Rule**: Legacy/unpublished folders (e.g., `draft`, `review`, `approved`) MUST NOT be included in published GitHub `main` releases. Do not rely on frontend catalog filtering for confidentiality.

## 2. Module Responsibilities

- **`index.html`**: Static HTML shell (`lang="ja"`), Tailwind CDN + Three.js r128 + Lucide UMD + `<script type="module" src="./js/viewer.js">`. Contains zero inline business logic.
- **`js/viewer.js`**:
  - Resolves all asset URLs from `const APP_ROOT = new URL('../', import.meta.url)` — completely decoupled from repository subpaths, custom domains, or nested HTML entry depth.
  - Parses & synchronizes URL state (`?node=&spec=&view=&capture=1`), manages `pushState` / `replaceState` / `popstate`, and guards async loads with a monotonic `requestId` ticket.
  - Runs 3D WebGL (`THREE.WebGLRenderer`) when available, and gracefully decouples Catalog + LOI + 2D SVG viewing when WebGL is unavailable.
  - Exposes read-only `window.__LOD400_VIEWER` and `lod400:capture-ready` event for headless thumbnail/OGP capture.
- **`js/pbr-materials.js`**: Stateless Three.js PBR material/texture helpers (`createProceduralTextures`, `buildStudioEnvMap`, `materialFactory`, `createWeldBeadMesh`, `createS10TBolts`). Only invoked when `webglReady === true`.
- **`nodes/<node-id>/model.js`**:
  - `buildModel({ model, spec, registerPart, clipPlane, createSmartMaterial })`: Builds 3D LOD 400 meshes and calls `registerPart(partId, group)` after populating each group.
  - `build2DSection({ model, spec })`: Pure SVG string generator. **Must have zero dependency on `THREE`, WebGL, or 3D scene state.**

## 3. Node Loading Flow

1. `initThree()` probes WebGL (`preserveDrawingBuffer` is `true` **only** when `?capture=1`). Failure sets `webglReady = false` without aborting startup.
2. `initCatalog()` fetches `resolveAsset('nodes/catalog.json')`, filters to published nodes (`!status || status === 'published'`), normalizes display codes (`S-01`..`X-02`), and renders the discipline sidebar.
3. Initial route is resolved from `URLSearchParams` (`node`, `spec`, `view`), falling back to `document.body.dataset.defaultNode`, then `catalogNodes[0].id`.
4. `switchModel(id, opts)` increments `requestId`, loads `loi.json` + `model.js` in parallel (cached in `nodeCache`), discards stale responses if `ticket !== requestId`, validates `spec`/`view`, rebuilds 3D (only if `webglReady`) and 2D/LOI UI, updates `document.title`, and syncs the URL.

## 4. URL Parameter Specification

| Parameter | Values / Example | Behavior |
| :--- | :--- | :--- |
| `node` | Permanent node ID (e.g. `x02-lgs-slab-head`) | Loads target node. Invalid/unknown ID safely falls back to first catalog node. Node switches use `history.pushState`. |
| `spec` | Valid `loi.specs[].id` (e.g. `eccentric-weld`) | Restores specification. Invalid ID falls back to `loi.defaultSpec`. Spec changes use `history.replaceState`. |
| `view` | `3d` \| `2d` | Restores 3D or 2D view. If `view=2d` on a 3D-only node, falls back to `3d`. If WebGL is unavailable and 2D exists, defaults to `2d`. View toggles use `history.replaceState`. |
| `capture` | `1` (P1 reserved) | Enables `preserveDrawingBuffer: true`, hides UI chrome (`body.capture-mode`), snaps camera instantly to `previewCamera` (or ISO default), and sets `window.__LOD400_CAPTURE_READY = true`. |

## 5. Data Field Ownership (Single Source of Truth)

| File | Authoritative Fields | Reserved Optional Fields |
| :--- | :--- | :--- |
| `nodes/catalog.json` | `schemaVersion`, `groups[]` (`id`, `code`, `label`, `subtitle`, `accent`, `reserved[]`), per-node `id` (permanent), `code` (`S-01`..`X-02`), `label`, `sub`, `status` (`draft`\|`review`\|`approved`\|`published`) | — |
| `nodes/<id>/loi.json` | `code`, `lod`, `title`, `subtitle`, `defaultSpec`, `cameraTarget`, `cameraRadius`, `steelFinish`, `specAxes`, `specs[]`, `parts[]` (`partId`, `name`, `jp`, `spec`, `tolerance`, `standard`, `note`, `teachColor`, `realColor`, `explodeVec`) | `summary`, `tags`, `related`, `references`, `addedVersion`, `updatedAt`, `previewCamera` (`{ theta, phi, radius, target }`), `status` |

> Never duplicate full `specs`/`parts` into `catalog.json`, and never fabricate missing `updatedAt` or `references` values.

## 6. Minimal Workflow to Add a New Node

1. Create `nodes/<new-id>/loi.json` and `nodes/<new-id>/model.js` (permanent kebab-case ID, e.g. `s04-rc-beam-column`).
2. Build & verify 3D `buildModel` first (all specs × `pbr`/`teach`, `MeshBasicMaterial === 0`). Add pure-SVG `build2DSection` after 3D sign-off.
3. Register the node in `nodes/catalog.json` under its discipline group with normalized `code` (e.g. `S-04`) and `"status": "published"` only when approved for release.
4. Do not modify `js/viewer.js` unless introducing a new engine capability.

## 7. Future Static OGP Entry Page Compatibility

Because `js/viewer.js` resolves all assets relative to `import.meta.url` (`new URL('../', import.meta.url)`), future lightweight static OGP pages (e.g. `/nodes/x02-lgs-slab-head/index.html`) can include static `<meta property="og:*">` tags, set `<body data-default-node="x02-lgs-slab-head">`, and load the shared `../../css/style.css` + `../../js/viewer.js` (or a thin `viewer-shell.js` wrapper) without duplicating engine code or breaking relative paths.
