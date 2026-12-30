/**
 * Demo 24 — 火焰教学版（一步一步看）
 *
 * 先忘掉 FBM、多层、domain warp。
 * 火焰在这里 = 「一张竖着的透明纸」+「每个像素算颜色」。
 *
 * 右侧滑条「教学步骤」：
 *   1 只有火苗外形（剪影）
 *   2 加上由下到上的颜色
 *   3 加上会动的简单噪声（火在晃）
 *   4 合成最终半透明发光火
 */

import { addSlider } from '../createScene.js'

export const meta = {
  id: '24-flame',
  title: '24 · 火焰教学版',
  stage: '阶段3',
  desc: '一张平面，四步看懂程序化火焰：外形 → 上色 → 噪声动画 → 发光合成。',
  qa: [
    {
      q: '火焰模型是什么？',
      a: '就是一张竖着的 Plane。没有建火焰网格，颜色全在片元着色器里算。',
    },
    {
      q: '为什么要噪声？',
      a: '没有噪声就是死的三角形色块。噪声让每个像素明暗不同，再随时间移动，才像在烧。',
    },
    {
      q: '和真火差在哪？',
      a: '这是平面画。侧看/俯视会扁。真立体要用粒子或体积（见 Demo 25）。',
    },
  ],
}

const vertexShader = /* glsl */ `
// 只做两件事：把 UV 传给片元；算出顶点屏幕位置
varying vec2 vUv;

void main() {
  vUv = uv; // 平面左下(0,0) → 右上(1,1)
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

/**
 * 片元：步骤由 uStep 控制（1~4）
 *
 * 用到的函数（只这几个）：
 *   mix(a,b,t)        在 a、b 之间按 t 混合
 *   smoothstep(a,b,x) x 从 a 到 b，结果从 0 平滑变到 1
 *   fract / sin / floor / abs / pow  见下方注释
 */
const fragmentShader = /* glsl */ `
uniform float uTime;
uniform float uStep; // 1,2,3,4

varying vec2 vUv;

// 假随机：同一个 p 永远同一个 0~1 的数
float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

// 平滑噪声：格子四角随机，中间插值 → 像云的起伏
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  vec2 u = f * f * (3.0 - 2.0 * f); // 平滑一点的插值权重
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

void main() {
  // ---------- 坐标 ----------
  // x: 左-1 ← 中0 → 右+1
  // y: 下0 → 上1
  float x = (vUv.x - 0.5) * 2.0;
  float y = vUv.y;

  // ---------- 步骤1：火苗外形（剪影）----------
  // 越往上越窄：底部宽 0.9，顶部宽 0.05
  float halfW = mix(0.9, 0.05, y);
  // 离中线太远 → 0；中间 → 1（软边）
  float shape = 1.0 - smoothstep(halfW * 0.6, halfW, abs(x));
  // 顶部再淡出一点
  shape *= 1.0 - smoothstep(0.85, 1.0, y);

  // 步骤1：灰白色剪影，方便看形状
  if (uStep < 1.5) {
    gl_FragColor = vec4(vec3(shape), 1.0);
    return;
  }

  // ---------- 步骤2：按高度上色 ----------
  // 下白热、中橙、上暗红
  vec3 col = mix(vec3(1.0, 0.95, 0.6), vec3(1.0, 0.4, 0.0), y);
  col = mix(col, vec3(0.4, 0.05, 0.0), smoothstep(0.5, 1.0, y));
  col *= shape; // 外形外是黑

  if (uStep < 2.5) {
    gl_FragColor = vec4(col, 1.0);
    return;
  }

  // ---------- 步骤3：噪声动起来 ----------
  // 关键坐标减时间 → 图案往上跑
  float n = noise(vec2(x * 2.5, y * 3.0 - uTime * 1.2));
  // 外形 × 噪声 = 破损的火舌明暗
  float flame = shape * n;

  if (uStep < 3.5) {
    // 用火焰强度当灰度，看清噪声在干嘛
    gl_FragColor = vec4(vec3(flame), 1.0);
    return;
  }

  // ---------- 步骤4：颜色 + 透明发光 ----------
  col = mix(vec3(0.5, 0.05, 0.0), vec3(1.0, 0.45, 0.05), smoothstep(0.1, 0.45, flame));
  col = mix(col, vec3(1.0, 0.95, 0.55), smoothstep(0.45, 0.85, flame));

  float alpha = smoothstep(0.05, 0.4, flame);
  if (alpha < 0.01) discard;

  // rgb*alpha：配合 Additive，亮的地方更亮
  gl_FragColor = vec4(col * alpha, alpha);
}
`

export function create(host, ui) {
  const { THREE, scene, camera, controls, start } = host

  scene.background = new THREE.Color(0x0a0c14)
  camera.position.set(0, 1.0, 2.4)
  controls.target.set(0, 0.9, 0)
  controls.update()

  // 地面，帮助看出平面是竖着的
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(2, 48),
    new THREE.MeshBasicMaterial({ color: 0x151a28 }),
  )
  floor.rotation.x = -Math.PI / 2
  scene.add(floor)

  const uniforms = {
    uTime: { value: 0 },
    uStep: { value: 1 },
  }

  // 【就一张平面】—— 先搞懂这一张，比五层高级火重要
  const mat = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    transparent: true,
    depthWrite: false,
    // 步骤4 才真正像发光；前几步用 Normal 也能看清
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
  })

  const flame = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.0), mat)
  flame.position.y = 1.0
  scene.add(flame)

  // 提示文字用滑条旁的 label 即可
  const stepHint = document.createElement('p')
  stepHint.style.cssText = 'margin:8px 0 0;font-size:12px;line-height:1.5;opacity:0.85;max-width:220px'
  stepHint.textContent = '步骤1：只看火苗外形（白剪影）'
  ui.appendChild(stepHint)

  const hints = {
    1: '步骤1：只看火苗外形（白剪影）—— 中间亮、两边黑，底宽顶尖',
    2: '步骤2：按高度涂色 —— 还是同一外形，底下黄、上面红',
    3: '步骤3：噪声 × 外形 —— 灰斑在动，这就是「火在烧」的来源',
    4: '步骤4：上色 + 透明 + 后面会开 Additive —— 合成火焰',
  }

  addSlider(ui, {
    label: '教学步骤',
    min: 1,
    max: 4,
    step: 1,
    value: 1,
    onChange: (v) => {
      uniforms.uStep.value = v
      stepHint.textContent = hints[v] || ''
      // 最后一步用叠加混合，更像火；前面用普通混合方便观察
      mat.blending = v >= 4 ? THREE.AdditiveBlending : THREE.NormalBlending
      mat.needsUpdate = true
      scene.background = new THREE.Color(v >= 4 ? 0x03040a : 0x0a0c14)
    },
  })

  // 不自动转相机，避免干扰理解「就是一张纸」
  addSlider(ui, {
    label: '平面自转(看侧面)',
    min: 0,
    max: 1,
    step: 1,
    value: 0,
    onChange: (v) => {
      flame.userData.spin = v > 0.5
    },
  })
  flame.userData.spin = false

  start((t) => {
    uniforms.uTime.value = t
    if (flame.userData.spin) {
      flame.rotation.y = t * 0.5
    }
  })
}
