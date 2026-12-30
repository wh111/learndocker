/**
 * 2D Canvas 矩形框标注
 *
 * 坐标约定（重要）：
 *   · 存盘用「图片像素坐标」：左上角 (x,y)，宽高 (w,h)
 *   · 画布上还有 view 变换：scale + offset，用于缩放/平移
 *   · 鼠标 screen → canvas → image：除以 scale 再减 offset
 */

const canvas = document.getElementById('canvas')
const ctx = canvas.getContext('2d')
const fileInput = document.getElementById('fileInput')
const btnDelete = document.getElementById('btnDelete')
const btnClear = document.getElementById('btnClear')
const btnExport = document.getElementById('btnExport')
const boxListEl = document.getElementById('boxList')
const jsonPreviewEl = document.getElementById('jsonPreview')

/** @type {HTMLImageElement | null} */
let image = null
/** @type {{ id: number, x: number, y: number, w: number, h: number }[]} */
let boxes = []
let nextId = 1
let selectedId = null

// 视图：把图片画在 canvas 上时的缩放与偏移（image 空间 → canvas 像素）
let view = { scale: 1, offsetX: 0, offsetY: 0 }

// 拖拽画框
let drawing = false
let drawStart = null // image 坐标
let drawCurrent = null

// 空格 + 拖 = 平移
let spaceDown = false
let panning = false
let panStart = null
let viewStart = null

function createDefaultImage() {
  const w = 960
  const h = 540
  const off = document.createElement('canvas')
  off.width = w
  off.height = h
  const g = off.getContext('2d')
  for (let y = 0; y < h; y += 40) {
    for (let x = 0; x < w; x += 40) {
      g.fillStyle = (x / 40 + y / 40) % 2 ? '#2a3344' : '#1e2633'
      g.fillRect(x, y, 40, 40)
    }
  }
  g.fillStyle = '#58a6ff'
  g.font = 'bold 28px system-ui'
  g.fillText('Canvas 2D BBox Demo', 40, 80)
  g.fillStyle = '#8b949e'
  g.font = '16px system-ui'
  g.fillText('拖拽画矩形 · 或上传自己的图片', 40, 120)

  const img = new Image()
  img.src = off.toDataURL('image/png')
  img.onload = () => {
    image = img
    fitImageToView()
    boxes = []
    selectedId = null
    redraw()
    updateUI()
  }
}

function resizeCanvas() {
  const wrap = canvas.parentElement
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = Math.floor(wrap.clientWidth * dpr)
  canvas.height = Math.floor(wrap.clientHeight * dpr)
  redraw()
}

function fitImageToView() {
  if (!image) return
  const pad = 24
  const cw = canvas.width
  const ch = canvas.height
  const sx = (cw - pad * 2) / image.width
  const sy = (ch - pad * 2) / image.height
  view.scale = Math.min(sx, sy, 1)
  view.offsetX = (cw - image.width * view.scale) / 2
  view.offsetY = (ch - image.height * view.scale) / 2
}

/** 屏幕坐标 → 图片像素坐标 */
function screenToImage(clientX, clientY) {
  const rect = canvas.getBoundingClientRect()
  const dpr = canvas.width / rect.width
  const cx = (clientX - rect.left) * dpr
  const cy = (clientY - rect.top) * dpr
  return {
    x: (cx - view.offsetX) / view.scale,
    y: (cy - view.offsetY) / view.scale,
  }
}

function normalizeRect(x0, y0, x1, y1) {
  const x = Math.min(x0, x1)
  const y = Math.min(y0, y1)
  const w = Math.abs(x1 - x0)
  const h = Math.abs(y1 - y0)
  return { x, y, w, h }
}

function clampToImage(rect) {
  if (!image) return rect
  const x = Math.max(0, Math.min(rect.x, image.width))
  const y = Math.max(0, Math.min(rect.y, image.height))
  const x2 = Math.max(0, Math.min(rect.x + rect.w, image.width))
  const y2 = Math.max(0, Math.min(rect.y + rect.h, image.height))
  return { x, y, w: x2 - x, h: y2 - y }
}

function hitTest(imgX, imgY) {
  for (let i = boxes.length - 1; i >= 0; i--) {
    const b = boxes[i]
    if (imgX >= b.x && imgX <= b.x + b.w && imgY >= b.y && imgY <= b.y + b.h) {
      return b.id
    }
  }
  return null
}

function exportData() {
  return {
    imageWidth: image?.width ?? 0,
    imageHeight: image?.height ?? 0,
    boxes: boxes.map(({ id, x, y, w, h }) => ({
      id,
      x: Math.round(x * 100) / 100,
      y: Math.round(y * 100) / 100,
      w: Math.round(w * 100) / 100,
      h: Math.round(h * 100) / 100,
    })),
  }
}

function updateUI() {
  btnDelete.disabled = selectedId == null
  boxListEl.innerHTML = ''
  for (const b of boxes) {
    const li = document.createElement('li')
    li.textContent = `#${b.id}  x:${b.x.toFixed(0)} y:${b.y.toFixed(0)}  ${b.w.toFixed(0)}×${b.h.toFixed(0)}`
    li.className = b.id === selectedId ? 'selected' : ''
    li.onclick = () => {
      selectedId = b.id
      redraw()
      updateUI()
    }
    boxListEl.appendChild(li)
  }
  jsonPreviewEl.textContent = JSON.stringify(exportData(), null, 2)
}

