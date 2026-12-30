# 原生 WebGL 中级课 → Three.js 知识点对照

来源仓库：`../webgl-shader-intermediate`（网易云配套「WebGL Shader 中级」）  
本仓库定位：**用 Three.js 学同一套 Shader 概念**，不把手写 `initBuffer` 当主线。

---

## 1. 学习重心（已定调）

| 少投入 | 多投入（本仓库） |
|--------|------------------|
| `createBuffer` / `vertexAttribPointer` | attribute / varying / uniform 语义 |
| 手写全屏顶点表 | Shader 里算什么（波纹、采样、光照…） |
| 原生 HTML 样板 | `ShaderMaterial` + Geometry |

原生课里看到 `initBuffer`：知道「= Three 的 Geometry 上传」→ 转去看 `.vert` / `.frag`。

---

## 2. 知识点映射表

| 原生课目录 | 必掌握点 | 本仓库 Demo | 验收一句话 |
|------------|----------|-------------|------------|
| **常用外部输入变量** | `attribute` / `varying` / `uniform`；时间、鼠标、分辨率、贴图 | **02、03、05、23** | 能举三类变量各一例 |
| （同上）UV vs 采样 | `a_texCoord` ≠ `texture2D` | **02、05、23** | UV 是坐标；texture2D 是查贴图 |
| **矩阵变换** | 变换在顶点；平移旋转缩放 | **04**（改 position）；框标注 **21**（PSR） | Three 已注入 MVP；业务改局部坐标或 uniform |
| **纹理映射** | UV + `sampler2D` + `texture2D` | **05、15、16、20** | 噪声图/后处理都是采样 |
| Shader 实战 / 实战3 | 噪声、简单光（建议看） | **07、13、15** | 程序噪声 vs 噪声图；Blinn-Phong |
| `lib/` 工具 | 可跳过 | — | Three 已封装 |

---

## 3. 三类变量（必背，对照原生课）

```text
attribute（Three 常直接写 uv / position）
  → 每个顶点不同，来自 BufferGeometry

varying（如 vUv）
  → 顶点写出，光栅插值，片元读入

uniform（如 uTime、uMouse、uMap）
  → 整次 draw 相同，JS 每帧或初始化写入
```

| 原生课名字 | Three ShaderMaterial |
|------------|----------------------|
| `a_Position` | `position`（内置） |
| `a_texCoord` | `uv`（内置） |
| `v_texCoord` | 自己写的 `vUv` |
| `u_time` / `u_mouse` | `uniforms.uTime` / `uMouse` |
| `texture2D(qpicture, …)` | `texture2D(uMap, vUv)` |

---

## 4. 建议路径（插入现有顺序）

```text
01 基础
02 UV（varying）          ← 原生「外部输入」的一半
03 uTime（uniform）
23 外部输入综合           ← 新建：鼠标+时间+贴图波纹（对标原生第一课）
04 波浪（顶点改位置）
05 贴图采样               ← 对标纹理映射
… 06～22 照旧
```

矩阵课：不必再写原生三个 html；在 **04 / 21** 理解「动顶点 / 动物体矩阵」即可。

---

## 5. 验收清单（从原生课并入）

- [ ] 解释 attribute / varying / uniform，并指出 Demo 23 里各是哪几个
- [ ] 说明 `uv` 与 `texture2D` 不是互相替代
- [ ] 说明为何学 Three 不必手写 initBuffer
- [ ] 用 uniform 驱动时间或鼠标改画面（Demo 03 或 23）
- [ ] 片元里采样一张贴图（Demo 05）

---

## 6. 相关文档

- 原生课本地标注：`../webgl-shader-intermediate/你要掌握什么.md`
- 三视图（标注业务）：[`THREE_VIEWS.md`](./THREE_VIEWS.md)
- 图形学基础：[`GRAPHICS_FUNDAMENTALS.md`](./GRAPHICS_FUNDAMENTALS.md)
