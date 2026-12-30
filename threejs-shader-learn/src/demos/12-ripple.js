/**
 * Demo 12 — 水面波纹（点击散开）
 *
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 * 核心思路
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 *
 * 1) Raycaster 点中水面 → 得到点击处的 UV（0~1）
 * 2) 把「波源 UV + 出生时间」塞进 uniform 数组
 * 3) 顶点 Shader：对每个波源算一圈圈扩散的高度，叠到 position.z
 *
 * 单圈波纹公式直觉：
 *   dist = 当前顶点 UV 到波源的距离
 *   ring = dist - 速度 * 已过时间     → 半径随时间变大
 *   高度 ≈ cos/sin(ring) * 衰减(时间) * 衰减(离波峰远近)
 *
 * 和 04 顶点浪的差别：04 是整片 sin 浪；12 是从点击点往外扩的环。
 */

import { addSlider } from '../createScene.js'

export const meta = {
  id: '12-ripple',
  title: '12 · 水面波纹',
  stage: '阶段4',
  desc: '点击水面：从落点一圈圈往外散开。Raycaster 取 UV + 顶点位移。',
  qa: [
    {
      q: '波纹中心怎么从鼠标得到？',
      a: 'Raycaster 与平面求交，用 intersection.uv 得到 0~1 的波源坐标。',
    },
    {
      q: '为什么在顶点里算高度？',
      a: '要真正把网格顶起来形成波纹，必须改 position；片元只能改颜色。',
    },
    {
      q: '多圈点击怎么存？',
      a: '用 uniform 数组存多个波源（中心+出生时间），顶点里循环叠加。',
    },
  ],
}

const MAX_RIPPLES = 8

const vertexShader = /* glsl */ `
uniform float uTime;
uniform float uAmp;
uniform float uSpeed;
uniform float uFreq;
uniform float uWidth;
uniform int uRippleCount;
uniform vec3 uRipples[${MAX_RIPPLES}]; // xy = 波源 UV，z = 出生时间

varying float vHeight;
varying vec2 vUv;

void main() {
  vUv = uv;
  vec3 pos = position;
  float h = 0.0;

  // 叠加每一圈还活着的波纹
  for (int i = 0; i < ${MAX_RIPPLES}; i++) {
    if (i >= uRippleCount) break;

    vec2 center = uRipples[i].xy;
    float birth = uRipples[i].z;
    float age = uTime - birth;
    if (age < 0.0 || age > 4.0) continue; // 太老的波纹丢掉

    // dist：到波源的 UV 距离
    float dist = distance(uv, center);
    // ring：波峰所在半径随时间外扩（越来越大）
    float ring = dist - age * uSpeed;

    // 波峰附近才高：用高斯管一下宽度；再 * cos 做出一圈圈
    float envelope = exp(-abs(ring) * uWidth);
    float wave = cos(ring * uFreq * 6.28318) * envelope;

    // 时间衰减：点下去最猛，逐渐平息
    float fade = exp(-age * 1.2);
    h += wave * fade;
  }

  pos.z += h * uAmp;
  vHeight = h;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);

  // ★ 关键：UV 不是线性分布的，靠近边缘时，uv.x/y 变化 ≈ 0~1 变化。
  //   所以距离中心越远，波纹半径越小，波纹密度越高，看起来越密集。
  //   所以波纹密度和宽度要分开算：uWidth 管「波峰密度」，uFreq 管「一圈圈数量」。
 

}
`

const fragmentShader = /* glsl */ `
varying float vHeight;
varying vec2 vUv;
uniform float uAmp;

void main() {
  // 按高度上色：谷深蓝、峰亮青；再加一点点菲涅尔式边缘感
  float h = clamp(vHeight, -1.0, 1.0);
  vec3 deep = vec3(0.02, 0.12, 0.28);
  vec3 foam = vec3(0.55, 0.95, 1.0);
  vec3 color = mix(deep, foam, 0.5 + 0.5 * h);

  float rim = smoothstep(0.15, 0.55, length(vUv - 0.5));
  color = mix(color, deep * 0.7, rim * 0.35);

  gl_FragColor = vec4(color, 1.0);

}
`

export function create(host, ui) {
  const { THREE, scene, camera, renderer, addGrid, start } = host
  addGrid()

  // 预填 8 个空波源（出生时间 -999 = 未使用）
  const rippleData = []
  for (let i = 0; i < MAX_RIPPLES; i++) {
    rippleData.push(new THREE.Vector3(0.5, 0.5, -999))
  }

  const uniforms = {
    uTime: { value: 0 },
    uAmp: { value: 0.22 },
    uSpeed: { value: 0.35 },
    uFreq: { value: 12.0 },
    uWidth: { value: 18.0 },
    uRippleCount: { value: 0 },
    uRipples: { value: rippleData },
  }

  const mesh = new THREE.Mesh(
    // 分段要够密，圆环才圆
    new THREE.PlaneGeometry(4.2, 4.2, 128, 128),
    new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms,
      side: THREE.DoubleSide,
    }),
  )
  mesh.rotation.x = -Math.PI * 0.5
  mesh.position.y = 0.02
  scene.add(mesh)

  host.camera.position.set(0, 3.2, 3.6)
  host.camera.lookAt(0, 0, 0)

  addSlider(ui, {
    label: '振幅',
    min: 0.05,
    max: 0.45,
    step: 0.01,
    value: 0.22,
    onChange: (v) => {
      uniforms.uAmp.value = v
    },
  })
  addSlider(ui, {
    label: '扩散速度',
    min: 0.1,
    max: 0.8,
    step: 0.02,
    value: 0.35,
    onChange: (v) => {
      uniforms.uSpeed.value = v
    },
  })
  addSlider(ui, {
    label: '波纹密度',
    min: 4,
    max: 24,
    step: 1,
    value: 12,
    onChange: (v) => {
      uniforms.uFreq.value = v
    },
  })

  const tip = document.createElement('p')
  tip.style.cssText = 'margin:8px 0 0;color:#9aa8c7;font-size:0.85rem'
  tip.textContent = '点击水面任意位置：波纹从落点一圈圈散开'
  ui.appendChild(tip)

  // ---------- 点击 → UV 波源 ----------
  const raycaster = new THREE.Raycaster()
  const mouse = new THREE.Vector2()
  let nextSlot = 0 // 环形写入，最多同时 8 圈

  function addRipple(uv, time) {
    rippleData[nextSlot].set(uv.x, uv.y, time)
    nextSlot = (nextSlot + 1) % MAX_RIPPLES
    uniforms.uRippleCount.value = Math.min(uniforms.uRippleCount.value + 1, MAX_RIPPLES)
  }

  function onPointer(e) {
    const rect = renderer.domElement.getBoundingClientRect()
    mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
    mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
    raycaster.setFromCamera(mouse, camera)
    const hits = raycaster.intersectObject(mesh)
    if (!hits.length || !hits[0].uv) return
    addRipple(hits[0].uv, uniforms.uTime.value)
  }

  renderer.domElement.addEventListener('pointerdown', onPointer) 
  host._extraCleanup = () => {
    renderer.domElement.removeEventListener('pointerdown', onPointer)
  }

  start((t) => {
    uniforms.uTime.value = t
  })
}
