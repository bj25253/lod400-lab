# LOD 400 LAB — v49 开发交接报告 (HANDOFF)

## BASE_VERSION
- **版本号**：`v48`
- **GitHub `main` Commit**：`974249184e2350c934de6bb42073d664f9ae86a7`
- **基准资产规模**：16 个活跃节点、59 种规格（`nodes/*/model.js` 与 `nodes/*/loi.json` 几何与规格定义零改动）

## TARGET_VERSION
- **版本号**：`v49`（底层架构升级：资源路径解耦、URL 独立直达、2D/WebGL 解耦、数据结构统一、页面语言修正及 P1 能力预留）

## ADDED_FILES
- `ARCHITECTURE.md` — 记录目录结构、模块职责、节点加载流程、URL 参数规范、数据字段归属、新增节点最小流程、未来静态 OGP 入口兼容方式及发布隔离原则。
- `HANDOFF.md` — 本轮交接报告（含运行测试与静态检查明细）。

## MODIFIED_FILES
- `index.html` — 将 `<html lang="zh-CN">` 修正为 `<html lang="ja">`；移除 `Noto Sans SC` 字体请求；清理不自然中文表述（`教学カラー` → `教材カラー`、`多重スイッチ` → `複合パラメータ`）；新增当前链接复制按钮 `#btn-copy-link`、WebGL 不可用时切换 2D 按钮 `#btn-fallback-2d` 与 2D 降级日文提示条 `#webgl-2d-notice`。
- `css/style.css` — 调整字体栈为日文优先（`'Inter', 'Noto Sans JP', sans-serif`）；新增 `body.capture-mode` 截图捕获模式样式（隐藏工具条、侧边栏与悬浮层）。
- `js/viewer.js` — 引入 `APP_ROOT = new URL('../', import.meta.url)` 与 `resolveAsset()` 彻底解耦资源路径；实现 `?node=&spec=&view=` URL 独立直达、`pushState`（切节点）/ `replaceState`（切规格与视图）/ `popstate` 前进后退、`requestId` 异步竞态防护、无效参数安全降级与复制链接按钮；将 UI/LOI/2D 视图绑定从 WebGL 初始化解耦（WebGL 不可用时仍可浏览目录、读取 LOI 并查看全部 2D SVG 断面）；预留 `?capture=1`（仅在 capture 模式启用 `preserveDrawingBuffer: true`、支持瞬时定位 `previewCamera` 并触发 `lod400:capture-ready` 与 `window.__LOD400_CAPTURE_READY`）、`<body data-default-node="...">` 静态 OGP 入口钩子及 `draft|review|approved|published` 状态校验。
- `nodes/catalog.json` — 新增 `"schemaVersion": 2`；统一规范全部 16 个节点显示编号为 `S-01` ~ `X-02`（永久 `id` 保持 100% 不变）；为活跃节点补充 `"status": "published"`；不编造缺失的技术资料、日期或规范出处。

## DELETED_FILES
- 无（0 个文件删除）。

## TEST_RESULTS

### 一、实际运行测试（Runtime Tests）
1. **ESM 语法解析（Node.js v18.20.4）**：
   - `node --input-type=module --check < js/viewer.js` → **PASS**
   - `node --input-type=module --check < js/pbr-materials.js` → **PASS**
2. **全部 16 节点 × 59 规格 2D SVG 无 WebGL 独立渲染测试（Node.js，`globalThis.THREE = undefined`）**：
   - 遍历 `nodes/catalog.json` 全部 16 个节点 × 59 种规格，直接调用各 `nodes/*/model.js` 的 `build2DSection({ model, spec })` → **59/59 PASS**，均返回有效 `<svg>...</svg>`，无任何 `THREE`/WebGL 依赖报错。
3. **`import.meta.url` 多部署路径解析测试（Node.js）**：
   - 模拟 GitHub Pages 子路径（`https://bj25253.github.io/lod400-lab/js/viewer.js`）、独立域名根目录（`https://lod400lab.example/js/viewer.js`）、嵌套静态页入口（`https://lod400lab.example/nodes/x02-lgs-slab-head/` 加载 `../../js/viewer.js`）、本地 HTTP 服务器（`http://127.0.0.1:8080/js/viewer.js`）→ **4/4 PASS**，均准确解析 `nodes/catalog.json`、`nodes/<id>/loi.json`、`nodes/<id>/model.js`。
