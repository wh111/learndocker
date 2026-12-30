/**
 * PixiJS GPU 2D 矩形框标注
 *
 * 坐标：存盘用图片像素 (x,y,w,h)；world 容器负责 scale + offset 平移缩放
 * 性能：savedGfx 批量 tessellate；拖拽只更新 previewGfx
 */

import { Application, Container, RendererType, Sprite, Texture } from 'pixi.js'
import { BoxLayer } from './boxLayer.js'

const stageWrap = document.getElementById('stageWrap')
const fileInput = document.getElementById('fileInput')
const btnDelete = document.getElementById('btnDelete')
const btnClear = document.getElementById('btnClear')
const btnExport = document.getElementById('btnExport')
const btnStress = document.getElementById('btnStress')
const rendererBadge = document.getElementById('rendererBadge')
const fpsBadge = document.getElementById('fpsBadge')
const boxListEl = document.getElementById('boxList')
const jsonPreviewEl = document.getElementById('jsonPreview')

/** @type {Application} */
let app
/** @type {Container} */
let world
/** @type {Sprite | null} */
let imageSprite = null
/** @type {BoxLayer} */
let boxLayer

/** @type {{ id: number, x: number, y: number, w: number, h: number }[]} */
let boxes = []
let nextId = 1
let selectedId = null

let imageWidth = 960
let imageHeight = 540

const view = { scale: 1, offsetX: 0, offsetY: 0 }

let drawing = false
/** @type {{ x: number, y: number } | null} */
let drawStart = null
/** @type {{ x: number, y: number } | null} */
let drawCurrent = null

let spaceDown = false
let panning = false
/** @type {{ x: number, y: number } | null} */
let panStart = null
/** @type {{ scale: number, offsetX: number, offsetY: number } | null} */
let viewStart = null

function normalizeRect(x0, y0, x1, y1) {
  const x = Math.min(x0, x1)
  const y = Math.min(y0, y1)
  return { x, y, w: Math.abs(x1 - x0), h: Math.abs(y1 - y0) }
}

function clampToImage(rect) {
  const x = Math.max(0, Math.min(rect.x, imageWidth))
  const y = Math.max(0, Math.min(rect.y, imageHeight))
  const x2 = Math.max(0, Math.min(rect.x + rect.w, imageWidth))
  const y2 = Math.max(0, Math.min(rect.y + rect.h, imageHeight))
  return { x, y, w: x2 - x, h: y2 - y }
}

function applyViewTransform() {
  world.scale.set(view.scale)
  world.position.set(view.offsetX, view.offsetY)
}

function fitImageToView() {
  const pad = 24
  const cw = app.renderer.width
  const ch = app.renderer.height
  const sx = (cw - pad * 2) / imageWidth
  const sy = (ch - pad * 2) / imageHeight
  view.scale = Math.min(sx, sy, 1)
  view.offsetX = (cw - imageWidth * view.scale) / 2
  view.offsetY = (ch - imageHeight * view.scale) / 2
  applyViewTransform()
}

/** 屏幕 → 图片像素坐标 */
function screenToImage(clientX, clientY) {
  const rect = app.canvas.getBoundingClientRect()
  const sx = (clientX - rect.left) * (app.renderer.width / rect.width)
  const sy = (clientY - rect.top) * (app.renderer.height / rect.height)
  return world.toLocal({ x: sx, y: sy })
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
    imageWidth,
    imageHeight,
    renderer: app?.renderer.type ?? 'unknown',
    boxCount: boxes.length,
    boxes: boxes.map(({ id, x, y, w, h }) => ({
      id,
      x: Math.round(x * 100) / 100,
      y: Math.round(y * 100) / 100,
      w: Math.round(w * 100) / 100,
      h: Math.round(h * 100) / 100,
    })),
  }
}

function syncBoxLayer() {
  boxLayer.setBoxes(boxes, selectedId)
}

