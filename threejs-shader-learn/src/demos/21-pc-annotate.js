/**
 * Demo 21 — 点云 3D 框标注（仿 SUSTechPOINTS / 3D-BAT 交互）
 *
 * 开源参考：
 *   · https://github.com/naurril/SUSTechPOINTS  （俯视/侧视/前视拖边改框）
 *   · https://github.com/walzimmer/3d-bat       （主视图 + Masterview）
 *
 * 本课精简实现：
 *   主透视 + 右栏俯视/侧视/前视（Scissor 分屏）
 *   在【俯视图】里：拖中心移动、拖边改长宽、Q/E 旋转
 *   WASD 微移；改类别；右键新建
 */

import { addSlider } from '../createScene.js'

export const meta = {
  id: '21-pc-annotate',
  title: '21 · 点云框标注',
  stage: '阶段5',
  desc: '仿 SUSTechPOINTS：多视图 + 俯视拖边改尺寸/移动/旋转。',
  qa: [
    {
      q: '真实标注工具交互长什么样？',
      a: 'SUSTechPOINTS/3D-BAT：主视角 + 俯视/侧视/前视；在正交视图拖边改尺寸、拖中心平移、快捷键旋转。',
    },
    {
      q: '和 TransformControls 差别？',
      a: '标注更常用正交子视图拖边；Gizmo 偏通用三维编辑。本课按标注工具做俯视拖边。',
    },
  ],
}

const CATEGORIES = [
  { id: 'Pedestrian', label: '行人', color: 0x80ed99, size: [0.6, 1.7, 0.5] },
  { id: 'Car', label: '车辆', color: 0x4cc9f0, size: [4.5, 1.5, 1.9] },
  { id: 'Cyclist', label: '骑行', color: 0xffd166, size: [1.8, 1.5, 0.8] },
  { id: 'Other', label: '其他', color: 0xff6b6b, size: [1.2, 1.2, 1.2] },
]

const MAX_BOX = 16
const POINT_COUNT = 5000
const EDGE_PX = 10 // 边缘命中像素阈值（俯视）

function el(tag, css, text) {
  const n = document.createElement(tag)
  if (css) n.style.cssText = css
  if (text != null) n.textContent = text
  return n
}

