/**
 * Demo 07 — 噪声溶解
 *
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 * 核心思路（物体怎么“消失”？）
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 *
 * 每个像素先算一个 0~1 的“随机值” n（噪声），再和阈值 uThreshold 比：
 *
 *   n < uThreshold  → discard（丢弃这个像素，像挖洞）
 *   n ≥ uThreshold  → 保留，正常上色
 *
 * 把 uThreshold 从 0 慢慢调到 1，保留的像素越来越少 → 物体像被“溶解”掉。
 *
 * 溶解边缘再叠一层发光：
 *   在 [uThreshold, uThreshold + uEdge] 区间用 smoothstep 做软过渡，
 *   靠近阈值的一侧染成 uEdgeColor（亮边），其余用 uColor（本体色）。
 *
 * 三步公式：
 *   1) n = noise(uv)           每个点一个噪声值
 *   2) if (n < threshold) discard   低于阈值的像素镂空
 *   3) edge = smoothstep(...)  mix 出溶解发光边
 *
 * 常见用途：角色死亡消失、传送、技能消散、选中取消时的过渡。
 */

import { addSlider } from '../createScene.js'

export const meta = {
  id: '07-dissolve',
  title: '07 · 噪声溶解',
  stage: '阶段3',
  desc: '用简易噪声 + threshold，discard 像素实现溶解消失。',
  qa: [
    {
      q: 'discard 做什么？',
      a: '丢弃当前片元，不写颜色也不写深度（通常）。用来做镂空、溶解。',
    },
    {
      q: 'smoothstep 有什么用？',
      a: '在边缘做平滑过渡，避免硬切锯齿。溶解边常用它做发光描边。',
    },
    {
      q: '噪声从哪来？',
      a: '本例用哈希函数伪随机。生产可用噪声贴图或 simplex/perlin 库。',
    },
  ],
}

/**
 * 顶点着色器
 *
 * 【main 干什么的】每个顶点跑一遍：把 UV 交给片元，并算出屏幕位置。
 * UV 用来采噪声——同一 UV 永远同一噪声值，溶解形状稳定、不乱跳。
 */
const vertexShader = /* glsl */ `
varying vec2 vUv;

void main() {
  vUv = uv;
  // modelViewMatrix 干什么：局部→视图（= viewMatrix * modelMatrix）
  // projectionMatrix 干什么：视图→裁剪，最终写出 gl_Position
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`




/**
 * 片元着色器 —— 噪声 + 阈值 + 发光边
 */
