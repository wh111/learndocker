/**
 * Demo 02 — UV 可视化
 * Fragment 输出 vUv，看懂纹理坐标
 *
 * 调试怎么看画面：
 * - 左下偏黑 (U≈0,V≈0) → 右下偏红 (U↑) → 左上偏绿 (V↑) → 右上偏黄
 * - 白线 = UV 8×8 分区；滑条「显示网格」可关
 */
import { addSlider } from '../createScene.js' // 底部 HUD 滑条工具

// ---------- 课程元数据：给左侧导航 / 问答面板用 ----------
export const meta = {
  id: '02-uv', // Demo 唯一 ID，URL hash 用 #02-uv
  title: '02 · UV 可视化',
  stage: '阶段1',
  desc: '片元着色器用 vUv 上色：红= U，绿= V。这是调试 Shader 的第一招。',
  qa: [
    {
      q: 'Vertex Shader 和 Fragment Shader 各负责什么？',
      a: 'Vertex：处理每个顶点（位置、传数据）。Fragment：给每个像素上色。',
    },
    {
      q: '什么是 UV？',
      a: '二维纹理坐标，通常在 [0,1]。左下 (0,0)，右上 (1,1)。贴图采样靠它。',
    },
    {
      q: 'varying / out 是干什么的？',
      a: '把顶点阶段的数据插值后传给片元阶段。本例中 vUv 从顶点传到片元。',
    },
    {
      q: '原生课的 a_texCoord 在这里是什么？',
      a: 'Three 内置 attribute uv。texture2D 是采样函数，不是 uv 的替代名。详见 Demo 23 / docs/WEBGL_INTERMEDIATE_IN_THREE.md。',
    },
  ],
}

// ---------- Vertex Shader：每个顶点跑一次 ----------
// /* glsl */ 只是编辑器高亮标记，不影响运行
const vertexShader = /* glsl */ `
// varying：顶点 → 片元 的插值通道（三角形内部会被 GPU 自动插值）
varying vec2 vUv;

void main() {
  // uv：Three.js 给 PlaneGeometry 自带的 attribute（每个顶点一份）
  // 赋给 vUv，后面 Fragment 才能用
  vUv = uv;

  // 模型空间 position → 裁剪空间 gl_Position（MVP）
  // projectionMatrix / modelViewMatrix 由 ShaderMaterial 自动注入
  // vec4(position, 1.0)：三维点补齐次坐标 w=1
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  
}
`
const v1=`
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);


}


 `



// ---------- Fragment Shader：每个像素跑一次 ----------
const fragmentShader = /* glsl */ `
// 与 Vertex 同名的 varying：接收插值后的 UV
varying vec2 vUv;

// uniform：整帧共享，由 JS uniforms.uShowGrid.value 传入（滑条开关）
uniform float uShowGrid;

void main() {
  // 【核心调试技巧】把 UV 直接当颜色看：
  //   R = vUv.x (U)  → 越往右越红
  //   G = vUv.y (V)  → 越往上越绿
  //   B = 0.25       → 固定一点蓝，避免太暗
  vec3 color = vec3(vUv, 0.25);

  // --- 可选：画 8×8 UV 网格线，方便看分区 ---
  // vUv.x * 8.0：把 [0,1] 放大成约 8 格
  // fract：取小数 → 每格内循环 0~1
  // step(0.98, x)：x>=0.98 为 1，否则 0 → 只在格线边缘亮
  float gx = step(0.98, fract(vUv.x * 8.0)); // 竖直格线
  float gy = step(0.98, fract(vUv.y * 8.0)); // 水平格线

  // mix(a,b,t)：t=0 用 a，t=1 用 b
  // (gx+gy)*uShowGrid：有格线且滑条=1 时混成白色
  color = mix(color, vec3(1.0), (gx + gy) * uShowGrid);

  // 写出最终像素；alpha=1 不透明
  // 调试：若只想看纯 UV，可临时注释掉上面 mix 那行
  gl_FragColor = vec4(color, 1.0);

  

}
`

/**
 * main.js 切换到本 Demo 时调用
 * @param host 场景脚手架：{ THREE, scene, camera, addGrid, start, dispose, ... }
 * @param ui   底部控件容器 DOM
 */
export function create(host, ui) {
  // 从脚手架取出需要的对象
  const { THREE, scene, addGrid, start } = host

  // 地面参考网格（和 UV 白线不是一回事）
  addGrid()

  // JS ↔ GLSL 传参：字段名必须和 Shader 里 uniform 名一致
  // Three.js 规定写成 { value: 实际值 }
  const uniforms = {
    uShowGrid: { value: 1.0 }, // 1=显示 UV 格线，0=关掉
  }

  // 自定义材质：挂上两段 GLSL + uniforms
  const mat = new THREE.ShaderMaterial({
    vertexShader, // 上面的顶点着色器字符串
    fragmentShader, // 上面的片元着色器字符串
    uniforms, // 传给 GPU 的参数表
  })

  // PlaneGeometry(宽, 高, 宽分段, 高分段)
  // 分段=1：最少顶点；本课不需要顶点形变，1 就够
  // 每个顶点自带 uv attribute，Vertex 里才能写 vUv = uv
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4, 1, 1), mat)
  scene.add(mesh) // 不 add 进 scene 就不会渲染

  // 相机摆到平面正前方，方便正对看 UV 颜色分布
  host.camera.position.set(0, 0, 4)

  // 滑条：拖动时改 uniform，下一帧 Fragment 立刻用新值
  addSlider(ui, {
    label: '显示网格',
    min: 0,
    max: 1,
    step: 1, // 只允许 0/1，当开关用
    value: 1,
    onChange: (v) => {
      // 改的是 GPU 正在读的那份数据（同一引用）
      uniforms.uShowGrid.value = v
    },
  })

  // 启动渲染循环；本课无逐帧动画，回调可空
  // 但 start 内部仍会每帧 controls.update() + renderer.render()
  start(() => {})

  // ---------- 本地调试小抄（可改代码验证）----------
  // 1) Fragment 只输出红：  gl_FragColor = vec4(vUv.x, 0.0, 0.0, 1.0);
  // 2) Fragment 只输出绿：  gl_FragColor = vec4(0.0, vUv.y, 0.0, 1.0);
  // 3) 关掉格线逻辑：      注释掉 mix 那一行
  // 4) 格线更密：          把 8.0 改成 16.0
  // 5) 格线更粗：          把 step 的 0.98 改成 0.9
}