export function create(host, ui) {
  const { THREE, scene, camera, renderer, controls, addDefaultLights, start, setRender, setOnResize } =
    host
  addDefaultLights()
  scene.background = new THREE.Color(0x0a0e18)
  scene.add(new THREE.GridHelper(40, 40, 0x243044, 0x152033))

  // —— 点云 ——
  const pos = new Float32Array(POINT_COUNT * 3)
  const cols = new Float32Array(POINT_COUNT * 3)
  const col = new THREE.Color()
  for (let i = 0; i < POINT_COUNT; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 30
    pos[i * 3 + 1] = Math.random() < 0.88 ? Math.random() * 0.12 : Math.random() * 2
    pos[i * 3 + 2] = (Math.random() - 0.5) * 30
    col.setHSL(0.55, 0.25, 0.35 + Math.random() * 0.35)
    cols[i * 3] = col.r
    cols[i * 3 + 1] = col.g
    cols[i * 3 + 2] = col.b
  }
  const pcGeo = new THREE.BufferGeometry()
  pcGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  pcGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3))
  const pointsMat = new THREE.PointsMaterial({ size: 0.09, vertexColors: true, sizeAttenuation: true })
  scene.add(new THREE.Points(pcGeo, pointsMat))

  /**
   * 标注数据（真工具也是先有数据结构，再同步到渲染）
   * l=长(x) w=宽(z) h=高(y) yaw=绕 Y
   */
  /** @type {{cat:number,x:number,y:number,z:number,yaw:number,l:number,w:number,h:number,alive:boolean}[]} */
  const data = []

  const boxGeo = new THREE.BoxGeometry(1, 1, 1)
  const boxes = new THREE.InstancedMesh(
    boxGeo,
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
    }),
    MAX_BOX,
  )
  boxes.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  scene.add(boxes)

  const edgeGroup = new THREE.Group()
  scene.add(edgeGroup)
  /** @type {(THREE.LineSegments|null)[]} */
  const edgeLines = Array(MAX_BOX).fill(null)

  const dummy = new THREE.Object3D()
  const tmpC = new THREE.Color()
  const _m = new THREE.Matrix4()

  function ensureEdge(i) {
    if (edgeLines[i]) return edgeLines[i]
    const eg = new THREE.EdgesGeometry(boxGeo)
    const line = new THREE.LineSegments(
      eg,
      new THREE.LineBasicMaterial({ color: 0xffffff, linewidth: 1 }),
    )
    edgeGroup.add(line)
    edgeLines[i] = line
    return line
  }

  function syncRender() {
    for (let i = 0; i < MAX_BOX; i++) {
      const b = data[i]
      if (!b || !b.alive) {
        dummy.position.set(0, -999, 0)
        dummy.scale.set(0, 0, 0)
        dummy.rotation.set(0, 0, 0)
        dummy.updateMatrix()
        boxes.setMatrixAt(i, dummy.matrix)
        if (edgeLines[i]) edgeLines[i].visible = false
        continue
      }
      dummy.position.set(b.x, b.y, b.z)
      dummy.rotation.set(0, b.yaw, 0)
      dummy.scale.set(b.l, b.h, b.w)
      dummy.updateMatrix()
      boxes.setMatrixAt(i, dummy.matrix)
      tmpC.setHex(CATEGORIES[b.cat].color)
      boxes.setColorAt(i, tmpC)

      const line = ensureEdge(i)
      line.visible = true
      line.position.copy(dummy.position)
      line.rotation.copy(dummy.rotation)
      line.scale.copy(dummy.scale)
      line.material.color.setHex(i === selected ? 0xffffff : CATEGORIES[b.cat].color)
    }
    boxes.instanceMatrix.needsUpdate = true
    if (boxes.instanceColor) boxes.instanceColor.needsUpdate = true
    refreshList()
    refreshStatus()
    focusOrthoOnSelected()
  }

  function addBox(cat, x, z) {
    let slot = data.findIndex((b) => b && !b.alive)
    if (slot < 0) {
      if (data.length >= MAX_BOX) {
        status.textContent = '框数量已满'
        return -1
      }
      slot = data.length
      data.push(null)
    }
    const c = CATEGORIES[cat]
    data[slot] = {
      cat,
      x,
      y: c.size[1] * 0.5,
      z,
      yaw: 0,
      l: c.size[0],
      w: c.size[2],
      h: c.size[1],
      alive: true,
    }
    return slot
  }

  // 初始几个框（像一帧里已有标注）
  ;[
    [1, 0, 0],
    [0, 4, 2],
    [1, -5, 3],
    [2, 3, -4],
    [0, -3, -5],
    [3, 6, -2],
  ].forEach(([cat, x, z]) => addBox(cat, x, z))

  let selected = -1

  // —— 三正交相机（仿 Masterview）——
  const topCam = new THREE.OrthographicCamera(-8, 8, 8, -8, 0.1, 200)
  topCam.up.set(0, 0, -1)
  topCam.position.set(0, 40, 0)
  topCam.lookAt(0, 0, 0)

  const sideCam = new THREE.OrthographicCamera(-8, 8, 8, -8, 0.1, 200)
  sideCam.position.set(40, 1, 0)
  sideCam.lookAt(0, 1, 0)

  const frontCam = new THREE.OrthographicCamera(-8, 8, 8, -8, 0.1, 200)
  frontCam.position.set(0, 1, 40)
  frontCam.lookAt(0, 1, 0)

  function focusOrthoOnSelected() {
    const b = data[selected]
    const cx = b && b.alive ? b.x : 0
    const cy = b && b.alive ? b.y : 1
    const cz = b && b.alive ? b.z : 0
    const span = b && b.alive ? Math.max(b.l, b.w, b.h, 3) * 1.8 : 10

    topCam.position.set(cx, 40, cz)
    topCam.lookAt(cx, 0, cz)
    topCam.left = -span
    topCam.right = span
    topCam.top = span
    topCam.bottom = -span
    topCam.updateProjectionMatrix()

    sideCam.position.set(cx + 40, cy, cz)
    sideCam.lookAt(cx, cy, cz)
    sideCam.left = -span
    sideCam.right = span
    sideCam.top = span
    sideCam.bottom = -span
    sideCam.updateProjectionMatrix()

    frontCam.position.set(cx, cy, cz + 40)
    frontCam.lookAt(cx, cy, cz)
    frontCam.left = -span
    frontCam.right = span
    frontCam.top = span
    frontCam.bottom = -span
    frontCam.updateProjectionMatrix()
  }

  // 分屏布局（CSS 像素）
  let layout = { main: null, top: null, side: null, front: null }

  function computeLayout(cssW, cssH) {
    const sideW = Math.floor(cssW * 0.28)
    const mainW = cssW - sideW
    const third = Math.floor(cssH / 3)
    layout = {
      main: { x: 0, y: 0, w: mainW, h: cssH },
      top: { x: mainW, y: 0, w: sideW, h: third },
      side: { x: mainW, y: third, w: sideW, h: third },
      front: { x: mainW, y: third * 2, w: sideW, h: cssH - third * 2 },
    }
  }
  computeLayout(host.renderer.domElement.clientWidth, host.renderer.domElement.clientHeight)

  // 标签条（告诉你三视图是什么）
  const labels = el(
    'div',
    'position:absolute;right:0;top:0;width:28%;height:100%;pointer-events:none;z-index:4;font-size:11px;color:#9aa8c7',
  )
  ;['俯视 TOP（主编辑）', '侧视 SIDE', '前视 FRONT'].forEach((t, i) => {
    const p = el(
      'div',
      `position:absolute;left:6px;top:${i * 33.33}%;padding:4px 6px;background:rgba(0,0,0,0.35)`,
      t,
    )
    labels.appendChild(p)
  })
  const container = renderer.domElement.parentElement
  container.style.position = 'relative'
  container.appendChild(labels)

  // —— UI ——
  const status = el('p', 'margin:0 0 6px;color:#e8eefc;font-size:0.88rem')
  ui.appendChild(status)
  ui.appendChild(
    el(
      'p',
      'margin:0 0 8px;color:#9aa8c7;font-size:0.8rem',
      '仿 SUSTechPOINTS：在右侧【俯视】拖框中心=移动，拖边=改尺寸；Q/E 旋转；WASD 微移。',
    ),
  )

  const catRow = el('div', 'display:flex;flex-wrap:wrap;gap:6px;margin:0 0 8px')
  CATEGORIES.forEach((c, i) => {
    const b = el(
      'button',
      `border:1px solid #243154;background:#121a2f;color:#e8eefc;padding:6px 10px;border-radius:8px;cursor:pointer;border-left:3px solid #${c.color.toString(16).padStart(6, '0')}`,
      c.label,
    )
    b.type = 'button'
    b.addEventListener('click', () => {
      if (selected < 0) {
        status.textContent = '先选中一个框，再改类别'
        return
      }
      const box = data[selected]
      box.cat = i
      box.l = CATEGORIES[i].size[0]
      box.h = CATEGORIES[i].size[1]
      box.w = CATEGORIES[i].size[2]
      box.y = box.h * 0.5
      syncRender()
    })
    catRow.appendChild(b)
  })
  ui.appendChild(catRow)

  const listTitle = el('div', 'color:#9aa8c7;font-size:0.8rem;margin:4px 0', '对象列表')
  const listEl = el('div', 'max-height:140px;overflow:auto;border:1px solid #243154;border-radius:8px;padding:4px')
  ui.appendChild(listTitle)
  ui.appendChild(listEl)

  function refreshList() {
    listEl.innerHTML = ''
    data.forEach((b, i) => {
      if (!b || !b.alive) return
      const row = el(
        'div',
        `padding:4px 6px;cursor:pointer;border-radius:4px;font-size:0.82rem;${
          i === selected ? 'background:rgba(76,201,240,0.2)' : ''
        }`,
        `#${i} ${CATEGORIES[b.cat].label}`,
      )
      row.addEventListener('click', () => {
        selected = i
        syncRender()
      })
      listEl.appendChild(row)
    })
  }

  function refreshStatus() {
    if (selected < 0) {
      status.textContent = '单击框选中 · 右键空白处新建 · 俯视图拖边/拖中心编辑'
      return
    }
    const b = data[selected]
    status.textContent = `编辑 #${selected} ${CATEGORIES[b.cat].label}  L${b.l.toFixed(2)} W${b.w.toFixed(2)} H${b.h.toFixed(2)} yaw=${((b.yaw * 180) / Math.PI).toFixed(0)}°`
  }

  addSlider(ui, {
    label: '点大小',
    min: 0.04,
    max: 0.2,
    step: 0.01,
    value: 0.09,
    onChange: (v) => {
      pointsMat.size = v
    },
  })

  const tip = el(
    'p',
    'margin:8px 0 0;color:#9aa8c7;font-size:0.8rem',
    '快捷键：WASD 移框 · Q/E 旋转 · Delete 删除 · Esc 取消 · 1/2 上一个/下一个框',
  )
  ui.appendChild(tip)

  // —— 坐标换算：屏幕 → 俯视世界 XZ ——
  const ndc = new THREE.Vector2()
  const unproj = new THREE.Vector3()

  function cssToView(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect()
    const x = clientX - rect.left
    const y = clientY - rect.top
    for (const name of ['main', 'top', 'side', 'front']) {
      const r = layout[name]
      if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) {
        return { name, localX: x - r.x, localY: y - r.y, rect: r }
      }
    }
    return null
  }

  function topViewToWorld(localX, localY, rect) {
    // ortho NDC
    const ndcX = (localX / rect.w) * 2 - 1
    const ndcY = -(localY / rect.h) * 2 + 1
    unproj.set(ndcX, ndcY, 0).unproject(topCam)
    return { x: unproj.x, z: unproj.z }
  }

  function worldToLocalBox(wx, wz, b) {
    const dx = wx - b.x
    const dz = wz - b.z
    const c = Math.cos(-b.yaw)
    const s = Math.sin(-b.yaw)
    return { lx: dx * c - dz * s, lz: dx * s + dz * c }
  }

  function pickBoxAtTop(wx, wz) {
    let best = -1
    let bestD = Infinity
    for (let i = 0; i < data.length; i++) {
      const b = data[i]
      if (!b || !b.alive) continue
      const { lx, lz } = worldToLocalBox(wx, wz, b)
      if (Math.abs(lx) <= b.l * 0.5 && Math.abs(lz) <= b.w * 0.5) {
        const d = lx * lx + lz * lz
        if (d < bestD) {
          bestD = d
          best = i
        }
      }
    }
    return best
  }

  /** 俯视边缘：返回 'l'|'r'|'t'|'b'|'move'|null */
  function hitTopHandle(wx, wz, b, rect) {
    const { lx, lz } = worldToLocalBox(wx, wz, b)
    const halfL = b.l * 0.5
    const halfW = b.w * 0.5
    // 世界单位阈值 ≈ 像素换算
    const worldPerPx = ((topCam.right - topCam.left) / rect.w)
    const m = EDGE_PX * worldPerPx
    const inside = Math.abs(lx) <= halfL + m && Math.abs(lz) <= halfW + m
    if (!inside) return null
    const nearL = Math.abs(lx + halfL) < m
    const nearR = Math.abs(lx - halfL) < m
    const nearB = Math.abs(lz + halfW) < m
    const nearT = Math.abs(lz - halfW) < m
    if (nearL) return 'edgeL'
    if (nearR) return 'edgeR'
    if (nearB) return 'edgeB'
    if (nearT) return 'edgeT'
    if (Math.abs(lx) <= halfL && Math.abs(lz) <= halfW) return 'move'
    return null
  }

  // 主视图拾取
  const raycaster = new THREE.Raycaster()
  const pointer = new THREE.Vector2()

  let drag = null // { mode, start, boxSnapshot }

  function onPointerDown(e) {
    if (e.button === 2) {
      // 右键：在俯视或主视图空白处新建
      e.preventDefault()
      const view = cssToView(e.clientX, e.clientY)
      if (!view) return
      let x = 0
      let z = 0
      if (view.name === 'top') {
        const w = topViewToWorld(view.localX, view.localY, view.rect)
        x = w.x
        z = w.z
      } else if (view.name === 'main') {
        const rect = renderer.domElement.getBoundingClientRect()
        pointer.x = ((e.clientX - rect.left - layout.main.x) / layout.main.w) * 2 - 1
        pointer.y = -((e.clientY - rect.top - layout.main.y) / layout.main.h) * 2 + 1
        raycaster.setFromCamera(pointer, camera)
        const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
        const hit = new THREE.Vector3()
        raycaster.ray.intersectPlane(plane, hit)
        if (hit) {
          x = hit.x
          z = hit.z
        }
      } else return
      const id = addBox(1, x, z)
      if (id >= 0) {
        selected = id
        syncRender()
      }
      return
    }

    if (e.button !== 0) return
    const view = cssToView(e.clientX, e.clientY)
    if (!view) return

    if (view.name === 'top') {
      controls.enabled = false
      const wpos = topViewToWorld(view.localX, view.localY, view.rect)
      if (selected >= 0 && data[selected]?.alive) {
        const handle = hitTopHandle(wpos.x, wpos.z, data[selected], view.rect)
        if (handle) {
          drag = {
            view: 'top',
            mode: handle,
            start: wpos,
            snap: { ...data[selected] },
          }
          return
        }
      }
      const id = pickBoxAtTop(wpos.x, wpos.z)
      selected = id
      syncRender()
      if (id >= 0) {
        drag = {
          view: 'top',
          mode: 'move',
          start: wpos,
          snap: { ...data[id] },
        }
      }
      return
    }

    if (view.name === 'main') {
      controls.enabled = true
      const rect = renderer.domElement.getBoundingClientRect()
      pointer.x = ((e.clientX - rect.left - layout.main.x) / layout.main.w) * 2 - 1
      pointer.y = -((e.clientY - rect.top - layout.main.y) / layout.main.h) * 2 + 1
      // 临时改 camera aspect 匹配主视图再拾取
      const bakAsp = camera.aspect
      camera.aspect = layout.main.w / layout.main.h
      camera.updateProjectionMatrix()
      raycaster.setFromCamera(pointer, camera)
      camera.aspect = bakAsp
      camera.updateProjectionMatrix()

      const hits = raycaster.intersectObject(boxes, false)
      const hit = hits.find((h) => h.instanceId != null && data[h.instanceId]?.alive)
      selected = hit ? hit.instanceId : -1
      syncRender()
    } else {
      // side/front：仅选中，编辑以俯视为主
      controls.enabled = false
    }
  }

  function onPointerMove(e) {
    const view = cssToView(e.clientX, e.clientY)
    controls.enabled = !!(view && view.name === 'main' && !drag)

    if (!drag || drag.view !== 'top' || selected < 0) return
    const v = cssToView(e.clientX, e.clientY)
    if (!v || v.name !== 'top') return
    const wpos = topViewToWorld(v.localX, v.localY, v.rect)
    const b = data[selected]
    const s = drag.snap
    const dx = wpos.x - drag.start.x
    const dz = wpos.z - drag.start.z

    if (drag.mode === 'move') {
      b.x = s.x + dx
      b.z = s.z + dz
    } else {
      // 在 box 局部系里改边
      const c = Math.cos(-s.yaw)
      const sn = Math.sin(-s.yaw)
      const localDx = dx * c - dz * sn
      const localDz = dx * sn + dz * c
      let l = s.l
      let w = s.w
      let lx = 0
      let lz = 0
      if (drag.mode === 'edgeR') {
        l = Math.max(0.3, s.l + localDx)
        lx = (l - s.l) * 0.5
      } else if (drag.mode === 'edgeL') {
        l = Math.max(0.3, s.l - localDx)
        lx = -(l - s.l) * 0.5
      } else if (drag.mode === 'edgeT') {
        w = Math.max(0.3, s.w + localDz)
        lz = (w - s.w) * 0.5
      } else if (drag.mode === 'edgeB') {
        w = Math.max(0.3, s.w - localDz)
        lz = -(w - s.w) * 0.5
      }
      const c2 = Math.cos(s.yaw)
      const s2 = Math.sin(s.yaw)
      b.l = l
      b.w = w
      b.x = s.x + lx * c2 + lz * s2
      b.z = s.z - lx * s2 + lz * c2
    }
    syncRender()
  }

  function onPointerUp() {
    drag = null
  }

  function onKey(e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return
    const k = e.key.toLowerCase()
    if (k === 'escape') {
      selected = -1
      syncRender()
      return
    }
    if (k === '1') {
      // 上一个
      const ids = data.map((b, i) => (b?.alive ? i : -1)).filter((i) => i >= 0)
      if (!ids.length) return
      const idx = ids.indexOf(selected)
      selected = ids[(idx - 1 + ids.length) % ids.length]
      syncRender()
      return
    }
    if (k === '2') {
      const ids = data.map((b, i) => (b?.alive ? i : -1)).filter((i) => i >= 0)
      if (!ids.length) return
      const idx = ids.indexOf(selected)
      selected = ids[(idx + 1) % ids.length]
      syncRender()
      return
    }
    if (selected < 0 || !data[selected]?.alive) return
    const b = data[selected]
    const step = e.shiftKey ? 0.5 : 0.15
    const c = Math.cos(b.yaw)
    const s = Math.sin(b.yaw)
    if (k === 'w') {
      b.x += step * s
      b.z += step * c
    } else if (k === 's') {
      b.x -= step * s
      b.z -= step * c
    } else if (k === 'a') {
      b.x -= step * c
      b.z += step * s
    } else if (k === 'd') {
      b.x += step * c
      b.z -= step * s
    } else if (k === 'q') b.yaw += 0.08
    else if (k === 'e') b.yaw -= 0.08
    else if (k === 'g') b.yaw += Math.PI
    else if (k === 'delete' || k === 'backspace') {
      e.preventDefault()
      b.alive = false
      selected = -1
    } else return
    syncRender()
  }

  renderer.domElement.addEventListener('pointerdown', onPointerDown)
  window.addEventListener('pointermove', onPointerMove)
  window.addEventListener('pointerup', onPointerUp)
  window.addEventListener('keydown', onKey)
  renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault())

  // —— 分屏渲染 ——
  function renderViews() {
    const canvas = renderer.domElement
    const pw = canvas.width
    const ph = canvas.height
    const cssW = canvas.clientWidth
    const cssH = canvas.clientHeight
    const sx = pw / cssW
    const sy = ph / cssH

    const draw = (region, cam, clearColor) => {
      const x = Math.floor(region.x * sx)
      const y = Math.floor((cssH - region.y - region.h) * sy) // WebGL Y 上
      const w = Math.floor(region.w * sx)
      const h = Math.floor(region.h * sy)
      renderer.setViewport(x, y, w, h)
      renderer.setScissor(x, y, w, h)
      renderer.setScissorTest(true)
      renderer.setClearColor(clearColor)
      renderer.clear(true, true, true)
      const asp = region.w / region.h
      if (cam.isPerspectiveCamera) {
        cam.aspect = asp
        cam.updateProjectionMatrix()
      }
      renderer.render(scene, cam)
    }

    draw(layout.main, camera, 0x0a0e18)
    draw(layout.top, topCam, 0x0c121c)
    draw(layout.side, sideCam, 0x0c121c)
    draw(layout.front, frontCam, 0x0c121c)
    renderer.setScissorTest(false)
  }

  setOnResize((w, h) => {
    computeLayout(w, h)
    labels.style.width = '28%'
  })

  setRender(renderViews)

  host.camera.position.set(14, 10, 14)
  host.controls.target.set(0, 0.5, 0)
  controls.enablePan = true

  syncRender()

  host._extraCleanup = () => {
    renderer.domElement.removeEventListener('pointerdown', onPointerDown)
    window.removeEventListener('pointermove', onPointerMove)
    window.removeEventListener('pointerup', onPointerUp)
    window.removeEventListener('keydown', onKey)
    labels.remove()
    renderer.setScissorTest(false)
    controls.enabled = true
  }

  start(() => {})
}