const fragmentShader = /* glsl */ `
uniform float uThreshold;  // 溶解阈值：越大越多像素被 discard
uniform float uEdge;     // 发光边宽度（阈值右侧多少范围内渐变）
uniform vec3 uColor;       // 保留区域的本体色
uniform vec3 uEdgeColor;   // 溶解边缘发光色
varying vec2 vUv;

/**
 * 【hash 干什么的】
 *   输入一个 2D 坐标 p，输出一个 0~1 的“伪随机数”。
 *   用途：给每个格子角点一个固定的随机高度，供 noise 插值。
 *
 * 里面用到的内置函数：
 *   · dot(a,b)  干什么：两向量点乘，把 x/y 压成一个数
 *   · sin(x)    干什么：正弦，用来把数打散成看起来乱的波形
 *   · fract(x)  干什么：取小数部分，把结果钳回 0~1
 *
 * 同一个 p 永远得到同一个值；相邻 p 看起来随机。
 */
float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

/**
 * 【noise 干什么的】
 *   输入连续坐标 p，输出平滑的 0~1 噪声值。
 *   用途：给每个像素一个“溶解概率”，决定哪里先洞、哪里后洞。
 *
 * 怎么做：平面切成格子 → 四角用 hash 随机 → 格内平滑插值。
 * 调用时 vUv * 10.0：UV 放大 10 倍 → 溶解颗粒更碎（越大越碎）。
 *
 * 里面用到的内置函数：
 *   · floor(x)  干什么：向下取整，得到格子整数坐标
 *   · fract(x)  干什么：取小数，得到格内 0~1 偏移
 *   · mix(a,b,t) 干什么：按权重 t 在 a、b 之间插值（t=0 得 a，t=1 得 b）
 */
float noise(vec2 p) {
  vec2 i = floor(p);   // floor 干什么：取整 → 当前格子角点
  vec2 f = fract(p);   // fract 干什么：取小数 → 格内位置

  // 当前格子四个角各调一次 hash（hash 干什么：见上方）
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));

  // 手写 smoothstep 曲线：让插值两端更平、中间更顺，减少格子感
  vec2 u = f * f * (3.0 - 2.0 * f);

  // mix 干什么：把四角随机值按位置混合成平滑噪声
  return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
}

/**
 * 【main 干什么的】片元入口：每个像素跑一遍，决定“洞 / 亮边 / 本体色”
 */
void main() {
  // noise 干什么：算出本像素的溶解噪声值 n（0~1）
  float n = noise(vUv * 10.0);

  // ---------- 溶解核心 ----------
  // discard 干什么：丢弃当前像素，不写颜色/深度 → 真镂空（比 alpha=0 更硬）
  if (n < uThreshold) discard;

  // ---------- 溶解发光边 ----------
  // smoothstep(edge0, edge1, x) 干什么：
  //   把 x 映射成平滑 0~1；x≤edge0→0，x≥edge1→1，中间缓变
  // 这里：刚过阈值 → 0 → 偏亮边色；离阈值远 → 1 → 偏本体色
  
  float edge = smoothstep(uThreshold, uThreshold + uEdge, n);

  // mix(a,b,t) 干什么：按 edge 在亮边色 和 本体色 之间插值
  vec3 color = mix(uEdgeColor, uColor, edge);

  gl_FragColor = vec4(color, 1.0);



  float n=noise(vUv*10.0);
  if(n<uThreshold) discard;
  float edge= smoothstep(uThreshold,uThreshold+uEdge,n)
  vec3 color=mix(uEdgeColor,color,edge)
  gl_fragColor=vec4(color,1.0)
}
`

export function create(host, ui) {
  const { THREE, scene, addGrid, start } = host
  addGrid()

  const uniforms = {
    uThreshold: { value: 0.15 }, // 初始只溶解一小部分
    uEdge: { value: 0.08 },
    uColor: { value: new THREE.Color('#80ed99') },
    uEdgeColor: { value: new THREE.Color('#ffd166') },
  }

  // 球体 + 高细分：溶解时轮廓更自然
  // DoubleSide：discard 后从背面看也不会被剔除
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.15, 64, 64),
    new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms,
      side: THREE.DoubleSide,
    }),
  )
  scene.add(mesh)

  // 阈值：0=全显示，1=几乎全溶解。手动拖看“消失进度”
  addSlider(ui, {
    label: '溶解阈值',
    min: 0,
    max: 1,
    step: 0.01,
    value: 0.15,
    onChange: (v) => {
      uniforms.uThreshold.value = v
    },
  })
  // 边缘宽度：uEdge 越大，亮黄边越宽
  addSlider(ui, {
    label: '边缘宽度',
    min: 0.01,
    max: 0.25,
    step: 0.01,
    value: 0.08,
    onChange: (v) => {
      uniforms.uEdge.value = v
    },
  })

  // 自动模式：阈值随 sin 来回变化，演示循环溶解/恢复
  let auto = 0
  addSlider(ui, {
    label: '自动溶解',
    min: 0,
    max: 1,
    step: 1,
    value: 0,
    onChange: (v) => {
      auto = v
    },
  })

  start((t) => {
    mesh.rotation.y = t * 0.35
    if (auto > 0.5) {
      // 0.5 ± 0.45 → 阈值在约 0.05~0.95 之间摆动
      uniforms.uThreshold.value = 0.5 + 0.45 * Math.sin(t * 0.7)
    }
  })
}