function updateUI() {
  btnDelete.disabled = selectedId == null
  boxListEl.innerHTML = ''
  if (boxes.length > 200) {
    const li = document.createElement('li')
    li.className = 'muted'
    li.textContent = `共 ${boxes.length} 个框（>200 省略列表，见下方 JSON）`
    boxListEl.appendChild(li)
  } else {
    for (const b of boxes) {
      const li = document.createElement('li')
      li.textContent = `#${b.id}  x:${b.x.toFixed(0)} y:${b.y.toFixed(0)}  ${b.w.toFixed(0)}×${b.h.toFixed(0)}`
      li.className = b.id === selectedId ? 'selected' : ''
      li.onclick = () => {
        selectedId = b.id
        syncBoxLayer()
        updateUI()
      }
      boxListEl.appendChild(li)
    }
  }
  jsonPreviewEl.textContent = JSON.stringify(exportData(), null, 2)
}

function setImageTexture(texture, w, h) {
  imageWidth = w
  imageHeight = h
  if (imageSprite) {
    imageSprite.destroy()
    world.removeChild(imageSprite)
  }
  imageSprite = new Sprite(texture)
  imageSprite.width = w
  imageSprite.height = h
  world.addChildAt(imageSprite, 0)
  fitImageToView()
}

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
  g.fillText('PixiJS GPU BBox Demo', 40, 80)
  g.fillStyle = '#8b949e'
  g.font = '16px system-ui'
  g.fillText('WebGL 批量 Graphics · 拖拽只更新预览层', 40, 120)

  const texture = Texture.from(off)
  setImageTexture(texture, w, h)
  boxes = []
  selectedId = null
  nextId = 1
  syncBoxLayer()
  boxLayer.clearPreview()
  updateUI()
}

function loadImageFromFile(file) {
  const url = URL.createObjectURL(file)
  const img = new Image()
  img.onload = () => {
    URL.revokeObjectURL(url)
    const texture = Texture.from(img)
    setImageTexture(texture, img.width, img.height)
    boxes = []
    selectedId = null
    nextId = 1
    syncBoxLayer()
    boxLayer.clearPreview()
    updateUI()
  }
  img.src = url
}

function generateStressBoxes(count = 3000) {
  boxes = []
  selectedId = null
  nextId = 1
  const maxW = Math.min(80, imageWidth * 0.08)
  const maxH = Math.min(60, imageHeight * 0.08)
  for (let i = 0; i < count; i++) {
    const w = 12 + Math.random() * maxW
    const h = 10 + Math.random() * maxH
    boxes.push({
      id: nextId++,
      x: Math.random() * (imageWidth - w),
      y: Math.random() * (imageHeight - h),
      w,
      h,
    })
  }
  syncBoxLayer()
  boxLayer.clearPreview()
  updateUI()
}

function onPointerDown(e) {
  const p = screenToImage(e.clientX, e.clientY)

  if (spaceDown) {
    panning = true
    panStart = { x: e.clientX, y: e.clientY }
    viewStart = { ...view }
    stageWrap.classList.add('panning')
    return
  }

  const hit = hitTest(p.x, p.y)
  if (hit != null) {
    selectedId = hit
    syncBoxLayer()
    updateUI()
    return
  }

  selectedId = null
  drawing = true
  drawStart = { x: p.x, y: p.y }
  drawCurrent = { x: p.x, y: p.y }
  updateUI()
  boxLayer.setPreview(clampToImage(normalizeRect(drawStart.x, drawStart.y, drawCurrent.x, drawCurrent.y)))
}

function onPointerMove(e) {
  if (panning && panStart && viewStart) {
    const rect = app.canvas.getBoundingClientRect()
    const dpr = app.renderer.width / rect.width
    view.offsetX = viewStart.offsetX + (e.clientX - panStart.x) * dpr
    view.offsetY = viewStart.offsetY + (e.clientY - panStart.y) * dpr
    applyViewTransform()
    return
  }
  if (!drawing || !drawStart) return
  drawCurrent = screenToImage(e.clientX, e.clientY)
  const r = clampToImage(normalizeRect(drawStart.x, drawStart.y, drawCurrent.x, drawCurrent.y))
  boxLayer.setPreview(r)
}

