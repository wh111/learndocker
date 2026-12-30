/**
 * Demo 22 — Points + 自定义 Shader：百万级点云 GPU 着色
 *
 * 和 Potree 的差别：
 *   · 本课：数据一次进 GPU，一次 draw，颜色在 Shader 里算（画得快）
 *   · Potree：数据太大时装不下，按 octree 分片/LOD 流式加载（装得下）
 *
 * 本课做什么：
 *   1) 生成约 100 万点（position + intensity）
 *   2) ShaderMaterial + THREE.Points → 通常 1 次 draw call
 *   3) 切换着色：高度 / 相机深度 / 反射率；改色标只动 uniform
 */

import { addSlider } from '../createScene.js'

export const meta = {
  id: '22-pc-shader',
  title: '22 · Shader 点云着色',
  stage: '阶段5',
  desc: '百万点一次 draw；GPU 按高度/深度/反射率着色。对照 Potree 分片。',
  qa: [
    {
      q: '为什么比 CPU 逐点改色快？',
      a: '属性一次上传；一次 draw；颜色在 GPU 并行算。改色标只改 uniform，不必扫百万次 JS。',
    },
    {
      q: '和 Potree 什么关系？',
      a: '本课解决「已在显存里怎么画快」；Potree 解决「数据太大怎么分片加载」。可叠加：tile 内部仍是 GPU 画点。',
    },
    {
      q: '和 InstancedMesh 一样吗？',
      a: '不完全。点云更常用 gl.POINTS + Shader；InstancedMesh 是同 mesh×N。都是少 draw call、GPU 并行。',
    },
    {
      q: '为什么会出现「只见后面、不见前面」？',
      a: 'transparent + depthWrite:false 时点不写深度，后画的远点盖住先画的近点。点云应 depthWrite:true（不透明或 discard 做圆点）。',
    },
  ],
}

const MAX_POINTS = 1_000_000

const VERT = /* glsl */ `
uniform float uSize;
uniform float uSizeAttenuation;
uniform float uMode;      // 0 height, 1 depth, 2 intensity
uniform float uMin;
uniform float uMax;
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform vec3 uColorC;

attribute float aIntensity;

varying vec3 vColor;

vec3 colormap(float t) {
  t = clamp(t, 0.0, 1.0);
  // 蓝 → 青 → 黄 → 红
  if (t < 0.5) {
    return mix(uColorA, uColorB, t * 2.0);
  }
  return mix(uColorB, uColorC, (t - 0.5) * 2.0);
}

void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;

  float raw;
  if (uMode < 0.5) {
    raw = position.y;                 // 高度
  } else if (uMode < 1.5) {
    raw = -mvPosition.z;              // 相机空间深度
  } else {
    raw = aIntensity;                 // 反射率
  }

  float t = (raw - uMin) / max(uMax - uMin, 1e-5);
  vColor = colormap(t);

  float size = uSize;
  if (uSizeAttenuation > 0.5) {
    size *= 300.0 / max(-mvPosition.z, 1.0);
  }
  gl_PointSize = clamp(size, 1.0, 64.0);
}
`

const FRAG = /* glsl */ `
precision mediump float;
varying vec3 vColor;

void main() {
  // 圆点：discard 掉的片元不写深度；保留的片元不透明，才能正确近挡远
  vec2 c = gl_PointCoord - vec2(0.5);
  float d = length(c);
  if (d > 0.5) discard;
  gl_FragColor = vec4(vColor, 1.0);
}
`

function el(tag, css, text) {
  const n = document.createElement(tag)
  if (css) n.style.cssText = css
  if (text != null) n.textContent = text
  return n
}

/** 生成「地面 + 若干柱状物」的伪雷达点云 */
function fillPointCloud(positions, intensities, count) {
  let i = 0
  const groundN = Math.floor(count * 0.72)
  for (; i < groundN; i++) {
    const x = (Math.random() - 0.5) * 80
    const z = (Math.random() - 0.5) * 80
    const y = (Math.random() - 0.5) * 0.15 + Math.sin(x * 0.08) * 0.05
    positions[i * 3] = x
    positions[i * 3 + 1] = y
    positions[i * 3 + 2] = z
    intensities[i] = 0.15 + Math.random() * 0.25
  }

  const clusters = 28
  const per = Math.floor((count - groundN) / clusters)
  for (let c = 0; c < clusters; c++) {
    const cx = (Math.random() - 0.5) * 70
    const cz = (Math.random() - 0.5) * 70
    const h = 1.2 + Math.random() * 8
    const r = 0.4 + Math.random() * 1.8
    const base = groundN + c * per
    const n = c === clusters - 1 ? count - base : per
    for (let k = 0; k < n; k++) {
      const idx = base + k
      const ang = Math.random() * Math.PI * 2
      const rad = Math.random() * r
      positions[idx * 3] = cx + Math.cos(ang) * rad
      positions[idx * 3 + 1] = Math.random() * h
      positions[idx * 3 + 2] = cz + Math.sin(ang) * rad
      // 高处/外缘反射率略高，方便看 intensity 模式
      intensities[idx] = 0.35 + (positions[idx * 3 + 1] / h) * 0.45 + Math.random() * 0.2
    }
  }
}

