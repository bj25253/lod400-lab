# LOD 400 LAB — v50 开发交接报告 (HANDOFF)

## BASE_VERSION
- **版本号**：`v49`
- **GitHub `main` Commit**：`2e4348cd05c9861f92582a18b8d43cd6b292db4c`
- **基准资产**：16 个活跃节点 × 59 种规格（`nodes/catalog.json`、`nodes/*/model.js`、`nodes/*/loi.json`、`js/pbr-materials.js` 零改动）

## TARGET_VERSION
- **版本号**：`v50`（查看器模块化、开发环境与公众环境彻底分离、v51 多入口兼容准备）

## v49 缺陷排查与本轮修复
1. **`js/viewer.js` 顶层强耦合 DOM 与自动启动**：v49 在模块顶层直接查询 DOM 并自启动，无法被 `viewer.html`、`dev/studio.html` 或未来 `details/{nodeId}.html` 复用。**已修复**：重构为无副作用的 `mountViewer(options)` 工厂函数，DOM 壳层抽离至 `js/viewer-shell.js`。
2. **`body.capture-mode` 漏藏 2D 缩放控制条**：v49 在 `?capture=1&view=2d` 时未隐藏左下角 2D 缩放按钮条。**已修复**：为该控制条补充 `#viewport-2d-controls` 并在 `css/style.css` 的 `body.capture-mode` 中隐藏（同时隐藏 `#dev-toolbar`）。
3. **节点加载与渲染错误缺少阶段分类及无缓存重载**：v49 仅显示笼统错误提示且 `nodeCache` 无法强制刷新。**已修复**：`js/viewer.js` 新增分阶段错误上报（`catalog`/`loi.json`/`loi.validate`/`model.js`/`buildModel`/`build2DSection`）及 `reloadCurrentNode()`（绕过 `nodeCache` + 附带 cache-bust 参数）。

## PUBLIC_RELEASE_FILES（`lod400lab-v50-update.zip`，共 7 个文件，零 `dev/` 混入）
- **新增**：
  - `js/viewer-shell.js` — 共享三栏工作台 DOM 壳层与页面引导器（`renderViewerShell` / `bootViewerPage`）。
  - `viewer.html` — 独立公众查看器入口（为 v51 首页独立化提前就位）。
- **修改**：
  - `index.html` — 精简为薄壳入口，挂载 `./js/viewer-shell.js`（`data-viewer-mode="public"`）。
  - `js/viewer.js` — 重构为单一共享核心引擎 `mountViewer(options)`，支持 `public`/`dev` 模式、`dev/dev-catalog.json` 叠加、分阶段错误诊断与 `reloadCurrentNode()`，保留全部 v49 URL 直达与 WebGL 降级能力。
  - `css/style.css` — 补充 `body.dev-mode` 桌面高度适配及 `body.capture-mode` 隐藏 `#viewport-2d-controls` / `#dev-toolbar`。
  - `ARCHITECTURE.md` — 更新至 v50 架构、公开/开发边界与 v51 多入口兼容规范。
  - `HANDOFF.md` — 本轮交接报告。

## DEV_ONLY_FILES（`lod400lab-v50-dev-tools.zip`，独立交付，共 3 个文件）
- `dev/studio.html` — 本地开发入口（`data-viewer-mode="dev"`，共享 `../js/viewer-shell.js` + `../js/viewer.js`）。
- `dev/dev-catalog.json` — 开发专用 WIP 节点叠加目录（不污染 `nodes/catalog.json`）。
- `dev/README.md` — 本地开发、WIP 调试与公开包隔离导出指南。

## TEST_RESULTS

### 一、实际运行测试（Node.js v18.20.4）
1. **ESM 语法检查**：`js/viewer.js`、`js/viewer-shell.js`、`js/pbr-materials.js` 全部通过 `node --input-type=module --check`。
2. **16 节点 × 59 规格 2D SVG 无 WebGL 回归**：`THREE = undefined` 下遍历全部 16 节点 × 59 规格调用 `build2DSection` → **59/59 PASS**。
3. **公众模式端到端测试（`mode: 'public'`）**：验证不生成 `#dev-toolbar`、自动过滤注入的 `draft` 节点（保持 `16 / 19 収録`）、`?node=x02-lgs-slab-head&spec=eccentric-weld&view=2d` 直达、`pushState`/`replaceState`/`popstate` 及异步竞态防护 → **PASS**。
4. **未来 `details/{nodeId}.html` + `?capture=1` 测试**：设置 `data-default-node="e03-roof-parapet"` + `?capture=1&view=2d` → 自动加载 `e03-roof-parapet`、`body.capture-mode` 生效、`isCaptureReady() === true` → **PASS**。
5. **开发模式端到端测试（`mode: 'dev'`）**：验证 `#dev-toolbar` 渲染、`dev/dev-catalog.json` WIP 叠加（`17 / 20 収録`）、`All`/`Published`/`WIP` 过滤、快速切规格、`reloadCurrentNode()` 及加载异常节点时 `#dev-error-panel` 与 `ERR:` 诊断徽标正常触发 → **PASS**。
6. **ZIP 分离打包与重新解压校验**：`lod400lab-v50-update.zip`（7 文件，0 个 `dev/` 文件）与 `lod400lab-v50-dev-tools.zip`（3 文件）分别解压至 `/tmp/verify_v50_*` 并逐文件比对 SHA-256 → **100% 字节一致（PASS）**。

### 二、未测试项（需本地/线上真实浏览器复核）
- 真实 GPU WebGL 3D 渲染与 2D/3D 反复切换（沙盒无出网与无头浏览器限制）。
- GitHub Pages 子路径部署下 `index.html`、`viewer.html` 与本地 `dev/studio.html` 的 CDN 加载与移动端触控抽屉。

## NEXT_TASK（v51 预告）
- 正式设计与开发公众首页 `index.html`、目录页 `catalog.html` 及静态节点详情页模板 `details/{nodeId}.html`（直接复用本轮 `js/viewer-shell.js` 与 `js/viewer.js`）。

## Release review
Public catalog requires explicit published status. Missing status is excluded.
