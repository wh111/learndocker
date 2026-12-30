# Web 3D / Three.js 岗 · 模拟面试题 + 参考答法

面向：Three.js 可视化 / 数字孪生 / 示教 / 产品 3D 配置器等岗位。  
结合本仓库 Demo（Fresnel、溶解、后处理、拾取、波纹、光照、Clipping 切面）准备口述。

图形学基础（光栅化管线、投影、深度、MSAA、光追概念等）见 [`GRAPHICS_FUNDAMENTALS.md`](./GRAPHICS_FUNDAMENTALS.md)。

使用方法：先自己答 1～2 分钟，再对答案；标 ★ 的优先背熟。

---

## A. 基础与管线

### ★ A1. Scene / Camera / Renderer 各干什么？
**答：**  
- Scene：放物体、灯光、环境的容器。  
- Camera：从哪看、视野多大（透视/正交）。  
- Renderer：把场景画到 canvas（WebGL）。  
三者缺一不可。

### ★ A2. Mesh 是什么？
**答：** Mesh = Geometry（形状/顶点数据）+ Material（外观）。  
换材质不必换几何；同一几何可多实例。

### ★ A3. attribute / varying / uniform 区别？
**答：**  
- **attribute**：每个顶点不同（`position`/`normal`/`uv`）。  
- **varying**：顶点算出后插值传给片元。  
- **uniform**：整次绘制共享（`uTime`、光方向、颜色）。  

### ★ A4. 顶点着色器和片元着色器谁跑得多？
**答：** 顶点按顶点次数跑（少）；片元按像素跑（多）。  
不是一一对应；中间靠光栅化插值 varying。

### ★ A5. 为什么片元里法线还要 normalize？
**答：** 顶点里 normalize 后，三角形内部线性插值会让长度变短、方向变成混合近似。  
`dot(N,L)` / Fresnel 需要单位向量，所以片元再 `normalize`。  
插值后的方向就是要用的近似法线；normalize 只修长度。

### A6. MVP 是什么？Three 里怎么写？
**答：** Model → View → Projection。  
常见：`gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0)`  
或拆开：`modelMatrix` 到世界，再 `viewMatrix`、`projectionMatrix`。

### A7. 本地空间 / 世界空间 / 视图空间？
**答：**  
- 本地：模型自身坐标（attribute 默认）。  
- 世界：乘 `modelMatrix` 后，和 `cameraPosition` 同一空间。  
- 视图/眼空间：再乘 `viewMatrix`，相机在原点。  
灯光、法线、视线 **必须同一空间** 再点乘。

---

## B. 光照与特效

### ★ B1. Lambert 漫反射怎么算？
**答：** `diff = max(dot(N, L), 0.0)`。  
N、L 单位化；正对光≈1，侧光变小，背光钳成 0。颜色 ≈ albedo × lightColor × diff。

### ★ B2. 高光（Specular）Blinn-Phong？
**答：**  
`H = normalize(L + V)`（半角）  
`spec = pow(max(dot(N, H), 0.0), shininess)`  
shininess 越大高光越尖。可再乘强度。背光可用 `diff>0` 再乘 spec。

### ★ B3. Fresnel 直觉和公式？
**答：** 越擦边（N 与 V 越接近垂直）反射/边缘光越强。  
`fresnel = pow(1.0 - max(dot(N,V), 0.0), power)`  
正对 dot≈1→fresnel≈0；边缘 dot≈0→fresnel≈1。power 控亮边宽窄。

### B4. Fresnel 和漫反射有何不同？
**答：** Diffuse 看 **光**（L）；Fresnel 看 **视线**（V）。  
选中高亮常用 Fresnel 做轮廓光，不依赖具体灯光摆位。

### B5. 溶解怎么做？
**答：** 噪声 `n` + 阈值：`n < threshold` 则 `discard`。  
边缘用 `smoothstep(threshold, threshold+edge, n)` 做亮边。  
噪声常用 value noise：格点 hash + 双线性插值。

### B6. 后处理是什么？Bloom 链路？
**答：** 场景先画到离屏缓冲，再对整张图做全屏滤镜。  
典型：RenderPass → UnrealBloomPass →（自定义暗角）→ OutputPass；  
每帧 `composer.render()` 替代直接 `renderer.render`。

### B7. 半透明要注意什么？
**答：** `transparent: true`；常关 `depthWrite` 减轻排序花屏；  
注意绘制顺序与 blending（如 Additive 更像发光）。全息 Demo 用过。

### ★ B8. Clipping 切面原理？切开为什么是洞？怎么补？
**答：** 用平面方程 `n·p + constant`，渲染时负侧片元不画。Mesh 是空壳，裁完切口无三角面 → 空心洞。  
补洞：Stencil 封盖——背面/正面写入模板标出切口区域，再画一张贴在切面上的平面，只画模板≠0处。  
Three：`localClippingEnabled` + `clippingPlanes`；封盖需 `WebGLRenderer({ stencil: true })`。  
参考：`webgl_clipping_stencil`。

### B9. Clipping 和溶解 discard 差别？
**答：** 溶解按噪声阈值丢像素（破碎消失）；Clipping 按空间平面裁（剖视/扫描）。  

---

## C. 交互与拾取

### ★ C1. Raycaster 怎么工作？
**答：** 鼠标 NDC（-1～1）→ `setFromCamera` 生成射线 → 与 Mesh 三角面求交 → 最近命中。  
适合面不太夸张的场景；实现简单。

