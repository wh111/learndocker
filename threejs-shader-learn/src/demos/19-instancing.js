/**
 * Demo 19 — InstancedMesh（实例化）vs 普通 Mesh
 *
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 * 1000 个相同几何+材质：
 *   · 普通：1000 次 draw call → 慢
 *   · InstancedMesh：1 次 draw call，用 instanceMatrix 区分位姿 → 快
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 */

import { addSlider } from '../createScene.js'

export const meta = {
  id: '19-instancing',
  title: '19 · 实例化 Instancing',
  stage: '阶段5',
  desc: '同几何大量物体：InstancedMesh 一次绘制。对比普通 Mesh 的卡顿。',
  qa: [
    {
      q: 'InstancedMesh 解决什么？',
      a: '大量相同 Geometry+Material 时合并成一次绘制，靠每实例的 matrix（和可选颜色）区分。',
    },
    {
      q: '什么时候不能用？',
      a: '每个物体材质/几何都不同、或要完全独立动画系统很复杂时。可分组实例化。',
    },
    {
      q: 'draw call 是什么？',
      a: 'CPU 向 GPU 发起的一次「画这批」命令。太多则 CPU 瓶颈，场景卡在提交而非着色。',
    },
  ],
}

export function create(host, ui) {
  const { THREE, scene, addDefaultLights, addGrid, start } = host
  addDefaultLights()
  addGrid()

  const COUNT = 800
  const geo = new THREE.BoxGeometry(0.18, 0.18, 0.18)
  const mat = new THREE.MeshStandardMaterial({
    color: 0x4cc9f0,
    metalness: 0.2,
    roughness: 0.45,
  })

  // —— A: InstancedMesh（默认开）——
  const instanced = new THREE.InstancedMesh(geo, mat, COUNT)
  instanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  const dummy = new THREE.Object3D()
  const color = new THREE.Color()
  for (let i = 0; i < COUNT; i++) {
    const x = (i % 20) * 0.28 - 2.6
    const z = Math.floor(i / 20) * 0.28 - 5.5
    dummy.position.set(x, 0.2, z)
    dummy.rotation.set(0, 0, 0)
    dummy.updateMatrix()
    instanced.setMatrixAt(i, dummy.matrix)
    color.setHSL((i % 40) / 40, 0.65, 0.55)
    instanced.setColorAt(i, color)
  }
  instanced.instanceMatrix.needsUpdate = true
  if (instanced.instanceColor) instanced.instanceColor.needsUpdate = true
  scene.add(instanced)

  // —— B: 普通 Mesh 组（默认关，打开会明显掉帧）——
  const normalGroup = new THREE.Group()
  normalGroup.visible = false
  const normalMeshes = []
  for (let i = 0; i < COUNT; i++) {
    const m = new THREE.Mesh(geo, mat)
    const x = (i % 20) * 0.28 - 2.6
    const z = Math.floor(i / 20) * 0.28 - 5.5
    m.position.set(x, 0.2, z)
    normalGroup.add(m)
    normalMeshes.push(m)
  }
  scene.add(normalGroup)

  const fpsEl = document.createElement('p')
  fpsEl.style.cssText = 'margin:0 0 8px;color:#80ed99;font-size:0.9rem;font-variant-numeric:tabular-nums'
  fpsEl.textContent = 'FPS: —'
  ui.appendChild(fpsEl)

  const modeEl = document.createElement('p')
  modeEl.style.cssText = 'margin:0 0 8px;color:#9aa8c7;font-size:0.85rem'
  modeEl.textContent = '模式：InstancedMesh（1 draw call）'
  ui.appendChild(modeEl)

  let useInstance = true
  addSlider(ui, {
    label: '普通Mesh(卡)',
    min: 0,
    max: 1,
    step: 1,
    value: 0,
    onChange: (v) => {
      useInstance = v < 0.5
      instanced.visible = useInstance
      normalGroup.visible = !useInstance
      modeEl.textContent = useInstance
        ? `模式：InstancedMesh ×${COUNT}（约 1 次绘制）`
        : `模式：普通 Mesh ×${COUNT}（约 ${COUNT} 次绘制）`
    },
  })

  const tip = document.createElement('p')
  tip.style.cssText = 'margin:8px 0 0;color:#9aa8c7;font-size:0.85rem'
  tip.textContent =
    '打开「普通Mesh」看 FPS 掉多少。两边几何材质相同，差别只在提交次数。'
  ui.appendChild(tip)

  host.camera.position.set(0, 6, 10)
  host.camera.lookAt(0, 0, -1)

  let frames = 0
  let last = performance.now()

  start((t) => {
    frames++
    const now = performance.now()
    if (now - last >= 500) {
      const fps = Math.round((frames * 1000) / (now - last))
      fpsEl.textContent = `FPS: ${fps}`
      frames = 0
      last = now
    }

    const spin = t * 1.2
    if (useInstance) {
      for (let i = 0; i < COUNT; i++) {
        const x = (i % 20) * 0.28 - 2.6
        const z = Math.floor(i / 20) * 0.28 - 5.5
        dummy.position.set(x, 0.2 + Math.sin(t * 2 + i * 0.05) * 0.08, z)
        dummy.rotation.y = spin + i * 0.01
        dummy.updateMatrix()
        instanced.setMatrixAt(i, dummy.matrix)
      }
      instanced.instanceMatrix.needsUpdate = true
    } else {
      for (let i = 0; i < normalMeshes.length; i++) {
        const m = normalMeshes[i]
        m.position.y = 0.2 + Math.sin(t * 2 + i * 0.05) * 0.08
        m.rotation.y = spin + i * 0.01
      }
    }
  })
}
