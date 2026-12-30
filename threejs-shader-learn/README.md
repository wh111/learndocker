# Three.js Shader 学习实验室

一套**可运行 Demo + 问题/答案**的完整课程项目，覆盖：

- 阶段 0：Three.js 基础
- 阶段 1：GLSL 管线、UV、uTime、顶点波浪
- 阶段 2：ShaderMaterial、贴图采样
- 阶段 3：Fresnel、溶解、全息扫描线
- 阶段 4：选中高亮、后处理、拾取、波纹、光照、Clipping、Framebuffer
- 阶段 5：GLTF、阴影/环境、实例化、镜子 RenderTarget

## 快速开始

```bash
cd /home/wujie/work/docker-learn/threejs-shader-learn
npm install
npm run dev
```

浏览器打开：http://localhost:5174

## 怎么用

1. 左侧切换 **01～23** Demo
2. 拖拽旋转场景，拖动底部滑条调参
3. 点 **显示问答** 看本课 Q&A
4. 完整题库见 [`docs/QA.md`](./docs/QA.md)
5. 图形学基础（管线/投影/深度等）见 [`docs/GRAPHICS_FUNDAMENTALS.md`](./docs/GRAPHICS_FUNDAMENTALS.md)
6. 原生 WebGL 中级课知识点对照（attribute/矩阵/纹理）见 [`docs/WEBGL_INTERMEDIATE_IN_THREE.md`](./docs/WEBGL_INTERMEDIATE_IN_THREE.md)

## Demo 列表

| # | 标题 | 你会练到 |
|---|------|----------|
| 01 | Three.js 基础 | Scene / Camera / MeshStandardMaterial |
| 02 | UV 可视化 | Vertex→Fragment、vUv 调试 |
| 03 | 时间动画 | uniform `uTime`、呼吸色 |
| 04 | 顶点波浪 | 改 `position`、高度上色 |
| 05 | 贴图采样 | `texture2D`、UV 重复 |
| 06 | Fresnel 边缘光 | N·V、边缘高亮 |
| 07 | 噪声溶解 | noise + discard |
| 08 | 全息扫描线 | 扫描线 + 透明混合 |
| 09 | 选中高亮 | 多 Mesh + Raycaster + 脉冲 fresnel |
| 10 | 后处理 Bloom | EffectComposer、Bloom、自定义全屏 Pass |
| 11 | GPU 拾取 | ID 缓冲读像素选中（不用 Raycaster） |
| 12 | 水面波纹 | 点击落点一圈圈扩散（顶点位移） |
| 13 | 光照反射 | Ambient + Diffuse + Specular（Blinn-Phong） |
| 14 | Clipping 切面 | 平面裁剪 + Stencil 封盖 |
| 15 | 贴图噪声溶解 | texture 采样噪声，对照 07 程序噪声 |
| 16 | Framebuffer 截屏贴图 | 从屏幕抠一块当纹理 |
| 17 | GLTF 加载拾取 | GLTFLoader + 点击零件高亮 |
| 18 | 阴影与环境光 | ShadowMap + PMREM / IBL |
| 19 | 实例化 Instancing | InstancedMesh vs 普通 Mesh |
| 20 | 镜子 RenderTarget | 离屏反射相机，对比 16 |
| 21 | 点云框标注 | 仿 SUSTechPOINTS：多视图 + 俯视拖边改框 |
| 22 | Shader 点云着色 | 百万点一次 draw；按高度/深度/反射率 GPU 着色 |
| 23 | 外部输入变量 | 对照原生课：uv/varying/uniform（时间·鼠标·贴图波纹） |

## 目录结构

```
threejs-shader-learn/
├── index.html
├── package.json
├── public/models/          # GLB 模型（Demo 17）
├── docs/
│   ├── QA.md
│   ├── GRAPHICS_FUNDAMENTALS.md
│   ├── THREE_VIEWS.md
│   └── WEBGL_INTERMEDIATE_IN_THREE.md   # 原生中级课 → Three 对照
└── src/
    ├── main.js
    ├── createScene.js
    └── demos/01~23-*.js
```

## 建议学习顺序

按左侧顺序学；**02 → 03 → 23 → 05** 专门吃透原生课「外部输入 / 纹理」对应点。每课：

1. 先看效果、拖滑条
2. 打开对应 `src/demos/xx-*.js` 读代码 / Shader
3. 对照问答口述一遍
4. 改一个数值或颜色，确认你真懂

原生 WebGL 仓库只当对照，**不必手写 initBuffer**（见对照文档）。

## 验收（学完应能）

- [ ] 独立写出带 `uTime` 的 ShaderMaterial
- [ ] 解释 attribute / varying / uniform（含 Demo 23）
- [ ] 说清 `uv` 与 `texture2D` 不是互相替代
- [ ] 实现波浪或 fresnel 或溶解之一
- [ ] 加载 GLTF 并做点击高亮
- [ ] 说出 ShadowMap / InstancedMesh / RenderTarget 各解决什么

## 技术栈

- Vite
- three.js（含 OrbitControls、GLTFLoader、后处理等）
- 原生 ES Module（无 React，专注图形）
