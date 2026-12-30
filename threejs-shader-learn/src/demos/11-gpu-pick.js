/**
 * Demo 11 — GPU 拾取（ID 缓冲，不用 Raycaster）
 *
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 * 和 09 的差别
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 *
 * 09：Raycaster 射线 vs 三角面（CPU 求交）
 * 11：先用「身份证颜色」离屏画一遍 → 读鼠标下 1 个像素 → 反解出物体 ID
 *
 * 流程：
 *   1) 每个可点物体有两套材质：显示用 Fresnel、拾取用纯色 ID
 *   2) 点击时：临时换上 ID 材质，画到 WebGLRenderTarget
 *   3) readRenderTargetPixels 读点下 RGBA
 *   4) R 通道 = 物体 ID → setSelected → 还是 Fresnel 高亮
 *
 * Shader 不负责“检测点击”，只负责把物体画成唯一颜色；点选逻辑仍在 JS。
 */

import { addSlider } from '../createScene.js'

export const meta = {
  id: '11-gpu-pick',
  title: '11 · GPU 拾取',
  stage: '阶段4',
  desc: '不用 Raycaster：离屏画 ID 色，读鼠标像素得到选中物体。',
  qa: [
    {
      q: 'GPU 拾取和 Raycaster 谁好？',
      a: '面少用 Raycaster 更简单；面极多、遮挡复杂时 ID 缓冲往往更稳。点选瞬间多画一帧 + 读像素有同步成本。',
    },
    {
      q: '为什么拾取要用 NearestFilter、关抗锯齿混边？',
      a: '抗锯齿会把相邻 ID 色混在一起，读出来的颜色就不对应整数 ID。',
    },
    {
      q: 'Shader 能直接知道鼠标点了谁吗？',
      a: '不能。鼠标在 CPU。Shader 只输出 ID 色，JS 读像素才完成选中。',
    },
  ],
}

/** 显示用：和 09 一样的 Fresnel 高亮 */
const displayVertexShader = /* glsl */ `
varying vec3 vWorldNormal;
varying vec3 vWorldPos;
void main() {
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vWorldPos = worldPos.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`

const displayFragmentShader = /* glsl */ `
uniform vec3 uBase;
uniform vec3 uGlow;
uniform float uTime;
uniform float uSelected;
uniform float uPower;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), uPower);
  float pulse = 0.55 + 0.45 * sin(uTime * 4.0);
  vec3 color = uBase;
  color = mix(color, uGlow, fresnel * uSelected * (0.7 + 0.3 * pulse));
  color += uGlow * 0.08 * uSelected * pulse;
  gl_FragColor = vec4(color, 1.0);
}
`

/**
 * 拾取用：不看光照，只输出物体身份证颜色
 *
 * 【片元干什么的】整物体同一纯色。JS 把 ID 编进 uIdColor.r（id/255）。
 */
