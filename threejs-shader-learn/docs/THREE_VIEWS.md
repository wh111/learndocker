# 点云标注三视图（以 SUSTechPOINTS 为参考）

面向自动驾驶 / 机器人 Web 标注工具。坐标约定：**Z 向上**（与 Three.js 默认 Y 上不同，实现时注意）。

开源参考：[SUSTechPOINTS](https://github.com/naurril/SUSTechPOINTS)  
核心代码：`public/js/view.js`（正交相机 + Scissor）、`public/js/side_view_op.js`（SVG 手柄）。

---

## 1. 要解决什么问题

主视图（透视）适合：选中目标、看整体空间关系、定大致朝向。

精细改 **长 / 宽 / 高 / 中心** 时，需要正交投影的「工程图」视角，避免透视变形。因此采用：

```text
一主 + 三辅
  主视图：PerspectiveCamera（整帧点云）
  三视图：OrthographicCamera（俯视 / 侧视 / 后视）
```

| 视图 | 代码名 | DOM 占位（示例） | 观察方向（框局部） | 主要编辑 |
|------|--------|------------------|--------------------|----------|
| 俯视 | top / z-view | `#z-view-manipulator` | 从上往下 | 水平平移、长宽、偏航 |
| 侧视 | side / y-view | `#y-view-manipulator` | 侧面 | 长度与高度等 |
| 后视 | back / x-view | `#x-view-manipulator` | 沿车长反向看 | 宽度与高度等 |

---

## 2. 整体架构

```text
选中 3D Box
    │
    ├─ BoxView.attachBox(box)
    │     · cameraContainer 位姿 = box 位姿（相机绑在框上）
    │     · updateCameraRange：按 box×1.5 再对齐视口宽高比
    │     · Scissor + Viewport 画到三视图区域
    │
    └─ ProjectiveViewOps.attach / update_view_handle
          · 按「框占视口约 2/3」在 SVG 上画边与手柄
          · 拖边 → 改 box.scale / position → 回调刷新相机与手柄
```

数据流闭环：

```text
主视图点选
  → 绑定三视图相机 + SVG
  → 拖边 / WASD / 旋转
  → 修改 box PSR（position / scale / rotation）
  → 主视图线框 + 三视图画面 + SVG 同步刷新
```

---

## 3. 关键设计：相机绑在框上

不是世界固定俯视，而是：

```text
cameraContainer.position = box.position
cameraContainer.rotation = box.rotation
OrthographicCamera 作为子节点，沿框的局部轴观察
```

效果：

- 框一转，三视图跟着转；
- 编辑始终在 **框局部坐标系** 里进行；
- 框始终出现在子视图画面中心（相机跟中心）。

对应：`view.js` 中各视图的 `updateCameraPose`，以及 `BoxView.attachBox` → `updateCameraPose` + `updateCameraRange`。

---

## 4. 可见范围怎么算（`updateCameraRange`）

以俯视为例（侧视 / 后视同理，只是取的 `box.scale` 轴不同）：

### 4.1 先按 3D 物体定「看多大」

```text
exp_camera_width  = box.对应轴尺寸 × 1.5 × zoom_ratio
exp_camera_height = box.另一轴尺寸 × 1.5 × zoom_ratio
```

`1.5` 是 **物体空间** 的边距系数：相机看到的范围约为框的 1.5 倍，框在「贴合轴」上约占视野的 \(1/1.5 = 2/3\)。

**注意：** `1.5` 本身不乘三视图 DOM 像素宽高；像素宽高只参与下一步比例校正。

### 4.2 再按三视图 DOM 校正宽高比

```text
若 相机宽/高 与 视口宽/高 不一致：
  撑开较短的一边，使
  camera宽/高 = view_width/view_height
```

目的：正交投影铺满子视图时 **不变形**。

因此更准确的说法是：

- **物体 ×1.5**：决定缩放基准（紧的那一边看到多大）；
- **DOM 宽高比**：决定最终相机 frustum 的宽高比；
- 物体宽高比：决定撑宽还是撑高。

最终写入：

```text
camera.left / right / top / bottom
camera.near / far（按另一轴厚度略放大）
camera.updateProjectionMatrix()
```

侧视 / 后视看起来「扁」、不像俯视那么方，是因为投影轴变成 **长×高** 或 **宽×高**，同一套 1.5 公式，观感会不同；再加 SVG 顶底边常拉满 0%～100%，更容易显得「铺满整宽」。

---

## 5. 世界可见区域如何对应到三视图像素

1. `left/right/top/bottom` 定义相机看到的 **世界矩形**（米）；
2. `setViewport` + `setScissor` 使用占位 DOM 的像素矩形；
3. 因已做 aspect 对齐，该世界矩形 **线性铺满** 三视图像素（中心对中心、边对边）。

公式直觉：

```text
px = (x - left) / (right - left) * viewportWidth
py = (top - y) / (top - bottom) * viewportHeight   // 注意屏幕 y 向下
```

同一块 WebGL canvas 上，主视图与三视图轮流 Scissor 绘制。

---

## 6. SVG 边框位置怎么来（不对 3D 角点做 project）

思路：**与相机共用「框约占视口 2/3」的契约**，在屏幕上直接算矩形，而不是每帧 `Vector3.project`。

入口：`ProjectiveViewOps.update_view_handle` → 各 `ProjectiveView.update_view_handle(viewport, obj_dimension, …)`。

俯视传入的屏幕宽高对应轴示例：

```text
俯视：obj_dimension = (box.scale.y, box.scale.x)
侧视： (box.scale.x, box.scale.z)
后视： (box.scale.y, box.scale.z)
```

计算：

```text
中心 = (viewport.width/2, viewport.height/2)

若框更「扁宽」（相对视口）：
  width  = viewport.width × 2/3 / zoom_ratio
  height = width / box_ratio
否则：
  height = viewport.height × 2/3 / zoom_ratio
  width  = height × box_ratio

left/right/top/bottom = 中心 ± 半宽/半高
```

然后设置 SVG `line` / 手柄 `rect` 的像素属性。拖边时：屏幕 delta ÷ 手柄宽高 → 相对尺寸变化 → 改 `scale`，中心沿同方向平移一半（只动被拖的一边）。

---

## 7. 交互层（摘要）

- **SVG 手柄**：边、角、中心移动、（俯视）方向线；比 TransformControls 更符合标注习惯。
- **拖边算法**：一边外移 → `scale` 增大 + `position` 同向挪 `delta/2`。
- 可选：Ctrl/Shift 配合自动贴合点云（auto-shrink 等，见 POINTS 操作说明）。

---

## 8. 和「不用 InstancedMesh」的关系

三视图编辑的是 **当前选中的少量框**（通常一帧几十个量级）。渲染瓶颈一般在点云，不在框。框用独立 `LineSegments` / `Object3D` 更利于绑相机、挂属性、逐框编辑；InstancedMesh 适合海量同模实例，不是三视图方案的核心。

---

## 9. 面试口述（约 60～90 秒）

> 点云标注用一主三辅：主透视选框，三正交视图做精细尺寸。正交相机挂在选中框的局部坐标系上，框转视图跟着转。相机 frustum 先按 box×1.5 定范围，再按三视图 DOM 宽高比撑开，避免变形；框在贴合轴约占画面 2/3。同一 canvas 用 Scissor 分视口画。SVG 手柄不投影角点，而是按同一 2/3 约定在视口中心画矩形；拖边把像素变化映射回局部 scale/position。这样 WebGL 点云框和 DOM 手柄始终对齐。

---

## 10. 实现检查清单（自己写 Demo 时）

- [ ] 选中后相机 pose 跟随 box  
- [ ] `updateCameraRange`：物体×系数 + 视口 aspect  
- [ ] Scissor/Viewport 与 DOM 占位一致  
- [ ] SVG 与 2/3 约定一致，zoom 同步  
- [ ] 拖边：scale + 中心补偿  
- [ ] 改框后主视图 / 三视图 / 手柄一起刷新  

---

## 11. 相关文件速查（SUSTechPOINTS）

| 文件 | 职责 |
|------|------|
| `public/js/view.js` | 三正交相机、`updateCameraPose` / `updateCameraRange`、Scissor 渲染 |
| `public/js/side_view_op.js` | SVG 手柄、`update_view_handle`、拖边映射 |
| `public/js/box_editor.js` | 选中框与上述模块的装配 |
| `public/js/box_op.js` | 平移/贴合等几何操作 |
| `public/js/annotation.js` | 框的创建与线框 Mesh |

教学对照实现可参考本仓库 Demo：`threejs-shader-learn/src/demos/21-pc-annotate.js`（精简多视图 + 俯视拖边）。
