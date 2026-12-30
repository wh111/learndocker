/**
 * Demo 09 — 选中高亮（机器人场景简化版）
 *
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 * 核心思路（示教器里“点中哪根连杆”怎么亮？）
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 *
 * 把 06 的 Fresnel 接到「多物体交互」上：
 *
 *   1) 好几根连杆 = 好几个 Mesh，各自一份 ShaderMaterial
 *   2) 点击 → Raycaster 查出点中了哪根 → 设 uSelected = 1/0
 *   3) 片元里：只有 uSelected=1 时才把 Fresnel 混进发光色
 *   4) 再乘 sin(time) 脉冲 → 选中件边缘一闪一闪
 *
 * 和 06 的差别：
 *   06 = 单个物体永远亮边
 *   09 = 同一套 fresnel，用开关 uSelected 控制「谁亮」+ 时间脉冲
 *
 * 业务对应：示教器选中机器人 link / URDF 关节高亮。
 */

import { addSlider } from '../createScene.js'

export const meta = {
  id: '09-highlight',
  title: '09 · 选中高亮（实战）',
  stage: '阶段4',
  desc: '简化机械臂连杆：点击切换选中，选中件用 fresnel 脉冲高亮。对应示教器交互。',
  qa: [
    {
      q: '业务里怎么接 URDF？',
      a: '遍历选中 link 的 Mesh，替换/叠加 ShaderMaterial，或用 onBeforeCompile 改原材质。',
    },
    {
      q: '为什么用 Raycaster？',
      a: '把鼠标 2D 坐标投到 3D，检测点中了哪个 Mesh，从而切换选中状态。',
    },
    {
      q: '本课验收标准对应哪几条？',
      a: '独立 ShaderMaterial、uniform 动画、fresnel 特效、接到「机器人式」多物体场景。',
    },
  ],
}

/**
 * 顶点着色器
 *
 * 【main 干什么的】每个顶点：算世界坐标、世界法线，交给片元做 Fresnel。
 * （和 06/08 同一套路）
 */
const vertexShader = /* glsl */ `
varying vec3 vWorldNormal;
varying vec3 vWorldPos;

void main() {
  // modelMatrix 干什么：局部 → 世界
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vWorldPos = worldPos.xyz;

  // mat3(modelMatrix)*normal 干什么：法线转到世界空间（去掉平移）
  // normalize 干什么：顶点上先单位化（片元插值后还要再 normalize）
  vWorldNormal = normalize(mat3(modelMatrix) * normal);

  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`

/**
 * 片元着色器 —— Fresnel × 选中开关 × 脉冲
 */
const fragmentShader = /* glsl */ `
uniform vec3 uBase;      // 连杆底色
uniform vec3 uGlow;      // 选中时的边缘光色
uniform float uTime;     // 时间：驱动脉冲闪烁
uniform float uSelected; // 0=未选中，1=选中（JS 里切换）
uniform float uPower;    // 边缘锐度 = Fresnel 指数（越大亮边越细）
varying vec3 vWorldNormal;
varying vec3 vWorldPos;

void main() {
  // ---------- Fresnel（同 06）----------
  // normalize 干什么：插值后长度会漂，点乘前拉回单位长
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);
  // pow 干什么：擦边亮、正对暗；uPower 控制亮边宽窄（UI 叫「边缘锐度」）
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), uPower);

  // ---------- 脉冲 ----------
  // sin 干什么：随时间在 -1~1 摆；映射到 0.55~1.0 → 亮度呼吸闪烁
  float pulse = 0.55 + 0.45 * sin(uTime * 4.0);

  // ---------- 合成颜色 ----------
  // mix(a,b,t) 干什么：按权重在底色和光色之间插值
  // 权重 = fresnel * uSelected * (脉冲微调)
  //   · 未选中 uSelected=0 → 权重全 0 → 只看 uBase，无亮边
  //   · 选中后才有 fresnel 边缘光，并随 pulse 强弱变化
  vec3 color = uBase;
  color = mix(color, uGlow, fresnel * uSelected * (0.7 + 0.3 * pulse));

  // 再叠一点整体发光：选中时全身微微闪，不只边缘
  color += uGlow * 0.08 * uSelected * pulse;

  gl_FragColor = vec4(color, 1.0);
}
`

