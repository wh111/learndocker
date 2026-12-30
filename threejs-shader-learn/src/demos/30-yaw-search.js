/**
 * Demo 30 — 对齐 Xtreme1 AI 贴合全链路
 *
 * 粗框（橙）→ extractSubPc 只留框内点 → 贴边 loss 三轮搜角 → 结果框（绿）
 * 框外车头/车尾点不会被「吸」回来
 */
import { addSlider } from '../createScene.js'
import {
  makeCarCluster,
  extractSubPc,
  bestBoundingBoxLikeXtreme1,
  applyFitResult,
  countPointsInBox,
} from './pcBoxUtils.js'

export const meta = {
  id: '30-yaw-search',
  title: '30 · Xtreme1 AI 贴合',
  stage: '阶段5',
  desc: '粗框抠 subpc → 贴边 loss 搜角 → 只拟合框内点。与 Xtreme1 AI 同链路。',
  qa: [
    {
      q: '为什么结果框不会包住整辆车？',
      a: '拟合只用粗框内的 subpc。框外点从未进入算法，旋转再巧也变不出新点。',
    },
    {
      q: '和 Xtreme1 哪些步骤对应？',
      a: 'extractSubPc≈抠点；bestBoundingBoxLikeXtreme1≈genRects+三轮搜角+headAngle；结果写到绿框。',
    },
  ],
}