export function create(host, ui) {
  const { THREE, scene, camera, renderer, controls, start } = host

  scene.background = new THREE.Color(0x070b14)
  camera.far = 500
  camera.near = 0.1
  camera.position.set(45, 35, 55)
  camera.updateProjectionMatrix()
  controls.target.set(0, 2, 0)
  controls.update()

  const positions = new Float32Array(MAX_POINTS * 3)
  const intensities = new Float32Array(MAX_POINTS)
  fillPointCloud(positions, intensities, MAX_POINTS)

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geo.setAttribute('aIntensity', new THREE.BufferAttribute(intensities, 1))
  geo.setDrawRange(0, MAX_POINTS)
  geo.computeBoundingSphere()

  const uniforms = {
    uSize: { value: 2.5 },
    uSizeAttenuation: { value: 1 },
    uMode: { value: 0 },
    uMin: { value: 0 },
    uMax: { value: 8 },
    uColorA: { value: new THREE.Color(0x1a4fff) },
    uColorB: { value: new THREE.Color(0x2ee6a6) },
    uColorC: { value: new THREE.Color(0xff5a36) },
  }

  // 点云要「近处挡住远处」必须写深度。
  // 以前 transparent + depthWrite:false：按数组顺序画，后画的远处点会盖住近处 → 像「只见后不见前」。
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: false,
    depthTest: true,
    depthWrite: true,
  })

  const points = new THREE.Points(geo, mat)
  scene.add(points)

  // —— UI ——
  const tip = el(
    'div',
    'font-size:12px;line-height:1.45;opacity:0.9;margin-bottom:8px',
    '一次上传 · 一次 draw · 颜色在 GPU 算。切换模式只改 uniform。',
  )
  ui.appendChild(tip)

  const stats = el('div', 'font-size:12px;font-family:ui-monospace,monospace;margin-bottom:8px')
  ui.appendChild(stats)

  const modeRow = el('div', 'display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px')
  ui.appendChild(modeRow)

  const modes = [
    { id: 0, label: '高度 Y', min: -0.2, max: 9 },
    { id: 1, label: '深度', min: 5, max: 120 },
    { id: 2, label: '反射率', min: 0, max: 1 },
  ]

  const modeBtns = []
  function setMode(m) {
    uniforms.uMode.value = m.id
    uniforms.uMin.value = m.min
    uniforms.uMax.value = m.max
    modeBtns.forEach((b, i) => {
      b.style.outline = modes[i].id === m.id ? '2px solid #4cc9f0' : 'none'
    })
    minOut.textContent = String(m.min)
    maxOut.textContent = String(m.max)
    minInput.value = String(m.min)
    maxInput.value = String(m.max)
  }

  modes.forEach((m) => {
    const b = el(
      'button',
      'cursor:pointer;padding:4px 10px;border-radius:4px;border:1px solid #334;background:#152033;color:#e8eef8',
      m.label,
    )
    b.addEventListener('click', () => setMode(m))
    modeRow.appendChild(b)
    modeBtns.push(b)
  })

  addSlider(ui, {
    label: '绘制点数',
    min: 50_000,
    max: MAX_POINTS,
    step: 50_000,
    value: MAX_POINTS,
    onChange: (v) => {
      geo.setDrawRange(0, v)
    },
  })

  addSlider(ui, {
    label: '点大小',
    min: 1,
    max: 12,
    step: 0.1,
    value: 2.5,
    onChange: (v) => {
      uniforms.uSize.value = v
    },
  })

  const rangeRow = el('div', 'display:flex;flex-direction:column;gap:4px;margin-top:6px;font-size:12px')
  ui.appendChild(rangeRow)
  const minLabel = el('label', 'display:flex;align-items:center;gap:8px', '色标 min')
  const minInput = document.createElement('input')
  minInput.type = 'range'
  minInput.min = '-5'
  minInput.max = '50'
  minInput.step = '0.1'
  minInput.value = '0'
  const minOut = el('output', '', '0')
  minInput.addEventListener('input', () => {
    uniforms.uMin.value = Number(minInput.value)
    minOut.textContent = minInput.value
  })
  minLabel.append(minInput, minOut)
  rangeRow.appendChild(minLabel)

  const maxLabel = el('label', 'display:flex;align-items:center;gap:8px', '色标 max')
  const maxInput = document.createElement('input')
  maxInput.type = 'range'
  maxInput.min = '0.1'
  maxInput.max = '150'
  maxInput.step = '0.1'
  maxInput.value = '8'
  const maxOut = el('output', '', '8')
  maxInput.addEventListener('input', () => {
    uniforms.uMax.value = Number(maxInput.value)
    maxOut.textContent = maxInput.value
  })
  maxLabel.append(maxInput, maxOut)
  rangeRow.appendChild(maxLabel)

  const attenLabel = el('label', 'display:flex;align-items:center;gap:8px;font-size:12px;margin-top:6px')
  const attenCb = document.createElement('input')
  attenCb.type = 'checkbox'
  attenCb.checked = true
  attenCb.addEventListener('change', () => {
    uniforms.uSizeAttenuation.value = attenCb.checked ? 1 : 0
  })
  attenLabel.append(attenCb, document.createTextNode('透视点大小（近大远小）'))
  ui.appendChild(attenLabel)

  setMode(modes[0])

  // 简易 FPS / draw 提示
  let frames = 0
  let last = performance.now()
  let fps = 0
  const ext = renderer.getContext().getExtension('WEBGL_debug_renderer_info')

  start(() => {
    frames++
    const now = performance.now()
    if (now - last >= 500) {
      fps = Math.round((frames * 1000) / (now - last))
      frames = 0
      last = now
      const drawn = geo.drawRange.count
      stats.textContent = `点数 ${drawn.toLocaleString()} · ~${fps} FPS · draw≈1（Points+Shader）`
    }
  })

  return () => {
    geo.dispose()
    mat.dispose()
    void ext
  }
}