function onPointerUp() {
  if (panning) {
    panning = false
    panStart = null
    viewStart = null
    stageWrap.classList.remove('panning')
    return
  }
  if (!drawing || !drawStart || !drawCurrent) return
  drawing = false
  const r = clampToImage(normalizeRect(drawStart.x, drawStart.y, drawCurrent.x, drawCurrent.y))
  drawStart = null
  drawCurrent = null
  boxLayer.clearPreview()
  if (r.w > 4 && r.h > 4) {
    boxes.push({ id: nextId++, ...r })
    selectedId = boxes[boxes.length - 1].id
  }
  syncBoxLayer()
  updateUI()
}

function onWheel(e) {
  e.preventDefault()
  const before = screenToImage(e.clientX, e.clientY)
  const factor = e.deltaY > 0 ? 0.9 : 1.1
  view.scale = Math.max(0.05, Math.min(20, view.scale * factor))
  const rect = app.canvas.getBoundingClientRect()
  const dpr = app.renderer.width / rect.width
  const cx = (e.clientX - rect.left) * dpr
  const cy = (e.clientY - rect.top) * dpr
  view.offsetX = cx - before.x * view.scale
  view.offsetY = cy - before.y * view.scale
  applyViewTransform()
}

async function init() {
  app = new Application()
  await app.init({
    preference: 'webgl',
    background: 0x0d1117,
    antialias: true,
    resizeTo: stageWrap,
  })

  stageWrap.appendChild(app.canvas)

  world = new Container()
  boxLayer = new BoxLayer()
  world.addChild(boxLayer.container)
  app.stage.addChild(world)

  app.stage.eventMode = 'static'
  app.stage.hitArea = app.screen

  const rendererNames = {
    [RendererType.WEBGL]: 'WebGL',
    [RendererType.WEBGPU]: 'WebGPU',
    [RendererType.CANVAS]: 'Canvas2D',
  }
  rendererBadge.textContent = `GPU: ${rendererNames[app.renderer.type] ?? app.renderer.type}`

  let fpsAccum = 0
  let fpsFrames = 0
  app.ticker.add((ticker) => {
    fpsAccum += ticker.deltaMS
    fpsFrames += 1
    if (fpsAccum >= 500) {
      fpsBadge.textContent = `FPS: ${Math.round((fpsFrames * 1000) / fpsAccum)} · ${boxes.length} boxes`
      fpsAccum = 0
      fpsFrames = 0
    }
  })

  createDefaultImage()

  app.canvas.addEventListener('pointerdown', onPointerDown)
  window.addEventListener('pointermove', onPointerMove)
  window.addEventListener('pointerup', onPointerUp)
  app.canvas.addEventListener('wheel', onWheel, { passive: false })

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      spaceDown = true
      e.preventDefault()
    }
    if (e.code === 'Delete' || e.code === 'Backspace') {
      if (selectedId != null) {
        boxes = boxes.filter((b) => b.id !== selectedId)
        selectedId = null
        syncBoxLayer()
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
    syncBoxLayer()
    updateUI()
  })

  btnClear.addEventListener('click', () => {
    boxes = []
    selectedId = null
    syncBoxLayer()
    boxLayer.clearPreview()
    updateUI()
  })

  btnExport.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(exportData(), null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'pixi-bboxes.json'
    a.click()
    URL.revokeObjectURL(a.href)
  })

  btnStress.addEventListener('click', () => {
    generateStressBoxes(3000)
  })

  window.addEventListener('resize', () => {
    fitImageToView()
  })
}

init().catch(console.error)