### ★ C2. GPU ID 拾取原理？和射线差别？
**答：** 每个物体唯一 ID 色，离屏用纯色材质渲染，`readRenderTargetPixels` 读鼠标像素反解 ID。  
- 射线：CPU 几何求交。  
- GPU：看图识人，面极多/遮挡复杂时更稳，但多一次渲染 + 读像素同步成本。  
注意：拾取缓冲禁用色彩管理、背景要纯黑，否则空白会读成错误 ID。

### C3. 点击水面波纹中心怎么来？
**答：** Raycaster 与平面求交，用 `intersection.uv` 作波源；顶点里按距离与时间扩环。

---

## D. 模型、资源、工程

### ★ D1. 怎么加载 GLTF？
**答：** `GLTFLoader` 加载 `.glb/.gltf`，加入 scene；可 Draco 压缩。  
遍历 `scene` 给子 Mesh 挂交互、换材质或 `onBeforeCompile`。

### D2. 选中高亮接到真实机器人模型？
**答：** 找到 link 对应 Mesh，设 `uSelected` 或换带 Fresnel 的 ShaderMaterial；  
或 `onBeforeCompile` 往 StandardMaterial 里塞 fresnel，少改资源管线。

### ★ D3. 如何避免内存泄漏？
**答：** 切换场景时 `geometry.dispose()`、`material.dispose()`、`texture.dispose()`；  
RenderTarget/`composer` 也要 dispose；卸事件监听。

### D4. React 里怎么用 Three？
**答：** 原生：`useEffect` 里创建/销毁；或 React Three Fiber 声明式。  
注意 StrictMode 双调用、resize、dispose。

---

## E. 性能（必问）

### ★ E1. 场景卡顿怎么排查？
**答：**  
1. 三角面 / 顶点数是否过大  
2. draw call（Mesh/材质是否过多）  
3. 贴图分辨率、是否未压缩  
4. 是否每帧 new 对象、是否过重后处理  
5. `devicePixelRatio` 是否 unrestricted  
用 Spector.js / three 的 info.render 看调用次数。

### ★ E2. 常见优化手段？
**答：** 减面、合并几何、材质复用、`InstancedMesh`、LOD、视锥剔除、  
限制 DPR（如 max 2）、后处理降级、能用贴图噪声就少在片元里重算。

### E3. 为什么拾取不要每帧 readPixels？
**答：** `readRenderTargetPixels` 会 GPU↔CPU 同步，卡住流水线；适合点击，不适合每帧。

---

## F. 场景题 / 行为题

### F1. 给机械臂做「点击零件高亮」，你怎么设计？
**答：**  
1. 加载 GLTF，建立 name/id → Mesh 映射  
2. 拾取：Raycaster 或 ID buffer  
3. 高亮：Fresnel + `uSelected` + 可选脉冲  
4. 注意共享材质要 clone，避免全亮  
5. 切换时恢复旧选中  

### F2. 产品要「金属拉丝 + 清漆高光」，Shader 还是 StandardMaterial？
**答：** 优先 `MeshStandardMaterial`/`Physical`（金属度、粗糙度、清漆）；  
特殊风格再自定义或 `onBeforeCompile`。业务上 PBR 更可控、和美术贴图对接更好。

### F3. 透明玻璃箱子里还有零件，排序乱怎么办？
**答：** 控制绘制顺序；玻璃 `depthWrite:false`；必要时拆 pass 或用更好的 OIT/近似；  
避免大量交叉半透明。先调 renderOrder 和材质参数。

### F4. 你最近做一个 3D 技术点，讲讲难点？
**答（可用本课）：**  
例如 GPU 拾取：空白误选——根因是 scene.background 的 R 通道非 0 + Color 色彩管理导致 ID 漂；  
修复：拾取帧背景纯黑、ID 用 Vector3、关 toneMapping、NoColorSpace。  
体现：能定位、懂色彩空间、会验证。

---

## G. 手写 / 现场改代码（可能白板或编辑器）

准备能默写或改参：

1. ★ 最小 `ShaderMaterial` + `uTime` 呼吸色  
2. ★ Fresnel 一行 + mix 颜色  
3. ★ Diffuse + Blinn 高光片段  
4. 说明：给 power 调大亮边会怎样；shininess 调大高光会怎样  

---

## H. 反问面试官（显得专业）

- 主业务是孪生 / 配置器 / 示教，哪类场景最多？  
- 模型管线谁出（美术/CAD）？有无面数预算？  
- 是否要接 BIM/URDF/点云？  
- 性能基线（手机/核显是否要跑）？  
- 技术栈：原生 Three 还是 R3F？  

---

## 速记卡片（面试前 10 分钟）

```
管线：属性 → 顶点 → 插值 → 片元
三变量：attribute / varying / uniform
法线：插值后片元再 normalize
Diffuse：dot(N,L)    Spec：pow(dot(N,H), shininess)
Fresnel：pow(1-dot(N,V), power)
Clipping：平面 n·p+d，负侧不画；localClippingEnabled + clippingPlanes
拾取：射线求交 vs ID 离屏读像素
后处理：先画离屏再全屏滤镜
半透明：transparent + 常关 depthWrite
性能：面数、draw call、贴图、DPR、后处理
销毁：dispose + 卸监听
```

---

## 自评清单

- [ ] A3 A4 A5 能流畅说  
- [ ] B1 B2 B3 能写公式  
- [ ] C1 C2 能对比  
- [ ] E1 E2 能举 3 个优化  
- [ ] F1 能按步骤设计  
- [ ] 有一个可演示作品链接（建议补 GLTF+高亮）
