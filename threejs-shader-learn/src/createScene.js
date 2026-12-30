import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

/**
 * 每个 Demo 共用的场景脚手架：Scene / Camera / Renderer / Controls / Clock
 */
export function createSceneHost(container) {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x0b1020)

  const camera = new THREE.PerspectiveCamera(
    60,
    container.clientWidth / container.clientHeight,
    0.1,
    100,
  )
  camera.position.set(2.4, 1.8, 3.2)

  const renderer = new THREE.WebGLRenderer({ antialias: true, stencil: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.setSize(container.clientWidth, container.clientHeight)
  container.appendChild(renderer.domElement)

  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true

  const clock = new THREE.Clock()
  const lights = []

  function addDefaultLights() {
    const amb = new THREE.AmbientLight(0xffffff, 0.35)
    const dir = new THREE.DirectionalLight(0xffffff, 1.1)
    dir.position.set(3, 5, 2)
    scene.add(amb, dir)
    lights.push(amb, dir)
  }

  function addGrid() {
    const grid = new THREE.GridHelper(8, 16, 0x2a3a5c, 0x1a2438)
    scene.add(grid)
    return grid
  }

  let onResizeExtra = null
  let renderFn = () => renderer.render(scene, camera)

  function onResize() {
    const w = container.clientWidth
    const h = container.clientHeight
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    renderer.setSize(w, h)
    if (onResizeExtra) onResizeExtra(w, h)
  }

  window.addEventListener('resize', onResize)

  let raf = 0
  let onFrame = null

  /** 替换默认 renderer.render；后处理用 composer.render 时调用 */
  function setRender(fn) {
    renderFn = typeof fn === 'function' ? fn : () => renderer.render(scene, camera)
  }

  /** 窗口尺寸变化时额外回调（给 EffectComposer.setSize 用） */
  function setOnResize(fn) {
    onResizeExtra = fn
  }

  function start(frameCb) {
    onFrame = frameCb
    const loop = () => {
      raf = requestAnimationFrame(loop)
      controls.update()
      if (onFrame) onFrame(clock.getElapsedTime(), clock.getDelta())
      renderFn()
    }
    loop()
  }

  function dispose() {
    cancelAnimationFrame(raf)
    window.removeEventListener('resize', onResize)
    controls.dispose()
    renderer.dispose()
    if (renderer.domElement.parentNode) {
      renderer.domElement.parentNode.removeChild(renderer.domElement)
    }
    scene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose()
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
        mats.forEach((m) => {
          if (m.map) m.map.dispose()
          m.dispose()
        })
      }
    })
  }

  return {
    THREE,
    scene,
    camera,
    renderer,
    controls,
    clock,
    addDefaultLights,
    addGrid,
    start,
    setRender,
    setOnResize,
    dispose,
  }
}

/** 程序生成棋盘贴图，避免依赖外部图片 */
export function createCheckerTexture(size = 256, cells = 8) {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  const cell = size / cells
  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#4cc9f0' : '#1b263b'
      ctx.fillRect(x * cell, y * cell, cell, cell)
    }
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/**
 * 程序生成噪声贴图（Value Noise 烘焙到 Canvas）
 * 用途：Demo 15 等用 texture 采样噪声，对比 Shader 里现场算 noise。
 */
export function createNoiseTexture(size = 256, grid = 16) {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  const img = ctx.createImageData(size, size)

  // 格点随机高度
  const cols = grid + 1
  const corners = new Float32Array(cols * cols)
  for (let i = 0; i < corners.length; i++) corners[i] = Math.random()

  const smooth = (t) => t * t * (3 - 2 * t)
  const cell = size / grid

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const gx = x / cell
      const gy = y / cell
      const x0 = Math.floor(gx)
      const y0 = Math.floor(gy)
      const fx = smooth(gx - x0)
      const fy = smooth(gy - y0)
      const a = corners[y0 * cols + x0]
      const b = corners[y0 * cols + x0 + 1]
      const c = corners[(y0 + 1) * cols + x0]
      const d = corners[(y0 + 1) * cols + x0 + 1]
      const n = a + (b - a) * fx + (c - a) * fy * (1 - fx) + (d - b) * fx * fy
      const v = Math.floor(n * 255)
      const i = (y * size + x) * 4
      img.data[i] = v
      img.data[i + 1] = v
      img.data[i + 2] = v
      img.data[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)

  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  // 噪声当数据用，不要当 sRGB 颜色
  tex.colorSpace = THREE.NoColorSpace
  tex.minFilter = THREE.LinearFilter
  tex.magFilter = THREE.LinearFilter
  return tex
}

/** 简易 UI 滑条 */
export function addSlider(parent, { label, min, max, step, value, onChange }) {
  const row = document.createElement('label')
  const name = document.createElement('span')
  name.textContent = label
  const input = document.createElement('input')
  input.type = 'range'
  input.min = String(min)
  input.max = String(max)
  input.step = String(step)
  input.value = String(value)
  const out = document.createElement('output')
  out.textContent = String(value)
  input.addEventListener('input', () => {
    const v = Number(input.value)
    out.textContent = String(v)
    onChange(v)
  })
  row.append(name, input, out)
  parent.appendChild(row)
  return input
}
