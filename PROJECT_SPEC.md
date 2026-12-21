# LOD 400 LAB 项目总规范

## 1. 定位与边界

LOD 400 LAB 是基于 Web3D、PBR 和 LOI 的建筑施工納まり教学平台。模型依据 JASS 等公开标准独立制作，帮助学习者观察部材关系、施工顺序和易错位置。当前只有两个节点。

| 节点 | 重点 | 可切换规格 |
| --- | --- | --- |
| S01 · S造 柱梁接合部（通しダイアフラム形式） | 中空角形鋼管、通しダイアフラム、柱内裏当て金、改良型スカラップ、エンドタブ、溶接和 S10T 螺栓 | □-250×9、□-300×12、□-350×16 |
| E02 · 角波鋼板 外装出隅納まり | 鉄骨方管、断熱材、透湿防水シート、胴縁、角波鋼板、出隅役物及シーリング | GL ブラック、シルバー、モスG |

沿用原型的教学比例。LOI 中的规格和公差是教材文案，场景中为便于观察而放大的板厚、间隙和标记不能直接量取为加工尺寸。NG 模式使用部材省略或闪烁提示说明风险，不进行受力、漏水或规范合规计算。

## 2. 工程边界

```text
index.html                      入口、响应式布局、视窗、侧栏、免責事項
css/style.css                   工作室网格、控件、窄屏布局
js/pbr-materials.js             程序纹理、PMREM、材质工厂、S10T 组件和焊道
js/viewer.js                    目录、相机、剖切、拾取、分解、图层与 LOI
nodes/catalog.json              有序节点清单
nodes/s01-diaphragm/loi.json    S01 属性和规格
nodes/s01-diaphragm/model.js    S01 几何
nodes/e02-cladding/loi.json     E02 属性和规格
nodes/e02-cladding/model.js     E02 几何
README.md                       本地启动与部署
PROJECT_SPEC.md                 本规范
```

使用静态 HTML、原生 ES Modules 和现有 CDN。Three.js r128 由入口脚本提供全局 THREE，Tailwind 和 Lucide 保留原型版本。仓库内无需构建脚本、包管理器或后端。页面入口使用相对路径。JSON 通过标准 `fetch('./nodes/catalog.json')` 和 `` fetch(`./nodes/${id}/loi.json`) `` 读取，禁止 JSON 模块断言。动态 import 相对于发起它的模块解析，故视窗使用 `../nodes/`。禁止以站点根路径 `/nodes/` 引用资源。

## 3. 新增一个节点的标准 3 步流程

1. 在 `nodes/` 新建独立目录。用小写英文字母、数字和短横线命名，目录名就是永久的节点 ID。
2. 在该目录编写 `loi.json` 和 `model.js`。先确定稳定的部材 ID，再构建几何并按 ID 注册。部材名称可改，代码和数据关联只用 `partId`。
3. 在 `nodes/catalog.json` 的 `nodes` 数组注册 ID 和导航文案。刷新后检查导航、默认规格、拾取和图层。普通节点无需改入口或视窗。

## 4. JSON 字段与示例

### catalog.json

```json
{
  "nodes": [
    { "id": "s01-diaphragm", "label": "01 S造 柱梁接合部" },
    { "id": "e02-cladding", "label": "02 角波鋼板 外装納まり" }
  ]
}
```

`nodes` 是非空数组，首项为启动节点，顺序即导航顺序。每项的 `id` 与目录名完全一致且唯一，`label` 为非空纯文本。视窗按需加载节点，切换时以最后一次点击为准。

### loi.json

以下从 S01 抽取单个部材说明字段。完整的 S01 构建器需要实际文件中的全部八个部材。

```json
{
  "code": "NODE-S01",
  "lod": "LOD 400 / JASS 6 通しダイアフラム",
  "title": "S造 柱梁接合部（通しダイアフラム形式）",
  "subtitle": "断面 Box で柱内裏当て金を確認",
  "ngTitle": "NG 施工例：通しダイアフラム省略",
  "ngDesc": "柱鋼管の局部変形に注意。",
  "ngOmit": [],
  "cameraTarget": [0.55, 0.05, 0],
  "steelFinish": true,
  "defaultSpec": "250",
  "specs": [
    {
      "id": "250",
      "label": "□-250×9",
      "desc": "BCR295 中規模",
      "colSize": 1,
      "partSpecs": { "column": "□-250×250×9 (BCR295 / 角R=2.5t)" }
    }
  ],
  "parts": [
    {
      "partId": "column",
      "name": "角形鋼管柱（上柱・仕口・下柱）",
      "jp": "冷間成形角形鋼管",
      "spec": "□-250×250×9",
      "tolerance": "建入れ精度 1/1000 以内",
      "standard": "JASS 6 / JIS G 3466",
      "note": "角部 R=2.5t の中空断面を持つ主柱。",
      "teachColor": 3718648,
      "explodeVec": [0, 0, 0]
    }
  ]
}
```

