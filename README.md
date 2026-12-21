# LOD 400 LAB

通过 Web3D、PBR 和 LOI 学习 S造 柱梁接合部与角波鋼板 外装出隅納まり。无需安装 npm 依赖或构建。

在工程根目录运行

```sh
python3 -m http.server 8000
```

打开 <http://localhost:8000/>。请使用支持 WebGL 的现代浏览器并联网加载原有 CDN。直接双击 HTML 会影响 ES Modules 和 JSON 加载。

部署时将工程内容放在仓库根目录，合并到 `main` 后，在 **Settings → Pages → Deploy from a branch** 选择 `main` 和 `/ (root)`。新增节点、数据格式和验收步骤见 [PROJECT_SPEC.md](./PROJECT_SPEC.md)。

仅用于教学。实际施工请以项目设计图书、施工要领书和监理指示为准。
