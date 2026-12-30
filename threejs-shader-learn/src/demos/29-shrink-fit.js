/**
 * Demo 29 — 需求3：粗框 → 勒紧（STANDARD 迷你版）
 *
 * 目标：框内点 min/max，自动改 position/scale，不改 yaw
 * 验收：大框 → 点「勒紧」→ 框贴到点上变小
 * 不做：角度搜索、DBSCAN
 */
import { addSlider } from '../createScene.js'
import { makeCarCluster, countPointsInBox, shrinkFitBox } from './pcBoxUtils.js'

export const meta = {
  id: '29-shrink-fit',
  title: '29 · STANDARD 勒紧',
  stage: '阶段5',
  desc: '需求3：粗框内点 min/max 勒紧 position/scale，yaw 不动。',
  qa: [
    {
      q: '勒紧为什么不改 yaw？',
      a: 'STANDARD 只在当前朝向的局部系里做 AABB。拧正朝向是 AI / 需求4 的事。',
    },
    {
      q: '和 Xtreme1 getMiniBox1 对应？',
      a: '同一思路：局部 min/max → 新 scale 与中心；面试可讲「我写过迷你 STANDARD 贴合」。',
    },
  ],
}

export function create(host, ui) {
  const { THREE, scene, camera, controls, addDefaultLights, addGrid, start } = host
  addDefaultLights()
  addGrid()
  camera.position.set(9, 7, 11)
  controls.target.set(0, 0.5, 0)

  const yaw0 = Math.PI / 5
  const { points, positions, count } = makeCarCluster(THREE, { yaw: yaw0, count: 900 })
  scene.add(points)

  const box = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshBasicMaterial({
      color: 0xf0883e,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    }),
  )
  // 故意又大又偏一点，但朝向大致对
  box.position.set(0.3, 0.8, -0.2)
  box.scale.set(7, 2.5, 5)
  box.rotation.y = yaw0
  scene.add(box)
  const edgeMat = new THREE.LineBasicMaterial({ color: 0xf0883e })
  box.add(new THREE.LineSegments(new THREE.EdgesGeometry(box.geometry), edgeMat))

  const legend = document.createElement('div')
  legend.className = 'face-legend'
  legend.innerHTML = `
    <p>橙框开始偏大。点 <strong>勒紧贴合</strong>：只包住框内点，yaw 保持 ${((yaw0 * 180) / Math.PI).toFixed(0)}°。</p>
    <p>可先拖大 scale，再勒紧；若框完全离开点云会失败。</p>
  `
  ui.appendChild(legend)

  const out = document.createElement('pre')
  out.className = 'face-status'
  out.style.fontFamily = 'ui-monospace, monospace'
  ui.appendChild(out)

  function refresh(msg = '') {
    const inside = countPointsInBox(THREE, positions, box)
    out.textContent =
      (msg ? msg + '\n\n' : '') +
      `点云 ${count} · 框内 ${inside}\n` +
      `position ${box.position.x.toFixed(2)}, ${box.position.y.toFixed(2)}, ${box.position.z.toFixed(2)}\n` +
      `scale    ${box.scale.x.toFixed(2)}, ${box.scale.y.toFixed(2)}, ${box.scale.z.toFixed(2)}\n` +
      `yaw      ${((box.rotation.y * 180) / Math.PI).toFixed(1)}°（勒紧不改）`
  }

  const row = document.createElement('div')
  row.className = 'btn-row'
  const btnFit = document.createElement('button')
  btnFit.type = 'button'
  btnFit.textContent = '勒紧贴合'
  btnFit.classList.add('active')
  btnFit.addEventListener('click', () => {
    const ok = shrinkFitBox(THREE, positions, box)
    edgeMat.color.setHex(ok ? 0x3fb950 : 0xf85149)
    refresh(ok ? '✓ 已勒紧（STANDARD）' : '✗ 框内点太少，先把框罩住点云')
  })
  const btnReset = document.createElement('button')
  btnReset.type = 'button'
  btnReset.textContent = '重置大框'
  btnReset.addEventListener('click', () => {
    box.position.set(0.3, 0.8, -0.2)
    box.scale.set(7, 2.5, 5)
    box.rotation.y = yaw0
    edgeMat.color.setHex(0xf0883e)
    refresh('已重置粗框')
  })
  row.append(btnFit, btnReset)
  ui.appendChild(row)

  addSlider(ui, {
    label: 'scale.x 粗调',
    min: 2,
    max: 12,
    step: 0.1,
    value: box.scale.x,
    onChange: (v) => {
      box.scale.x = v
      refresh()
    },
  })
  addSlider(ui, {
    label: 'scale.z 粗调',
    min: 2,
    max: 10,
    step: 0.1,
    value: box.scale.z,
    onChange: (v) => {
      box.scale.z = v
      refresh()
    },
  })

  refresh('故意画大的粗框 → 点「勒紧贴合」')
  start()
}
