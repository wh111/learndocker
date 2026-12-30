# Radiance Cascades 学习笔记（跟着本仓库读）

在线演示：https://simondevyoutube.github.io/Shaders_RadianceCascades/  
源码：本目录 | 视频：https://www.youtube.com/watch?v=3so7xdZHKxw  
技术出处：Path of Exile 2 团队的 Radiance Cascades 论文（2D 教学实现）

本地：`npm i && npm run dev`

---

## 0. 先建立心智模型（5 分钟）

这不是普通「画板贴色」。每帧在做：

```text
你画的笔迹  →  SDF 场景（颜色 + 距离）
            →  多级「辐射级联」沿各方向采光
            →  合并成辐射场
            →  场景颜色 × 辐射 = 带 GI 的画面
```

和你课程的关系：

| 你已会的 | 这里对应 |
|----------|----------|
| Demo 10/16/20 多 RT | 一堆 `WebGLRenderTarget` + 多 Pass |
| 全屏 Quad + ShaderMaterial | 每一 Pass 都是一块屏四边形 |
| SDF / 距离场直觉 | `rgba = (emissive.rgb, signedDistance)` |

**面试一句话：**  
「2D Radiance Cascades：空间上多级 probe，近处高角度分辨率、远处低角度/更远距离；沿 SDF 射线采 radiance，级联 merge 后得到近似全局光照。」

---

## 1. 建议阅读顺序（按天）

### Day 1 — 只搞清「每帧画了几遍」

打开 `demo.js` → `render_()`（约 444–501 行），对照下表：

| 顺序 | 代码 | 输入 | 输出 | Shader |
|------|------|------|------|--------|
| 0（拖动时） | `updateBrushSDF_` | 上一帧 SDF + 笔 | ping-pong SDF | `copy-sdf-fragment` |
| 1 | Scene | 笔预览 + SDF | `sdfFinalTarget_` | `scene-fragment` |
| 2 | Cascade×N | SDF | `cascadeRealTargets_[i]` | `compute-cascade-fragment` |
| 3 | Merge 从高→低 | 本级 cascade + 下一级 merged | `cascadeMergeTargets_[i]` | `merge-cascades-fragment` |
| 4 | Radiance Field | merged cascade0 | `radianceFieldTarget_` | `radiance-field-fragment` |
| 5 | Compose | radiance + SDF | 屏幕 | `final-compose-fragment` |

作业：在纸上画这 5 个框和箭头，不写公式。

### Day 2 — SDF 画板

1. `copy-sdf-fragment-shader.glsl`  
   - `texel.xyz` = 颜色/自发光  
   - `texel.w` = 到表面的距离（越小越「实心」）  
   - 笔刷：`min(dist)` + `mix` 颜色  

2. `scene-fragment-shader.glsl`  
   - 读上一帧 SDF，叠临时笔刷和中心灯  

作业：想清楚为什么用 **两个** `sdfTargets_` ping-pong（读旧写新，不能同纹理读写）。

### Day 3 — 一级 Cascade 在算什么

读：

1. `cascades.glsl` → `Cascade_GetInfo`、`ProbeAABB_Create`、角度索引  
2. `compute-cascade-fragment-shader.glsl`  
3. `SampleRadiance_SDF`（`cascades.glsl` 约 176 行）

直觉：

```text
纹理上每个像素 ∈ 某个 probe 块
块内 (i,j) → 一个方向角
从 probe 中心沿该方向，在 [range.x, range.y] 内对 SDF 步进
碰到表面 → 返回表面颜色，alpha=0（被挡住）
没碰到   → 黑，alpha=1（可继续接收更远光）
```

作业：解释 `radiance.a` 在 merge 里为什么当「透射/未击中」权重（见 merge：`radiance.rgb += sample.rgb * radiance.a`）。

### Day 4 — Merge + 最终合成

1. `merge-cascades-fragment-shader.glsl`：从 **最高 level 往 0** 合并（远处先算，近处接上）  
2. `radiance-field-fragment-shader.glsl`：把 cascade0 各方向平均成每点辐照  
3. `final-compose-fragment-shader.glsl`：`colour *= radiance.xyz` + tonemap  

作业：用自己的话区分 **cascade 纹理**（按 probe×方向存）和 **radiance field**（屏幕空间光场）。

### Day 5 — 对照与取舍

- 和 Shadow Map / 屏幕空间 AO 比：这里是多方向短射线 + 级联，不是深度比较。  
- 和路径追踪比：便宜、近似、有伪影（Simon 视频里会讲）。  
- 对你求职：掌握「多 Pass RT 编排」比背级联公式更重要；级联当加分项。

---

## 2. 关键数据结构（记这三个）

### SDF 纹素

```text
vec4(rgb 自发光/材质色, w 距离)
w 小 → 在物体里/表面；射线碰到就采样 rgb
```

### CascadeInfo（`cascades.glsl`）

```text
level↑ → dimensions↑（角度格子更细）
       → range 更远（几何级数）
```

近处：角度密、距离短；远处：角度相对粗、伸得更远。

### Merge 公式（概念）

```text
本级命中的光
+ 本级「没挡住」(alpha) × 下一级更远的光
```

---

## 3. 文件地图

```text
demo.js                          编排 + 刷子 + RT
shaders/
  header.glsl / common.glsl      常量、工具、SDF 图元
  cascades.glsl                  ★ Cascade 数学 + SampleRadiance_SDF
  copy-sdf-fragment-shader.glsl  笔写入 SDF
  scene-fragment-shader.glsl     预览/最终 SDF
  compute-cascade-*.glsl         ★ 算每一级
  merge-cascades-*.glsl          ★ 合并
  radiance-field-*.glsl          方向场
  final-compose-fragment-shader  上屏
```

---

## 4. 调试建议

1. 先只跑到 Scene Pass，把 `sdfFinalTarget_` blit 到屏幕，确认笔和距离场对。  
2. 再只显示某一级 `cascadeRealTargets_[i]`（会很难读，但能感到「块状 probe」）。  
3. 最后看 compose。  
4. 改 `cascade0_Dims` / `cascade0_Range`（`demo.js` 顶部）观察质量/性能。

---

## 5. 和点云/标注岗的边界

| 有用 | 不必深挖 |
|------|----------|
| RenderTarget 管线、ping-pong、全屏 Pass | 论文全部证明细节 |
| SDF 表示场景 | 上线 PoE2 工程版 |
| 「近似 GI」产品语感 | 手推所有角度插值边界情况 |

学完能讲清：`render_()` 五步 + SDF 存什么 + cascade 为何分级 + merge 为何从后往前。
