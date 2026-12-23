# 建築納まり3D図鑑（LOD 400 LAB）— v51.1 修正版开发交接报告 (HANDOFF)

## BASE_VERSION
- **版本号**：`v50`
- **GitHub `main` Commit**：`ed63a39fa9717ed925a6d09dacb3bd821e129dc0`
- **重要同步确认**：`js/viewer.js` 与 `js/site-config.js` 均严格执行 `status === 'published'` 过滤，自动排除缺失 `status` 或非 `published` 节点。
- **几何资产**：既有 16 节点 × 59 规格的 `nodes/*/model.js`、`nodes/*/loi.json` 与 `js/pbr-materials.js` 零改动。

## TARGET_VERSION
- **版本号**：`v51.1`（基于小G技术验收反馈 No.005 的 v50 → v51.1 累计公开增量修正版）

## v51.1 针对性修正清单
1. **P0-01 首页 3D 舞台修复（`js/public-home.js`）**：
   - 完整对照 `js/viewer.js` 的 `rebuildScene()` 与 `registerPart()` 合同，抽离可测核心函数 `buildHeroModelSceneGroup()`。
   - 废除空 `registerPart: () => {}`，创建独立 `rootGroup`，完整校验并接收全部注册构件（`Object.keys(partGroups).length === model.parts.length`）。
   - `buildModel()` 返回值仅作为可选辅助图形处理（允许返回 `null`）。
   - 正确调用 `createProceduralTextures()` 初始化 PBR 贴图，并使用 `materialFactory(state, clipPlane)` 生成 `createSmartMaterial`。
   - 基于完整 `rootGroup` 计算 `THREE.Box3` 包围盒、比例缩放及镜头定位。
2. **P0-02 规格统计修复与发布同步规范（`nodes/catalog.json` + `js/site-config.js`）**：
   - 从全部 16 个公开节点的真实 `nodes/{id}/loi.json` 自动提取 `specs.length` 写入 `nodes/catalog.json` 的 `specCount` 字段（总计 16 节点、59 规格、4 分类），禁止硬编码总数 59，亦不在首页批量请求 `loi.json`。
   - **未来节点发布同步规范**：每次新增或修改节点规格后、发布至公开 `catalog.json` 前，必须执行同步流程：读取各公开节点 `loi.json` 更新 `catalog.json` 中的 `specCount`/`has3D`/`has2D`/`thumb`，并按 `defaultSpec` 重新生成对应 `assets/thumbs/{id}.svg`。
3. **P1-01 默认规格统一（`js/site-config.js` + `js/public-home.js` + `assets/thumbs/*.svg`）**：
   - 在 `js/site-config.js` 统一提供 `resolveDefaultSpec(loi)`：优先匹配 `loi.defaultSpec`，缺失或无效时才回退 `specs[0]`。
   - 首页 3D 舞台、查看器（`js/viewer.js`）与全部 16 张 2D SVG 缩略图均统一遵循该规则；已重点复核 `X-02`（`defaultSpec: "eccentric-clamp"`）、`I-04`（`high-s100`）、`I-05`（`tile`）并重新生成全部 16 张缩略图。
4. **P1-02 搜索优化（`js/site-config.js`）**：
   - 新增 `normalizeSearchText()`，对检索词与被检索字段统一执行 `String.prototype.normalize('NFKC').trim().toLowerCase()`，完整兼容日语全角/半角英数、符号、片假名与全角空格输入。

## PUBLIC_RELEASE_FILES（`lod400lab-v51.1-update.zip`，v50 → v51.1 累计公开增量包，共 27 个文件，零 `dev/` 混入）
- **新增**：
  - `catalog.html` — 全部节点目录页
  - `css/public.css` — 独立公众网站视觉样式表
  - `js/site-config.js` — 集中品牌配置、`isPublishedNode()`、`resolveDefaultSpec()`、`normalizeSearchText()`、搜索与共享卡片组件
  - `js/public-home.js` — 公众首页逻辑与 `buildHeroModelSceneGroup()` 3D 舞台引擎
  - `js/public-catalog.js` — 全部节点目录页筛选与 URL 状态同步脚本
  - `assets/thumbs/*.svg`（16 个文件）— 按 `loi.defaultSpec` 实算生成的 2D CAD 断面图缩略图
- **修改**：
  - `index.html` — 公众首页（含顶部旧版深链接 `/?node=...&spec=...&view=...&capture=...` 同步转发至 `./viewer.html`）
  - `viewer.html` — 统一公众页面标题
  - `js/viewer-shell.js` — 公众模式新增首页/目录导航及可点击分类面包屑（开发模式零干扰）
  - `js/viewer.js` — 同步 `#bc-group` 分类目录链接，保留 `if (!isDevMode) return item.status === 'published';`
  - `nodes/catalog.json` — 自动同步 16 个公开节点的真实 `specCount`、`has3D`、`has2D`、`tags`、`thumb`
  - `HANDOFF.md` — 本轮交接报告

