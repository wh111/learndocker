# Three.js Shader 完整问答（问题 + 答案）

配合可运行 Demo：左侧切换课程，点「显示问答」查看本课 Q&A。

---

## 阶段 0 · Three.js 基础（Demo 01）

### Q1. Scene / Camera / Renderer 各干什么？
**A.** Scene 放物体；Camera 决定从哪看；Renderer 把场景画到 canvas。三者缺一不可。

### Q2. Mesh = ?
**A.** Mesh = Geometry（形状）+ Material（外观）。换材质不必换几何体。

### Q3. 为什么学 Shader 前要先会基础？
**A.** 自定义 Shader 最终仍挂在 `Mesh.material` 上。不会 Scene 循环，Shader 无从落地。

### Q4. OrbitControls 干什么？
**A.** 鼠标拖拽旋转/缩放相机，方便观察材质效果。

---

## 阶段 1 · GLSL 与管线（Demo 02–04）

### Q5. Vertex Shader 和 Fragment Shader 各负责什么？
**A.** Vertex：处理每个顶点（改位置、传数据）。Fragment：给每个像素上色。

### Q6. 什么是 UV？
**A.** 二维纹理坐标，通常在 `[0,1]`。左下 `(0,0)`，右上 `(1,1)`。贴图采样靠它。

### Q7. attribute / varying / uniform 区别？
**A.**
- **attribute**：每个顶点不同（`position`、`uv`、`normal`）
- **varying / in-out**：顶点 → 片元插值传递
- **uniform**：整帧共享常量（`uTime`、颜色、贴图）

### Q8. `gl_Position` 常见写法是什么？
**A.** `projectionMatrix * modelViewMatrix * vec4(position, 1.0)`，即把模型空间顶点变到裁剪空间（MVP）。

### Q9. 动画不动最常见原因？
**A.** 忘了在 JS 里更新 `uniforms.uTime.value = t`。Shader 自己不会产生时间。

### Q10. 为什么波浪要改顶点而不是片元？
**A.** 片元只能上色，不能真正移动网格顶点。几何形变必须在 Vertex（或改 BufferGeometry）完成。

### Q11. PlaneGeometry 为什么要多分段？
**A.** 顶点少则波浪呈折线。`widthSegments/heightSegments` 越大，波纹越光滑，但更耗性能。

### Q12. 调试 Shader 第一招是什么？
**A.** 把中间变量当颜色输出（如 `gl_FragColor = vec4(vUv, 0.0, 1.0)`），用眼睛看数据。

---

## 阶段 2 · Three.js ShaderMaterial（Demo 05）

### Q13. `ShaderMaterial` 和内置材质区别？
**A.** 内置材质（Standard 等）封装了光照模型；`ShaderMaterial` 由你完全写 vertex/fragment。

### Q14. `texture2D(uMap, vUv)` 做什么？
**A.** 按 UV 从贴图取颜色。Three.js + WebGL1 常用 `texture2D`。

### Q15. 贴图全黑/花屏常见原因？
**A.** 没传 `uv`、uniform 名不匹配、纹理未赋给 `uniforms.uMap`、或 colorSpace 设置不对。

### Q16. 为什么本项目用 CanvasTexture？
**A.** 不依赖外部图片，离线也能跑，专注学采样逻辑。

### Q17. `RawShaderMaterial` 是什么？何时用？
**A.** 更底层，不自动注入 Three 的 matrix/UV 等。新手先用 `ShaderMaterial`。

---

## 阶段 3 · 特效模式（Demo 06–08）

### Q18. Fresnel 直觉是什么？
**A.** 视线与法线夹角越大（越擦边），边缘贡献越强：`pow(1.0 - dot(N,V), power)`。

### Q19. 为什么法线/视线要 `normalize`？
**A.** 插值后长度不一定为 1，点乘前必须归一化，否则 fresnel 漂。

### Q20. `discard` 做什么？
**A.** 丢弃当前片元，不写颜色（常用于溶解、镂空）。

### Q21. `mix` / `step` / `smoothstep`？
**A.**
- `mix(a,b,t)`：线性插值
- `step(edge,x)`：硬阈值 0/1
- `smoothstep(e0,e1,x)`：平滑过渡，做软边

### Q22. 扫描线怎么做？
**A.** 用世界坐标/UV 某一轴：`fract(y * freq - time)` 得到条纹，再 `smoothstep` 出亮带。

### Q23. 半透明要注意什么？
**A.** `transparent: true`；常关 `depthWrite`；注意物体排序与 blending（如 Additive）。

### Q24. 噪声从哪来？
**A.** 哈希伪随机函数、噪声贴图、或 simplex/perlin。Demo 07 用哈希实现教学版。

---

## 阶段 4 · 实战（Demo 09～10）

### Q25. 选中高亮如何接到 URDF 机器人？
**A.** 找到选中 link 的 Mesh，切换/叠加带 fresnel 的 `ShaderMaterial`，或用 `onBeforeCompile` 改原材质。

### Q26. Raycaster 干什么？
**A.** 把鼠标 2D 映射到 3D 射线，检测点中哪个 Mesh，从而切换选中。

### Q27. 入门验收标准是什么？
**A.**
1. 独立写 `ShaderMaterial`
2. 用 uniform 驱动动画
3. 能采样贴图
4. 能实现波浪 / fresnel / 溶解之一
5. 能接到自己的 Three 场景

### Q27b. 后处理是干什么的？
**A.** 场景先画到离屏缓冲，再对整张图做全屏滤镜（Bloom、暗角、调色）。改最终画面，不改单个模型。

### Q27c. EffectComposer 怎么串？
**A.** `RenderPass` 画场景 → `UnrealBloomPass` 泛光 → 自定义 `ShaderPass` → `OutputPass` 收尾；每帧 `composer.render()` 替代 `renderer.render()`。

### Q27d. 不用 Raycaster 怎么选中物体？
**A.** GPU 拾取：每个物体用唯一 ID 色离屏渲染，`readRenderTargetPixels` 读鼠标下像素，反解出 ID，再设高亮。

---

## 通用排错

### Q28. 控制台报 Shader 编译错误怎么办？
**A.** 看报错行号；检查括号、分号、类型（`float` 不能写成 `1` 与 `vec3` 混算时要注意写法）、varying 名是否一致。

### Q29. 电脑卡顿？
**A.** 降细分、减全屏特效、降低 `devicePixelRatio`、避免 Fragment 里过重循环。后处理很吃 GPU，Bloom 半径/强度过大也会卡。

### Q30. Three.js 和 Shadertoy 有何不同？
**A.** Shadertoy 多为全屏片元、自建坐标。Three.js 有完整场景图、MVP、Mesh、多物体。把 Shadertoy 代码迁过来要改输入坐标与管线。

---

## Demo 与知识点对照表

| Demo | 必须掌握 |
|------|----------|
| 01 基础 | Scene / Mesh / 动画循环 |
| 02 UV | varying、UV、调试上色 |
| 03 Time | uniform、sin、mix |
| 04 Wave | 顶点形变、高度传片元 |
| 05 Texture | sampler2D、UV 缩放 |
| 06 Fresnel | 法线、视线、pow |
| 07 Dissolve | noise、discard、smoothstep |
| 08 Hologram | 扫描线、透明、叠加混合 |
| 09 Highlight | 多物体、Raycaster、业务高亮 |
| 10 Postprocess | EffectComposer、Bloom、全屏 Pass |
| 11 GPU Pick | ID 缓冲、readRenderTargetPixels |
