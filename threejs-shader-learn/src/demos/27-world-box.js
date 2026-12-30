/**
 * Demo 27 — 需求1：世界坐标框
 *
 * 目标：场景里放一个 Box，侧栏实时显示中心世界坐标
 * 验收：Orbit 拖场景；拖 Gizmo / 滑条改位置，XYZ 跟着变
 * 不做：点云、贴合
 *
 * 抄的时候盯住：
 *   box.geometry 顶点 = 局部（单位盒中心在 0）
 *   box.position     = 世界坐标（框中心）
 */
import { addSlider } from '../createScene.js'
import { TransformControls } from 'three/addons/controls/TransformControls.js'

export const meta = {
  id: '27-world-box',
  title: '27 · 世界坐标框',
  stage: '阶段5',
  desc: '需求1：Box 中心世界坐标实时显示。分清 local 几何 vs world transform。',
  qa: [
    {
      q: 'geometry 和 position 分别在哪个坐标系？',
      a: 'BoxGeometry 顶点在局部（单位盒）；mesh.position 是世界中心。渲染时：world = matrix × local。',
    },
    {
      q: '为什么改 position 侧栏数字会变？',
      a: '每帧读 box.position.x/y/z（世界坐标）写到 DOM，和 Orbit/Gizmo 无关，只是观察者在动。',
    },
  ],
}

export function create(host, ui) {
  const { THREE, scene, camera, renderer, controls, addDefaultLights, addGrid, start } = host
  addDefaultLights()
  addGrid()

  camera.position.set(4, 3, 5)
  controls.target.set(0, 0.5, 0)

  // 局部几何：边长 1，中心在局部原点
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({
      color: 0x4cc9f0,
      transparent: true,
      opacity: 0.45,
      metalness: 0.1,
      roughness: 0.5,
    }),
  )
  box.position.set(0.5, 0.75, -0.3) // 世界坐标中心
  box.scale.set(2, 1.5, 1) // 世界尺寸 = 局部×scale
  scene.add(box)

  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(box.geometry),
    new THREE.LineBasicMaterial({ color: 0xffffff }),
  )
  box.add(edges) // 跟着局部走

  // 世界原点小轴，方便对照
  scene.add(new THREE.AxesHelper(1.5))

  const label = document.createElement('div')
  label.className = 'face-legend'
  label.innerHTML = `
    <p><strong>白色线框</strong> = 局部几何（单位盒）× scale</p>
    <p><strong>position</strong> = 框中心的<strong>世界坐标</strong></p>
    <p>拖右侧 Gizmo 平移，或用滑条；Orbit 只动相机，不改 position。</p>
  `
  ui.appendChild(label)

  const out = document.createElement('pre')
  out.className = 'face-status'
  out.style.fontFamily = 'ui-monospace, monospace'
  out.style.fontSize = '13px'
  out.style.lineHeight = '1.6'
  ui.appendChild(out)

  function refresh() {
    const p = box.position
    const s = box.scale
    out.textContent =
      `世界中心 position\n` +
      `  x = ${p.x.toFixed(3)}\n` +
      `  y = ${p.y.toFixed(3)}\n` +
      `  z = ${p.z.toFixed(3)}\n\n` +
      `尺寸 scale（局部×scale）\n` +
      `  ${s.x.toFixed(2)} × ${s.y.toFixed(2)} × ${s.z.toFixed(2)}`
  }

  const tcontrols = new TransformControls(camera, renderer.domElement)
  tcontrols.attach(box)
  tcontrols.setMode('translate')
  scene.add(tcontrols.getHelper())
  tcontrols.addEventListener('dragging-changed', (e) => {
    controls.enabled = !e.value
  })
  tcontrols.addEventListener('change', refresh)

  addSlider(ui, {
    label: 'position.x',
    min: -3,
    max: 3,
    step: 0.01,
    value: box.position.x,
    onChange: (v) => {
      box.position.x = v
      refresh()
    },
  })
  addSlider(ui, {
    label: 'position.y',
    min: 0,
    max: 3,
    step: 0.01,
    value: box.position.y,
    onChange: (v) => {
      box.position.y = v
      refresh()
    },
  })
  addSlider(ui, {
    label: 'position.z',
    min: -3,
    max: 3,
    step: 0.01,
    value: box.position.z,
    onChange: (v) => {
      box.position.z = v
      refresh()
    },
  })

  refresh()
  start(() => {
    refresh()
  })

  host._extraCleanup = () => {
    tcontrols.dispose()
  }
}