export function create(host, ui) {
  const { THREE, scene, camera, controls, addDefaultLights, addGrid, start } = host
  addDefaultLights()
  addGrid()
  camera.position.set(0, 14, 0.01)
  controls.target.set(0, 0.5, 0)

  // 整车 5×2，真实朝向 36°
  const trueYaw = Math.PI / 5
  const carLen = 5
  const carWid = 2
  const { points, positions, count } = makeCarCluster(THREE, {
    yaw: trueYaw,
    count: 2000,
    length: carLen,
    width: carWid,
    height: 1.4,
  })
  // 顶点色：框外灰，subpc 高亮（拟合后更新）
  const cols = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    cols[i * 3] = 0.45
    cols[i * 3 + 1] = 0.48
    cols[i * 3 + 2] = 0.52
  }
  points.geometry.setAttribute('color', new THREE.BufferAttribute(cols, 3))
  points.material.vertexColors = true
  points.material.color.setHex(0xffffff)
  scene.add(points)

  // —— 粗框（橙）：故意只罩中段 ~3m，切掉头尾 ——
  const coarse = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshBasicMaterial({
      color: 0xf0883e,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    }),
  )
  coarse.position.set(0, 0.7, 0)
  coarse.rotation.y = trueYaw
  // 长边沿车身，但只取约 3m（整车 5m）→ 切掉头尾
  coarse.scale.set(3.0, 2.0, 2.4)
  scene.add(coarse)
  const coarseEdge = new THREE.LineBasicMaterial({ color: 0xf0883e })
  coarse.add(new THREE.LineSegments(new THREE.EdgesGeometry(coarse.geometry), coarseEdge))

  // —— 结果框（绿）：初始隐藏 ——
  const result = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshBasicMaterial({
      color: 0x3fb950,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    }),
  )
  result.visible = false
  scene.add(result)
  const resultEdge = new THREE.LineBasicMaterial({ color: 0x3fb950 })
  result.add(new THREE.LineSegments(new THREE.EdgesGeometry(result.geometry), resultEdge))

  const legend = document.createElement('div')
  legend.className = 'face-legend'
  legend.innerHTML = `
    <p><span class="chip" style="color:#f0883e">橙=粗框</span>
       <span class="chip green">绿=拟合结果</span>
       灰点=整车 · 拟合后粗框内点会变亮</p>
    <p>默认粗框只罩约 <strong>3m 中段</strong>（整车 5m），头尾在框外。</p>
    <p>点 <strong>AI 贴合</strong>：只对框内点搜角拟合 → 绿框包住残缺中段，<strong>不会吸回头尾</strong>。</p>
  `
  ui.appendChild(legend)

  const out = document.createElement('pre')
  out.className = 'face-status'
  out.style.fontFamily = 'ui-monospace, monospace'
  out.style.fontSize = '12px'
  ui.appendChild(out)

  function paintSubPc(subpc) {
    const set = new Set()
    for (let i = 0; i < subpc.length; i += 3) {
      set.add(`${subpc[i].toFixed(4)},${subpc[i + 1].toFixed(4)},${subpc[i + 2].toFixed(4)}`)
    }
    for (let i = 0; i < count; i++) {
      const key = `${positions[i * 3].toFixed(4)},${positions[i * 3 + 1].toFixed(4)},${positions[i * 3 + 2].toFixed(4)}`
      if (set.has(key)) {
        cols[i * 3] = 0.35
        cols[i * 3 + 1] = 0.85
        cols[i * 3 + 2] = 0.55
      } else {
        cols[i * 3] = 0.45
        cols[i * 3 + 1] = 0.48
        cols[i * 3 + 2] = 0.52
      }
    }
    points.geometry.attributes.color.needsUpdate = true
  }

  function refresh(extra = '') {
    const inCoarse = countPointsInBox(THREE, positions, coarse)
    const inResult = result.visible ? countPointsInBox(THREE, positions, result) : 0
    out.textContent =
      (extra ? extra + '\n\n' : '') +
      `整车点数     ${count}\n` +
      `粗框内 subpc ${inCoarse}  ← 只有这些进算法\n` +
      (result.visible
        ? `结果框内点   ${inResult}\n` +
          `结果 yaw     ${((result.rotation.y * 180) / Math.PI).toFixed(1)}°\n` +
          `结果 scale.xz ${result.scale.x.toFixed(2)} × ${result.scale.z.toFixed(2)}\n`
        : `结果框       （尚未拟合）\n`) +
      `真实车 yaw   ${((trueYaw * 180) / Math.PI).toFixed(1)}° · 尺寸 ${carLen}×${carWid}`
  }

  function runAI() {
    const { subpc, count: subN } = extractSubPc(THREE, positions, coarse)
    if (subN < 10) {
      refresh('✗ 粗框内点太少，先放大粗框')
      return
    }
    paintSubPc(subpc)
    const headAngle = coarse.rotation.y
    const fit = bestBoundingBoxLikeXtreme1(subpc, headAngle)
    if (!fit) {
      refresh('✗ 拟合失败')
      return
    }
    applyFitResult(result, fit)
    const outsideStill = count - subN
    refresh(
      `✓ AI 贴合完成（同 Xtreme1 链路）\n` +
        `subpc ${subN} 点 · 框外丢弃 ${outsideStill} 点（头尾回不来）\n` +
        `loss ${fit.loss.toFixed(4)}\n` +
        `绿框长 ${fit.scale.x.toFixed(2)}（整车长 ${carLen}，粗框切短则绿框也短）`,
    )
  }

  const row = document.createElement('div')
  row.className = 'btn-row'
  const btnAI = document.createElement('button')
  btnAI.type = 'button'
  btnAI.textContent = 'AI 贴合'
  btnAI.classList.add('active')
  btnAI.addEventListener('click', runAI)

  const btnCut = document.createElement('button')
  btnCut.type = 'button'
  btnCut.textContent = '粗框=切中段'
  btnCut.addEventListener('click', () => {
    coarse.position.set(0, 0.7, 0)
    coarse.rotation.y = trueYaw
    coarse.scale.set(3.0, 2.0, 2.4)
    result.visible = false
    refresh('粗框只罩中段 ~3m')
  })

  const btnFull = document.createElement('button')
  btnFull.type = 'button'
  btnFull.textContent = '粗框=整车'
  btnFull.addEventListener('click', () => {
    coarse.position.set(0, 0.7, 0)
    coarse.rotation.y = trueYaw
    coarse.scale.set(5.5, 2.0, 2.4)
    result.visible = false
    refresh('粗框罩住整车 → 再贴合会接近 5×2')
  })

  row.append(btnAI, btnCut, btnFull)
  ui.appendChild(row)

  addSlider(ui, {
    label: '粗框长度 scale.x',
    min: 1.5,
    max: 7,
    step: 0.1,
    value: coarse.scale.x,
    onChange: (v) => {
      coarse.scale.x = v
      result.visible = false
      refresh()
    },
  })
  addSlider(ui, {
    label: '粗框宽度 scale.z',
    min: 1,
    max: 5,
    step: 0.1,
    value: coarse.scale.z,
    onChange: (v) => {
      coarse.scale.z = v
      result.visible = false
      refresh()
    },
  })
  addSlider(ui, {
    label: '粗框 yaw°',
    min: -20,
    max: 80,
    step: 1,
    value: (coarse.rotation.y * 180) / Math.PI,
    onChange: (v) => {
      coarse.rotation.y = (v * Math.PI) / 180
      result.visible = false
      refresh()
    },
  })

  refresh('橙粗框默认切中段 → 点 AI 贴合，看绿框是否短于整车')
  start()
}