## TEST_RESULTS（严格区分实际运行测试 / 静态检查 / 未验证项目）

### 一、实际运行测试（Node.js v18.20.4 + 真实 Three.js r128）
1. **P0-01 & P1-01 首页 3D 舞台实测（调用真实 `buildHeroModelSceneGroup` + `materialFactory` + Three.js r128）**：
   - `S-01`（`s01-diaphragm`）：`spec=250` | 构件注册 `8/8` | 有效网格 `86` | 有效材质 `86` | 包围盒 `3.40 × 4.19 × 1.21` → **PASS**
   - `S-07`（`s07-steel-stair`）：`spec=mortar-tread` | 构件注册 `8/8` | 有效网格 `635` | 有效材质 `652` | 包围盒 `5.62 × 5.02 × 3.60` → **PASS**
   - `X-02`（`x02-lgs-slab-head`）：`spec=eccentric-clamp`（命中 `loi.defaultSpec`）| 构件注册 `6/6` | 有效网格 `404` | 有效材质 `506` | 包围盒 `2.23 × 1.88 × 2.20` → **PASS**
2. **P0-02 规格统计实测**：运行 `extractPublishedCatalog(catalog.json)` 并逐一比对 16 个 `nodes/{id}/loi.json` → `16` 公开节点、`59` 规格、`4` 分类，16/16 `specCount` 与 `loi.json` 一致 → **PASS**。
3. **P1-01 缩略图实算再生**：遍历 16 个公开节点按 `loi.defaultSpec` 运行真实 `build2DSection` 生成 `assets/thumbs/*.svg`，确认 `assets/thumbs/x02-lgs-slab-head.svg` 为偏心クランプ默认规格 → **16/16 PASS**。
4. **P1-02 Unicode NFKC 搜索实测**：`"lgs" === "ＬＧＳ"`（6 条）、`"S-07" === "Ｓ－０７"`（1 条）、`"rc" === "ＲＣ"`（16 条）、`"パラペット" === "ﾊﾟﾗﾍﾟｯﾄ"`（1 条）、`"s 階段" === "Ｓ　階段"`（1 条）→ **5/5 PASS**。
5. **ZIP 重新解压与 SHA-256 校验**：`lod400lab-v51.1-update.zip` 解压至 `/tmp/verify_v51_1_pub` 后与源码逐文件比对 SHA-256（27 文件，0 个 `dev/` 文件）→ **100% 字节一致（PASS）**。

### 二、静态检查
1. **ESM 模块语法检查**：`js/site-config.js`、`js/public-home.js`、`js/public-catalog.js`、`js/viewer-shell.js`、`js/viewer.js`、`js/pbr-materials.js` 全部通过 `node --input-type=module --check` → **6/6 PASS**。
2. **Canvas 预览脚本语法检查**：提取 `lod400lab_v51.1_preview.html` 内联脚本通过 `node --check`，且零 `fetch(` / 零 `import(` → **PASS**。
3. **边界与合规扫描**：`git status` 确认基准 Commit 为 `ed63a39fa9717ed925a6d09dacb3bd821e129dc0`，零 `dev/` 改动、零 `nodes/*/model.js` 与 `nodes/*/loi.json` 改动；`index.html`/`catalog.html` 零开发按钮、零第三方统计或外链嵌入 → **PASS**。

### 三、未验证项目（需真实浏览器 / GitHub Pages 线上复核）
1. 真实 GPU 浏览器中首页 WebGL 3D 舞台的实际画面渲染、材质光照观感、触摸拖拽旋转与切换节点时的显存释放。
2. WebGL 禁用环境下的 2D SVG 自动降级表现。
3. GitHub Pages 线上部署后，旧链接 `/?node=x02-lgs-slab-head&spec=eccentric-clamp&view=2d` 的实际重定向跳转与 `catalog.html` 浏览器前进/后退历史栈表现。

## v51.2 · Public UI · 2026-12-23

Base 5c4983476e128ab288e12a88789242e508ca68ff. Public home rotates S-07, X-02 and S-01, with manual pause and reduced-motion support. Public inspector uses four tabs. Preserve the existing three-tab mobile dev shell and full desktop dev inspector. Public resource failures retry once then offer a default section and manual retry. No node edits. Keep stable node IDs when revising labels or display codes.

### Proposed roadmap (pending, not shipped)
- v52 GitHub collaboration, content validation and conflict checks.
- v53 Loading resilience and search precision, including synonyms.
- v54 Homepage and navigation polish.
- v55 Pre-rendered 3D thumbnails and catalog views.
- v56 Viewer usability and mobile tests.
- v57 Related details, favorites and recent history.
- v58 Sharing cards, indexing and privacy review for analytics.
- v59 Requests and corrections.
- v60 Step-by-step construction diagrams and synchronized side-by-side specification comparison.