| 字段 | 类型和约定 |
| --- | --- |
| code、lod、title、subtitle | 字符串，依次显示为节点编号、精度与依据、标题、操作提示 |
| ngTitle、ngDesc、ngOmit | 前两项为 NG 文案。最后一项为 NG 时隐藏的 partId 字符串数组，无隐藏部材用空数组 |
| cameraTarget、steelFinish | 前者是 Y 向上的三维相机目标，后者是是否显示钢材涂装切换的布尔值 |
| specs、defaultSpec | 非空规格数组及其中一个唯一的字符串 id。每项还要有 label、desc。可选 partSpecs 按 partId 覆盖 spec，切换规格不改原始 LOI |
| 规格扩展 | S01 用 colSize 控制柱的相对尺度。E02 用 panelColor、trimColor 指定面板及收边颜色 |
| parts | 非空数组，顺序决定图层和默认选中部材。partId 是节点内唯一的字符串 |
| name、jp、spec、tolerance、standard、note | 分别为名称、日文副标题、规格、公差或逃げ、参考依据、施工要点，均用纯文本 |
| teachColor、realColor | 教学色必填，写实色按模型选填。使用十进制 RGB 整数，范围为 0 至 16777215 |
| explodeVec | 三个有限数字，表示沿 X、Y、Z 在 100% 分解时相对原位的位移 |

## 5. 模型接口与渲染

`model.js` 命名导出同步函数 `buildModel({ model, spec, createSmartMaterial, registerPart, clipPlane })`。其中 model 包含应用规格覆盖后的 LOI，spec 是当前规格对象。每个部材以一个 THREE.Group 调用一次 `registerPart(partId, group)`，同类构件可放入同组。可返回独立的 NG 提示组，组内直接放置需闪烁的网格。无提示时返回 null。

材质由公共工厂创建，每个 Mesh 使用一个独立于其他图层的材质，同图层允许复用。工厂统一处理 PBR、教学配色、X線透過和裁剪平面。节点只创建几何与材质，视窗管理渲染循环、指针事件、图层状态以及重建时的资源释放。相机预设与剖切沿用原型，断面 Box 每次选择 X、Y、Z 之一，滑块最右侧关闭。

## 6. Blender 与 GLB 预留接口

- 未来可在节点目录加入 `model.glb`，仍由同级 `model.js` 负责适配。当前版本未引入 GLTFLoader。接入时使用与 Three.js 版本匹配的加载器，在预加载阶段等待异步资源就绪，再进入同步建模流程。
- Blender 按米建模，应用缩放，导出 glTF 2.0 二进制并确保 Y 向上。以构件装配原点为共同基准，在适配层明确米与教学场景单位之间的比例，保持爆炸向量和相机一致。
- 导出对象名称直接使用 `partId`。同一部材的多个对象可命名为 `bolts__01`、`bolts__02`，以双下划线前的部分匹配。逐个检查导出后的节点名称，禁止依赖顺序和材质名称匹配。
- 按 ID 聚合到独立组并保留世界变换。对未匹配对象、缺失部材、重复注册报错。拆分多材质网格，隔离跨部材材质，保留贴图、透明度及剖切能力。复用缓存时避免释放仍在使用的资源。

## 7. 合规与验收

模型和资料仅依据 JASS 等公开标准独立制作。用自己的语言撰写说明，不上传未经授权的标准原文、图版、厂商模型、企业图纸或实际项目资料。保留侧栏提示和「免責・概要」弹窗。公开仓库可读取源码与模型，画布禁用右键只能限制菜单操作。发布前核对标准版本、引用范围及素材权利。

按 README 启动后，另从上级目录启动静态服务器访问 `/lod400-lab/`，模拟 Pages 子路径。验收时检查以下项目。

- 两个入口均能载入全部模块、目录和 LOI，网络面板无 404，控制台无运行错误。
- PC 和手机宽度均可切换节点、操作相机和展开免責事項。点击与轻触部材能显示正确的 LOI。
- 逐个切换六套规格、三种渲染模式及钢材的两种仕上げ。检查溶接・ボルト接写、摩擦面、白色マーキング線与柱内裏当て金。
- 检查分解、三轴剖切、単独、透過、非表示、全表示、NG 比较和初期化。切换节点后旧模型和提示不残留。