4. **`js/viewer.js` 端到端路由与降级集成测试（Node.js ESM + DOM/History/Fetch 真实磁盘文件加载，`globalThis.THREE = undefined`）**：
   - **Test 1（URL 直达 + 无 WebGL 独立运行）**：打开 `?node=x02-lgs-slab-head&spec=eccentric-weld&view=2d` → 16 个目录按钮完整渲染，自动定位 `X-02` / `eccentric-weld` / `2d`，2D SVG（6,525 字符）与 LOI 正常渲染，`#webgl-fallback` 隐藏，`#webgl-2d-notice` 显示 → **PASS**。
   - **Test 2（History 策略验证）**：点击目录切换至 `s07-steel-stair` 触发 `pushState`；切换规格至 `checker-plate` 触发 `replaceState` → **PASS**。
   - **Test 3（浏览器前进后退）**：派发 `popstate` 返回 `x02-lgs-slab-head&spec=eccentric-weld&view=2d` → 节点、规格与视图完整恢复 → **PASS**。
   - **Test 4（异步加载竞态防护）**：连续快速点击 `e03-roof-parapet` 后立即点击 `s01-diaphragm` → 最终稳定停留在 `s01-diaphragm`，无旧请求回写覆盖 → **PASS**。
   - **Test 5（无效参数安全降级）**：传入 `?node=nonexistent-999&spec=bad-spec&view=invalid` → 自动安全回退至 `s01-diaphragm` / `250` / `2d`，无未捕获异常 → **PASS**。
   - **Test 6（复制当前链接）**：点击 `#btn-copy-link` → 剪贴板写入规范化 URL `https://bj25253.github.io/lod400-lab/?node=s01-diaphragm&spec=250&view=2d` → **PASS**。
   - **Test 7（P1 静态 OGP 入口钩子 + `?capture=1` 模式）**：设置 `<body data-default-node="e03-roof-parapet">` 并访问 `?capture=1&view=2d` → 自动加载 `e03-roof-parapet`，`body.capture-mode` 生效，`window.__LOD400_VIEWER.isCaptureReady() === true`，`lod400:capture-ready` 事件触发 → **PASS**。
5. **Diff-Only ZIP 打包与重新解压校验**：
   - 仅打包相对 v48 发生变化的 6 个文件至 `lod400lab-v49-update.zip`，随后解压至 `/tmp/verify_v49_zip` 并与工作目录逐文件比对 SHA-256 → **6/6 字节级一致（PASS）**。

### 二、静态代码检查（Static Checks）
- 核对 `nodes/catalog.json`：16 个活跃节点永久 ID 与 v48 100% 一致，全部显示编号符合 `^[SEIX]-\d{2}$`，59 种规格完整保留。
- 核对 `nodes/*/model.js` 与 `nodes/*/loi.json`：相对 v48 零修改，未触碰任何已有建筑几何构造与尺寸。
- 核对 `index.html`：`lang="ja"` 已生效，无 `教学カラー` / `多重スイッチ` / `Noto Sans SC` 残留。
- 核对 `js/viewer.js`：无硬编码仓库名/域名；`preserveDrawingBuffer` 仅绑定 `isCaptureMode`（普通访客恒为 `false`）。

### 三、未测试项（如实标注）
- **未在真实联网浏览器中实测**：当前沙盒无出网权限且容器环境限制无头 Chromium 启动，因此以下项需在本地 HTTP 服务器或部署至 GitHub Pages 后由人工/真实浏览器复核：
  1. GitHub Pages 线上子路径（`https://bj25253.github.io/lod400-lab/`）真实访问与 CDN（Three.js / Tailwind / Lucide）加载。
  2. 真实 GPU WebGL 3D 交互（旋转/平移/剖切/PBR/X線透過）与 2D/3D 反复切换无退化。
  3. 真实浏览器 `?capture=1` 下的 `canvas.toDataURL()` / 截图工具实拍及 `navigator.clipboard.writeText` 权限提示。
  4. 移动端 Safari / Chrome 触控手势与抽屉菜单联动。

## KNOWN_ISSUES
- `lod400lab_v49_preview.html` 为单文件内联预览版（将 `catalog.json`、`loi.json` 与 16 个 `model.js` 内联以便在 Canvas 离线预览），受沙盒 `about:srcdoc` 安全策略限制，预览内 `history.pushState` / `replaceState` 会被静默捕获忽略（不影响 URL 参数解析、规范化链接生成与正常部署环境）。
- 仓库历史遗留未引用的旧目录（如 `nodes/e02-cladding/`、`nodes/i03-lgs-wall/`）不在 `catalog.json` 中，本轮未做删除，后续发布脚本应仅按 `catalog.json` 中 `status === "published"` 的节点白名单打包。

## NEXT_TASK
1. 将 `lod400lab-v49-update.zip` 中的 6 个文件覆盖至本地仓库并在浏览器实测 GitHub Pages 子路径、3D/2D 切换及 `?node=x02-lgs-slab-head&spec=eccentric-weld&view=2d` 直达。
2. 验收通过后推进 v50（按小G审查意见）：搭建基于 `?capture=1` + `previewCamera` 的自动化缩略图/OGP 截图管线，以及轻量静态节点 OGP 入口页模板。
