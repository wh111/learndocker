/**
 * Demo 16 — FramebufferTexture（从屏幕抠一块当贴图）
 *
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 * 讲什么？
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 *
 * 屏幕画面存在「默认帧缓冲」里。本课：
 *   1) 先正常 render 3D 场景到屏幕
 *   2) copyFramebufferToTexture：从屏幕中心抠一块 → FramebufferTexture
 *   3) 再用正交相机画 Sprite，把这块当贴图显示在左上角
 *
 * 和 Demo 10 后处理（RenderTarget）的差别：
 *   · RT：先画到离屏纹理，再滤镜
 *   · 本课：先画到屏幕，再从屏幕拷一块
 *
 * 官方：examples/webgl_framebuffer_texture.html
 */

import { addSlider } from '../createScene.js'

export const meta = {
  id: '16-framebuffer-texture',
  title: '16 · Framebuffer 截屏贴图',
  stage: '阶段4',
  desc: '从屏幕中心抠一块做成纹理，左上角实时预览。对比 RenderTarget。',
  qa: [
    {
      q: 'FramebufferTexture 干什么？',
      a: '专门接「从当前帧缓冲拷出来」的纹理。配合 copyFramebufferToTexture 使用。',
    },
    {
      q: '和 WebGLRenderTarget 有何不同？',
      a: 'RT 是离屏先画再当纹理；Framebuffer 是屏幕已画好再抠一块。后处理多用 RT，选区预览可用 copy。',
    },
    {
      q: 'vector 坐标是什么空间？',
      a: '屏幕物理像素（含 devicePixelRatio），不是世界坐标。算的是拷贝矩形左下角。',
    },
  ],
}

export function create(host, ui) {
  const { THREE, scene, camera, renderer, addDefaultLights, addGrid, start, setRender, setOnResize } =
    host
  addDefaultLights()
  addGrid()

  // —— 主场景：好看一点，方便看出「拷的是画面」——
  const knot = new THREE.Mesh(
    new THREE.TorusKnotGeometry(0.55, 0.18, 120, 16),
    new THREE.MeshStandardMaterial({
      color: 0x4cc9f0,
      metalness: 0.35,
      roughness: 0.35,
      emissive: 0x102030,
    }),
  )
  knot.position.y = 0.95
  scene.add(knot)

  const boxMat = new THREE.MeshStandardMaterial({ color: 0xff6b6b, roughnessness: 0.2, roughness: 0.5 })
  for (let i = 0; i < 5; i++) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 0.35), boxMat.clone())
    box.material.color.setHSL(i / 5, 0.75, 0.55)
    const a = (i / 5) * Math.PI * 2
    box.position.set(Math.cos(a) * 1.6, 0.4, Math.sin(a) * 1.6)
    box.userData.spin = 0.6 + i * 0.15
    scene.add(box)
  }

  // —— FramebufferTexture：接从屏幕抠出来的图 ——
  let dpr = Math.min(window.devicePixelRatio, 2)
  let texSize = Math.floor(128 * dpr)
  let fbTexture = new THREE.FramebufferTexture(texSize, texSize)
  const copyOrigin = new THREE.Vector2()

  // —— 正交场景：左上角预览 Sprite ——
  const sceneOrtho = new THREE.Scene()
  let cameraOrtho = null
  const spriteMat = new THREE.SpriteMaterial({ map: fbTexture })
  const sprite = new THREE.Sprite(spriteMat)
  sceneOrtho.add(sprite)

  function layoutOrtho(w, h) {
    cameraOrtho = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 1, 10)
    cameraOrtho.position.z = 10
    // 左上角：注意 ortho 里 y 向上
    const half = texSize / 2
    sprite.scale.set(texSize, texSize, 1)
    sprite.position.set(-w / 2 + half + 12, h / 2 - half - 12, 1)
  }
  layoutOrtho(host.renderer.domElement.clientWidth, host.renderer.domElement.clientHeight)

  // —— 中间白框：标出「正在拷哪一块」（CSS 逻辑像素）——
  const container = renderer.domElement.parentElement
  container.style.position = 'relative'

  const selection = document.createElement('div')
  selection.style.cssText = `
    position:absolute; left:50%; top:50%;
    width:128px; height:128px;
    margin:-64px 0 0 -64px;
    border:1px solid #fff;
    box-shadow:0 0 0 1px rgba(0,0,0,0.35);
    pointer-events:none; z-index:5;
  `
  container.appendChild(selection)

  const label = document.createElement('div')
  label.style.cssText = `
    position:absolute; left:50%; top:50%;
    margin:72px 0 0 -64px; width:128px;
    text-align:center; font-size:11px; color:#9aa8c7;
    pointer-events:none; z-index:5;
  `
  label.textContent = '拷贝区域'
  container.appendChild(label)

  function rebuildTexture(logicalSize) {
    // logicalSize = CSS 像素边长；纹理用物理像素
    dpr = Math.min(window.devicePixelRatio, 2)
    texSize = Math.floor(logicalSize * dpr)
    if (fbTexture) fbTexture.dispose()
    fbTexture = new THREE.FramebufferTexture(texSize, texSize)
    spriteMat.map = fbTexture
    spriteMat.needsUpdate = true
    selection.style.width = `${logicalSize}px`
    selection.style.height = `${logicalSize}px`
    selection.style.margin = `${-logicalSize / 2}px 0 0 ${-logicalSize / 2}px`
    label.style.margin = `${logicalSize / 2 + 8}px 0 0 ${-logicalSize / 2}px`
    label.style.width = `${logicalSize}px`
    const w = renderer.domElement.clientWidth
    const h = renderer.domElement.clientHeight
    layoutOrtho(w, h)
  }

  addSlider(ui, {
    label: '拷贝边长(px)',
    min: 64,
    max: 256,
    step: 16,
    value: 128,
    onChange: (v) => rebuildTexture(v),
  })

  const tip = document.createElement('p')
  tip.style.cssText = 'margin:8px 0 0;color:#9aa8c7;font-size:0.85rem'
  tip.textContent =
    '流程：render 场景 → copyFramebufferToTexture(中心) → 正交 Sprite 显示。拖动物体，左上角跟着变。'
  ui.appendChild(tip)

  // —— 自定义渲染：不能只用默认的一次 render ——
  renderer.autoClear = false

  setOnResize((w, h) => {
    layoutOrtho(w, h)
  })

  setRender(() => {
    const canvas = renderer.domElement
    const pw = canvas.width // 已含像素比
    const ph = canvas.height

    renderer.clear()
    renderer.render(scene, camera)

    // 【关键】拷贝起点 = 屏幕中心对齐纹理中心（物理像素，原点在左下）
    copyOrigin.x = pw / 2 - texSize / 2
    copyOrigin.y = ph / 2 - texSize / 2
    renderer.copyFramebufferToTexture(fbTexture, copyOrigin)

    // 只清深度，保留颜色，再叠左上角预览
    renderer.clearDepth()
    if (cameraOrtho) renderer.render(sceneOrtho, cameraOrtho)
  })

  host.camera.position.set(2.6, 1.8, 3.2)

  host._extraCleanup = () => {
    renderer.autoClear = true
    selection.remove()
    label.remove()
    fbTexture.dispose()
    spriteMat.dispose()
  }

  start((t) => {
    knot.rotation.x = t * 0.35
    knot.rotation.y = t * 0.55
    scene.traverse((obj) => {
      if (obj.userData.spin) {
        obj.rotation.y = t * obj.userData.spin
        obj.rotation.x = t * obj.userData.spin * 0.4
      }
    })
  })
}
