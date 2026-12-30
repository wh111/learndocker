/**
 * Demo 28 — 需求2：框内有多少点
 *
 * 目标：OBB 内点云计数
 * 验收：改 scale/position/yaw 后数字更新；invertMatrix + 单位盒
 * 不做：自动贴合
 */
import { addSlider } from '../createScene.js'
import { makeCarCluster, countPointsInBox } from './pcBoxUtils.js'

export const meta = {
  id: '28-count-in-box',
  title: '28 · 框内点数',
  stage: '阶段5',
  desc: '需求2：invertMatrix + 单位盒判定，统计 OBB 内点数。',
  qa: [
    {
      q: '为什么要 invert 框的 matrixWorld？',
      a: '把世界点变到框局部。单位盒是 [-0.5,0.5]³，局部里判断比世界里斜盒容易。',
    },
    {
      q: '和 Xtreme1 getMiniBox1 什么关系？',
      a: '同一套 STANDARD 抠点：世界→局部→看是否在单位盒内。这里只计数，不改尺寸。',
    },
  ],
}

export function create(host, ui) {
  const { THREE, scene, camera, controls, addDefaultLights, addGrid, start } = host
  addDefaultLights()
  addGrid()
  camera.position.set(8, 6, 10)
  controls.target.set(0, 0.5, 0)

  const yaw0 = Math.PI / 5
  const { points, positions, count } = makeCarCluster(THREE, { yaw: yaw0, count: 900 })
  scene.add(points)

  const box = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshBasicMaterial({
      color: 0x58a6ff,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
    }),
  )
  box.position.set(0, 0.6, 0)
  box.scale.set(6, 2.2, 4) // 故意偏大
  box.rotation.y = yaw0
  scene.add(box)
  box.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(box.geometry),
      new THREE.LineBasicMaterial({ color: 0x58a6ff }),
    ),
  )

  const legend = document.createElement('div')
  legend.className = 'face-legend'
  legend.innerHTML = `
    <p>灰点 = 斜着的「车」点云；蓝框 = OBB（可调）。</p>
    <p>判定：<code>p_local = invert(matrixWorld) × p_world</code>，看是否在单位盒内。</p>
  `
  ui.appendChild(legend)

  const out = document.createElement('pre')
  out.className = 'face-status'
  out.style.fontFamily = 'ui-monospace, monospace'
  ui.appendChild(out)

  function refresh() {
    const inside = countPointsInBox(THREE, positions, box)
    out.textContent =
      `点云总数  ${count}\n` +
      `框内点数  ${inside}\n` +
      `占比      ${((inside / count) * 100).toFixed(1)}%\n\n` +
      `position  ${box.position.x.toFixed(2)}, ${box.position.y.toFixed(2)}, ${box.position.z.toFixed(2)}\n` +
      `scale     ${box.scale.x.toFixed(2)}, ${box.scale.y.toFixed(2)}, ${box.scale.z.toFixed(2)}\n` +
      `yaw(y)    ${((box.rotation.y * 180) / Math.PI).toFixed(1)}°`
  }

  addSlider(ui, {
    label: 'position.x',
    min: -3,
    max: 3,
    step: 0.05,
    value: box.position.x,
    onChange: (v) => {
      box.position.x = v
      refresh()
    },
  })
  addSlider(ui, {
    label: 'position.z',
    min: -3,
    max: 3,
    step: 0.05,
    value: box.position.z,
    onChange: (v) => {
      box.position.z = v
      refresh()
    },
  })
  addSlider(ui, {
    label: 'scale.x（长）',
    min: 1,
    max: 10,
    step: 0.1,
    value: box.scale.x,
    onChange: (v) => {
      box.scale.x = v
      refresh()
    },
  })
  addSlider(ui, {
    label: 'scale.z（宽）',
    min: 1,
    max: 8,
    step: 0.1,
    value: box.scale.z,
    onChange: (v) => {
      box.scale.z = v
      refresh()
    },
  })
  addSlider(ui, {
    label: 'yaw°',
    min: -90,
    max: 90,
    step: 1,
    value: (box.rotation.y * 180) / Math.PI,
    onChange: (v) => {
      box.rotation.y = (v * Math.PI) / 180
      refresh()
    },
  })

  refresh()
  start()
}