const pickVertexShader = /* glsl */ `
void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

const pickFragmentShader = /* glsl */ `
uniform vec3 uIdColor;
void main() {
  gl_FragColor = vec4(uIdColor, 1.0);
}
`

/**
 * ID 编码：只用 R = id/255。
 * 注意：必须用 Vector3，不要用 Color——Color 会走色彩管理，读回来的字节会漂，ID 就错了。
 */
function idToVec3(THREE, id) {
  return new THREE.Vector3(id / 255, 0, 0)
}

function colorToId(rByte) {
  return rByte
}

function makeDisplayMaterial(THREE, selected) {
  return new THREE.ShaderMaterial({
    vertexShader: displayVertexShader,
    fragmentShader: displayFragmentShader,
    uniforms: {
      uBase: { value: new THREE.Color(selected ? '#1b3a4a' : '#2b3348') },
      uGlow: { value: new THREE.Color('#4cc9f0') },
      uTime: { value: 0 },
      uSelected: { value: selected ? 1 : 0 },
      uPower: { value: 2.2 },
    },
  })
}

function makePickMaterial(THREE, id) {
  return new THREE.ShaderMaterial({
    vertexShader: pickVertexShader,
    fragmentShader: pickFragmentShader,
    uniforms: {
      uIdColor: { value: idToVec3(THREE, id) },
    },
    // 关掉色调映射，避免 ID 色被改掉
    toneMapped: false,
  })
}

export function create(host, ui) {
  const { THREE, scene, camera, renderer, addGrid, start, setOnResize } = host
  addGrid()

  const group = new THREE.Group()
  scene.add(group)

  const parts = []
  const sizes = [
    [0.35, 0.9, 0.35],
    [0.28, 0.8, 0.28],
    [0.22, 0.7, 0.22],
    [0.35, 0.2, 0.45],
  ]
  let y = 0.45
  sizes.forEach((s, i) => {
    const id = i + 1 // 1..4，0 留给背景
    const geo = new THREE.BoxGeometry(...s)
    const displayMat = makeDisplayMaterial(THREE, i === 1)
    const pickMat = makePickMaterial(THREE, id)
    const mesh = new THREE.Mesh(geo, displayMat)
    mesh.position.y = y
    mesh.userData.pickId = id
    mesh.userData.displayMaterial = displayMat
    mesh.userData.pickMaterial = pickMat
    y += s[1] * 0.85
    group.add(mesh)
    parts.push(mesh)
  })

  // 基座：不可选；拾取时隐藏，避免挡射线式遮挡判断（深度仍正确）
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.65, 0.18, 32),
    new THREE.MeshBasicMaterial({ color: 0x1a2236 }),
  )
  base.position.y = 0.09
  base.userData.skipPick = true
  scene.add(base)

  // ---------- ID 离屏缓冲 ----------
  // NearestFilter：不插值，避免 ID 混边
  // NoColorSpace：禁止 sRGB 转换，否则 id/255 读回来会漂（空白/错物体常见原因）
  const pickTarget = new THREE.WebGLRenderTarget(1, 1, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    generateMipmaps: false,
  })
  pickTarget.texture.colorSpace = THREE.NoColorSpace

  function resizePickTarget() {
    const w = Math.floor(renderer.domElement.width)
    const h = Math.floor(renderer.domElement.height)
    pickTarget.setSize(w, h)
  }
  resizePickTarget()
  setOnResize(() => resizePickTarget())

  const pixel = new Uint8Array(4)
  const clearColor = new THREE.Color(0x000000)
  const oldClear = new THREE.Color()

  /**
   * 【pickAt 干什么的】
   * 读「画布内、点到的那个像素」在 ID 图上的颜色 → 物体 id。
   * 点到柱子/连杆外的空白（天空背景）应得到 0，取消选中。
   */
  function pickAt(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect()
    const x = Math.floor(((clientX - rect.left) / rect.width) * pickTarget.width)
    // WebGL 纹理原点在左下，浏览器 Y 向下 → 要翻转
    const y = Math.floor(
      (1 - (clientY - rect.top) / rect.height) * pickTarget.height,
    )

    if (x < 0 || y < 0 || x >= pickTarget.width || y >= pickTarget.height) {
      return 0
    }

    // 1) 可点物体换上 ID 材质；网格/基座藏起来
    const hidden = []
    scene.traverse((obj) => {
      if (obj.isGridHelper || obj.userData?.skipPick) {
        hidden.push({ obj, visible: obj.visible })
        obj.visible = false
      }
    })
    parts.forEach((p) => {
      p.material = p.userData.pickMaterial
    })

    // ★ 关键：平时 scene.background 是深蓝 0x0b1020，R 通道不是 0。
    //   拾取时若仍画这张背景，空白像素的 R 可能被读成 1 → 误选中 1 号连杆。
    //   拾取帧临时改成纯黑，空白 = id 0。
    const prevBackground = scene.background
    scene.background = clearColor

    // 2) 画到离屏 Target
    const prevTarget = renderer.getRenderTarget()
    const prevToneMapping = renderer.toneMapping
    const prevOutput = renderer.outputColorSpace
    renderer.getClearColor(oldClear)
    const oldAlpha = renderer.getClearAlpha()

    renderer.toneMapping = THREE.NoToneMapping
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace
    renderer.setRenderTarget(pickTarget)
    renderer.setClearColor(clearColor, 1)
    renderer.clear()
    renderer.render(scene, camera)

    renderer.readRenderTargetPixels(pickTarget, x, y, 1, 1, pixel)

    renderer.setRenderTarget(prevTarget)
    renderer.setClearColor(oldClear, oldAlpha)
    renderer.toneMapping = prevToneMapping
    renderer.outputColorSpace = prevOutput
    scene.background = prevBackground

    // 3) 恢复显示材质 / 可见性
    parts.forEach((p) => {
      p.material = p.userData.displayMaterial
    })
    hidden.forEach(({ obj, visible }) => {
      obj.visible = visible
    })

    return colorToId(pixel[0])
  }

  let selected = 2 // 显示 #2 → pickId 2
  let power = 2.2

  const tip = document.createElement('p')
  tip.style.cssText = 'margin:8px 0 0;color:#9aa8c7;font-size:0.85rem'
  tip.textContent = 'GPU 拾取：点击连杆（当前: #2）· 不用 Raycaster'
  ui.appendChild(tip)

  addSlider(ui, {
    label: '边缘锐度',
    min: 0.8,
    max: 5,
    step: 0.1,
    value: power,
    onChange: (v) => {
      power = v
      parts.forEach((p) => {
        p.userData.displayMaterial.uniforms.uPower.value = v
      })
    },
  })

  function setSelectedByPickId(pickId) {
    // 空白（id=0）：取消选中，不要 return 留着旧选中，更不要误当成 #1
    selected = pickId
    tip.textContent =
      pickId === 0
        ? 'GPU 拾取：点击空白（未选中）· 不用 Raycaster'
        : `GPU 拾取：点击连杆（当前: #${pickId}）· 不用 Raycaster`
    parts.forEach((p) => {
      const on = pickId !== 0 && p.userData.pickId === pickId
      const u = p.userData.displayMaterial.uniforms
      u.uSelected.value = on ? 1 : 0
      u.uBase.value.set(on ? '#1b3a4a' : '#2b3348')
    })
  }

  function onPointer(e) {
    const id = pickAt(e.clientX, e.clientY)
    setSelectedByPickId(id)
  }

  renderer.domElement.addEventListener('pointerdown', onPointer)
  host._extraCleanup = () => {
    renderer.domElement.removeEventListener('pointerdown', onPointer)
    pickTarget.dispose()
    parts.forEach((p) => {
      p.userData.pickMaterial.dispose()
    })
  }

  host.camera.position.set(2.6, 2.2, 3.4)
  setSelectedByPickId(2)

  start((t) => {
    parts.forEach((p) => {
      p.userData.displayMaterial.uniforms.uTime.value = t
    })
    group.rotation.y = Math.sin(t * 0.3) * 0.25
  })
}
