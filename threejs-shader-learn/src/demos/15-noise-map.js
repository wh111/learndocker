/**
 * Demo 15 — 贴图噪声溶解
 *
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 * 和 07 的差别
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 *
 * 07：片元里用 hash/noise() 现场算 n
 * 15：n = texture2D(uNoiseMap, uv).r   ← 从噪声贴图采样
 *
 * 溶解逻辑完全一样：
 *   if (n < threshold) discard
 *   smoothstep 做发光边
 *
 * 生产里更常用贴图噪声：算力更省、效果可由美术调图。
 * 本课噪声图用 Canvas 烘焙（createNoiseTexture），无需外部 png。
 */

import { addSlider, createNoiseTexture } from '../createScene.js'

export const meta = {
  id: '15-noise-map',
  title: '15 · 贴图噪声溶解',
  stage: '阶段3',
  desc: '用噪声贴图采样代替程序 noise。和 07 对照：同源溶解，不同噪声来源。',
  qa: [
    {
      q: '贴图噪声和程序噪声差别？',
      a: '贴图：texture 采样，省算力、可美术调；程序：Shader 里算，灵活但贵。',
    },
    {
      q: '为什么噪声贴图用 NoColorSpace？',
      a: '噪声是数据不是颜色，走 sRGB 会改灰阶，溶解形状会漂。',
    },
    {
      q: 'uScale 干什么？',
      a: 'UV 乘 scale 再采样 = 噪声更碎/更粗，类似 07 里 vUv * 10。',
    },
  ],
}

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

const fragmentShader = /* glsl */ `
uniform sampler2D uNoiseMap; // 噪声贴图（灰阶）
uniform float uScale;        // UV 缩放：越大颗粒越碎
uniform float uThreshold;
uniform float uEdge;
uniform vec3 uColor;
uniform vec3 uEdgeColor;
varying vec2 vUv;

void main() {
  // ★ 核心：用贴图采样得到噪声值（只要 .r 通道）
  // texture2D 干什么：按 UV 从贴图取色
  float n = texture2D(uNoiseMap, vUv * uScale).r;

  // 以下与 07 相同
  if (n < uThreshold) discard;

  float edge = smoothstep(uThreshold, uThreshold + uEdge, n);
  vec3 color = mix(uEdgeColor, uColor, edge);
  gl_FragColor = vec4(color, 1.0);
}
`

export function create(host, ui) {
  const { THREE, scene, addGrid, start } = host
  addGrid()

  const noiseMap = createNoiseTexture(256, 10)

  const uniforms = {
    uNoiseMap: { value: noiseMap },
    uScale: { value: 2.0 },
    uThreshold: { value: 0.2 },
    uEdge: { value: 0.08 },
    uColor: { value: new THREE.Color('#80ed99') },
    uEdgeColor: { value: new THREE.Color('#ff6b6b') },
  }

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

  // 角落预览噪声贴图，直观看到「噪声长什么样」
  const preview = new THREE.Mesh(
    new THREE.PlaneGeometry(0.9, 0.9),
    new THREE.MeshBasicMaterial({ map: noiseMap }),
  )
  preview.position.set(-2.2, 1.2, 0)
  scene.add(preview)

  addSlider(ui, {
    label: '溶解阈值',
    min: 0,
    max: 1,
    step: 0.01,
    value: 0.2,
    onChange: (v) => {
      uniforms.uThreshold.value = v
    },
  })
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
  addSlider(ui, {
    label: '噪声缩放',
    min: 0.5,
    max: 6,
    step: 0.1,
    value: 2,
    onChange: (v) => {
      uniforms.uScale.value = v
    },
  })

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

  const tip = document.createElement('p')
  tip.style.cssText = 'margin:8px 0 0;color:#9aa8c7;font-size:0.85rem'
  tip.textContent = '左侧小图 = 噪声贴图。对比 07：那边是 Shader 算噪声，这边是采样贴图。'
  ui.appendChild(tip)

  host._extraCleanup = () => {
    noiseMap.dispose()
  }

  start((t) => {
    mesh.rotation.y = t * 0.35
    if (auto > 0.5) {
      uniforms.uThreshold.value = 0.5 + 0.45 * Math.sin(t * 0.7)
    }
  })
}