function drawBox(b, style) {
  const x = view.offsetX + b.x * view.scale
  const y = view.offsetY + b.y * view.scale
  const w = b.w * view.scale
  const h = b.h * view.scale
  ctx.strokeStyle = style.stroke
  ctx.lineWidth = style.lineWidth
  ctx.strokeRect(x, y, w, h)
  if (style.fill) {
    ctx.fillStyle = style.fill
    ctx.fillRect(x, y, w, h)
  }
  if (style.label) {
    ctx.font = `${12 * (window.devicePixelRatio || 1)}px system-ui`
    ctx.fillStyle = style.stroke
    ctx.fillText(style.label, x + 4, y - 4 > 14 ? y - 4 : y + 14)
  }
}

function redraw() {
  const cw = canvas.width
  const ch = canvas.height
  ctx.clearRect(0, 0, cw, ch)
  ctx.fillStyle = '#0d1117'
  ctx.fillRect(0, 0, cw, ch)

  if (!image) return

  ctx.drawImage(
    image,
    view.offsetX,
    view.offsetY,
    image.width * view.scale,
    image.height * view.scale,
  )

  for (const b of boxes) {
    const selected = b.id === selectedId
    drawBox(b, {
      stroke: selected ? '#58a6ff' : '#3fb950',
      lineWidth: selected ? 3 : 2,
      fill: selected ? 'rgba(88,166,255,0.08)' : 'rgba(63,185,80,0.06)',
      label: `#${b.id}`,
    })
  }

  if (drawing && drawStart && drawCurrent) {
    const r = clampToImage(normalizeRect(drawStart.x, drawStart.y, drawCurrent.x, drawCurrent.y))
    if (r.w > 2 && r.h > 2) {
      drawBox(r, { stroke: '#f0883e', lineWidth: 2, fill: 'rgba(240,136,62,0.12)', label: 'new' })
    }
  }
}

function loadImageFromFile(file) {
  const url = URL.createObjectURL(file)
  const img = new Image()
  img.onload = () => {
    URL.revokeObjectURL(url)
    image = img
    fitImageToView()
    boxes = []
    selectedId = null
    nextId = 1
    redraw()
    updateUI()
  }
  img.src = url
}

canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId)
  const p = screenToImage(e.clientX, e.clientY)

  if (spaceDown) {
    panning = true
    panStart = { x: e.clientX, y: e.clientY }
    viewStart = { ...view }
    canvas.classList.add('panning')
    return
  }

  const hit = hitTest(p.x, p.y)
  if (hit != null) {
    selectedId = hit
    redraw()
    updateUI()
    return
  }

  selectedId = null
  drawing = true
  drawStart = { ...p }
  drawCurrent = { ...p }
  updateUI()
  redraw()
})

canvas.addEventListener('pointermove', (e) => {
  if (panning && panStart && viewStart) {
    const rect = canvas.getBoundingClientRect()
    const dpr = canvas.width / rect.width
    view.offsetX = viewStart.offsetX + (e.clientX - panStart.x) * dpr
    view.offsetY = viewStart.offsetY + (e.clientY - panStart.y) * dpr
    redraw()
    return
  }
  if (!drawing) return
  drawCurrent = screenToImage(e.clientX, e.clientY)
  redraw()
})

canvas.addEventListener('pointerup', (e) => {
  if (panning) {
    panning = false
    panStart = null
    viewStart = null
    canvas.classList.remove('panning')
    return
  }
  if (!drawing || !drawStart || !drawCurrent) return
  drawing = false
  const r = clampToImage(normalizeRect(drawStart.x, drawStart.y, drawCurrent.x, drawCurrent.y))
  drawStart = null
  drawCurrent = null
  if (r.w > 4 && r.h > 4) {
    boxes.push({ id: nextId++, ...r })
    selectedId = boxes[boxes.length - 1].id
  }
  redraw()
  updateUI()
})

canvas.addEventListener('wheel', (e) => {
  e.preventDefault()
  const before = screenToImage(e.clientX, e.clientY)
  const factor = e.deltaY > 0 ? 0.9 : 1.1
  view.scale = Math.max(0.05, Math.min(20, view.scale * factor))
  const rect = canvas.getBoundingClientRect()
  const dpr = canvas.width / rect.width
  const cx = (e.clientX - rect.left) * dpr
  const cy = (e.clientY - rect.top) * dpr
  view.offsetX = cx - before.x * view.scale
  view.offsetY = cy - before.y * view.scale
  redraw()
}, { passive: false })

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    spaceDown = true
    e.preventDefault()
  }
  if (e.code === 'Delete' || e.code === 'Backspace') {
    if (selectedId != null) {
      boxes = boxes.filter((b) => b.id !== selectedId)
      selectedId = null
      redraw()
      updateUI()
    }
  }
})

window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') spaceDown = false
})

fileInput.addEventListener('change', () => {
  const f = fileInput.files?.[0]
  if (f) loadImageFromFile(f)
  fileInput.value = ''
})

btnDelete.addEventListener('click', () => {
  if (selectedId == null) return
  boxes = boxes.filter((b) => b.id !== selectedId)
  selectedId = null
  redraw()
  updateUI()
})

btnClear.addEventListener('click', () => {
  boxes = []
  selectedId = null
  redraw()
  updateUI()
})

btnExport.addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(exportData(), null, 2)], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'bboxes.json'
  a.click()
  URL.revokeObjectURL(a.href)
})

window.addEventListener('resize', () => {
  resizeCanvas()
  fitImageToView()
  redraw()
})

resizeCanvas()
createDefaultImage()