/**
 * 【makeLinkMaterial 干什么的】
 * 给一根连杆建一份独立的 ShaderMaterial（每根有自己的 uniforms，才能单独选中）。
 */
function makeLinkMaterial(THREE, selected) {
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uBase: { value: new THREE.Color(selected ? '#1b3a4a' : '#ccc') },
      uGlow: { value: new THREE.Color('#4cc9f0') },
      uTime: { value: 0 },
      uSelected: { value: selected ? 1 : 0 },
      uPower: { value: 2.2 },
    },
  })
}

export function create(host, ui) {
  const { THREE, scene, camera, renderer, addGrid, start } = host
  addGrid()

  // 整臂放进 Group，方便整体轻轻晃
  const group = new THREE.Group()
  scene.add(group)

  // ---------- 搭四根简化连杆（方块代替真实 URDF）----------
  const parts = []
  const sizes = [
    [0.35, 0.9, 0.35],
    [0.28, 0.8, 0.28],
    [0.22, 0.7, 0.22],
    [0.35, 0.2, 0.45],
  ]
  let y = 0.45
  sizes.forEach((s, i) => {
    const geo = new THREE.BoxGeometry(...s)
    // 默认选中第 2 根（index === 1）
    const mat = makeLinkMaterial(THREE, i === 1)
    const mesh = new THREE.Mesh(geo, mat)
    mesh.position.y = y
    mesh.userData.index = i // 点击后用来知道是第几根
    y += s[1] * 0.85
    group.add(mesh)
    parts.push(mesh)
  })

  // 基座：不参与点击选中
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.65, 0.18, 32),
    new THREE.MeshBasicMaterial({ color: 0x1a2236 }),
  )
  base.position.y = 0.09
  scene.add(base)

  let selected = 1
  let power = 2.2

  const tip = document.createElement('p')
  tip.style.cssText = 'margin:8px 0 0;color:#9aa8c7;font-size:0.85rem'
  tip.textContent = '点击连杆切换选中（当前: #2）'
  ui.appendChild(tip)

  // 边缘锐度 = uPower：所有连杆共用同一锐度（只影响已选中件的观感）
  addSlider(ui, {
    label: '边缘锐度',
    min: 0.8,
    max: 5,
    step: 0.1,
    value: power,
    onChange: (v) => {
      power = v
      parts.forEach((p) => {
        p.material.uniforms.uPower.value = v
      })
    },
  })

  // ---------- 点击选中 ----------
  // Raycaster 干什么：从相机穿过鼠标点打一条射线，看碰到哪个 Mesh
  const raycaster = new THREE.Raycaster()
  const mouse = new THREE.Vector2()

  /**
   * 【setSelected 干什么的】
   * 把指定 index 的 uSelected 设为 1，其余设为 0；并换一下底色区分。
   */
  function setSelected(index) {
    selected = index
    tip.textContent = `点击连杆切换选中（当前: #${index + 1}）`
    parts.forEach((p, i) => {
      const on = i === index
      p.material.uniforms.uSelected.value = on ? 1 : 0
      p.material.uniforms.uBase.value.set(on ? '#1b3a4a' : '#2b3348')
    })
  }

  /**
   * 【onPointer 干什么的】
   * 把屏幕像素坐标换成 NDC（-1~1），再用 Raycaster 做拾取。
   */
  function onPointer(e) {
    const rect = renderer.domElement.getBoundingClientRect()
    // 屏幕 → NDC：Three 约定 x/y 都在 -1~1
    mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
    mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
    raycaster.setFromCamera(mouse, camera)
    const hits = raycaster.intersectObjects(parts)
    if (hits.length) setSelected(hits[0].object.userData.index)
  }

  renderer.domElement.addEventListener('pointerdown', onPointer)
  // 离开本 Demo 时卸监听，避免串到别的课
  host._extraCleanup = () => {
    renderer.domElement.removeEventListener('pointerdown', onPointer)
  }

  host.camera.position.set(2.6, 2.2, 3.4)

  // 每帧：把时间喂给所有材质 → sin 脉冲动起来；整臂轻微左右摆
  start((t) => {
    parts.forEach((p) => {
      p.material.uniforms.uTime.value = t
    })
    group.rotation.y = Math.sin(t * 0.3) * 0.25
  })
}
