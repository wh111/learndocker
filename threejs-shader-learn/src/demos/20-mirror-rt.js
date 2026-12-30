/**
 * Demo 20 — 镜子（RenderTarget 反射）
 *
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 * 和 16 Framebuffer 对比：
 *   · 16：从「已经画到屏幕」的画面抠一块
 *   · 20：另架一台相机，先画到离屏 RenderTarget，再当镜子材质的 map
 *
 * 流程：
 *   1) 根据主相机算镜面反射相机
 *   2) setRenderTarget(rt) → render 场景（藏起镜子自己防回授）
 *   3) setRenderTarget(null) → 正常画，镜子采样 rt.texture
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 */

import { addSlider } from '../createScene.js'

export const meta = {
  id: '20-mirror-rt',
  title: '20 · 镜子 RenderTarget',
  stage: '阶段5',
  desc: '离屏相机画到 RenderTarget，贴到镜面。对比 16 的屏幕拷贝。',
  qa: [
    {
      q: '镜子为什么要用 RenderTarget？',
      a: '反射是「另一视角」的画面，必须单独渲染。RT 存这张图，镜面 Mesh 当贴图采样。',
    },
    {
      q: '和 copyFramebufferToTexture 差别？',
      a: 'copy 是抠当前屏幕；镜子是换相机离屏重画。反射方向/遮挡都要对，只能离屏。',
    },
    {
      q: '为什么渲染镜子时要隐藏镜子自己？',
      a: '否则镜子里再画镜子，无限递归或花屏。先 visible=false 画 RT，再打开。',
    },
  ],
}

export function create(host, ui) {
  const { THREE, scene, camera, renderer, addDefaultLights, addGrid, start, setRender } = host
  addDefaultLights()
  addGrid()

  // 被反射的物体
  const knot = new THREE.Mesh(
    new THREE.TorusKnotGeometry(0.45, 0.14, 100, 16),
    new THREE.MeshStandardMaterial({ color: 0x4cc9f0, metalness: 0.3, roughnessness: 0.4 }),
  )
  knot.position.set(0, 1.1, 0.4)
  scene.add(knot)

  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.35, 32, 32),
    new THREE.MeshStandardMaterial({ color: 0xff6b6b, metalness: 0.2, roughness: 0.5 }),
  )
  ball.position.set(1.1, 0.55, -0.2)
  scene.add(ball)

  // —— 镜子平面（竖直）——
  const mirrorW = 2.4
  const mirrorH = 1.8
  let rtSize = 512
  let rt = new THREE.WebGLRenderTarget(rtSize, rtSize, {
    samples: 0,
  })

  const mirrorMat = new THREE.MeshBasicMaterial({ map: rt.texture })
  const mirror = new THREE.Mesh(new THREE.PlaneGeometry(mirrorW, mirrorH), mirrorMat)
  mirror.position.set(0, 1.0, -1.4)
  scene.add(mirror)

  // 镜框
  const frame = new THREE.Mesh(
    new THREE.PlaneGeometry(mirrorW + 0.08, mirrorH + 0.08),
    new THREE.MeshStandardMaterial({ color: 0x1b263b, metalness: 0.6, roughnessness: 0.4 }),
  )
  frame.position.copy(mirror.position)
  frame.position.z -= 0.01
  scene.add(frame)

  const mirrorCamera = new THREE.PerspectiveCamera(60, mirrorW / mirrorH, 0.1, 50)

  // 反射：把主相机位置关于镜面做镜像，再 lookAt 对称点
  const mirrorNormal = new THREE.Vector3(0, 0, 1) // 平面局部 +Z，世界也是 +Z（未旋转）
  const mirrorPoint = mirror.position.clone()
  const _v = new THREE.Vector3()
  const _target = new THREE.Vector3()

  function updateMirrorCamera() {
    // 主相机世界坐标关于平面镜像
    // 平面：点 mirrorPoint，法线 N（已单位化）
    const N = mirrorNormal
    const camPos = camera.position
    _v.copy(camPos).sub(mirrorPoint)
    const dist = _v.dot(N)
    mirrorCamera.position.copy(camPos).addScaledVector(N, -2 * dist)

    // lookAt：主相机看向的点也镜像（用相机前方一点）
    camera.getWorldDirection(_target)
    _target.multiplyScalar(2).add(camPos)
    _v.copy(_target).sub(mirrorPoint)
    const d2 = _v.dot(N)
    _target.addScaledVector(N, -2 * d2)

    mirrorCamera.lookAt(_target)
    mirrorCamera.up.set(0, 1, 0)
    // 反射后左右颠倒，纹理要翻 X（用 repeat/offset 或矩阵）
    // MeshBasic 贴图：设置 texture 翻转
  }

  // 反射纹理水平翻转（镜子左右相反）
  rt.texture.wrapS = THREE.RepeatWrapping
  rt.texture.repeat.x = -1
  rt.texture.offset.x = 1

  addSlider(ui, {
    label: 'RT 分辨率',
    min: 128,
    max: 1024,
    step: 128,
    value: 512,
    onChange: (v) => {
      rtSize = v
      rt.setSize(v, v)
    },
  })

  const tip = document.createElement('p')
  tip.style.cssText = 'margin:8px 0 0;color:#9aa8c7;font-size:0.85rem'
  tip.textContent =
    '镜子画面 = 反射相机画到 RT。分辨率滑条可看清晰度/性能。对比 Demo 16 的屏幕抠图。'
  ui.appendChild(tip)

  setRender(() => {
    updateMirrorCamera()

    mirror.visible = false
    frame.visible = false
    const prevBg = scene.background
    scene.background = new THREE.Color(0x152038)
    renderer.setRenderTarget(rt)
    renderer.clear()
    renderer.render(scene, mirrorCamera)
    scene.background = prevBg

    mirror.visible = true
    frame.visible = true
    renderer.setRenderTarget(null)
    renderer.render(scene, camera)
  })

  host.camera.position.set(2.8, 1.8, 3.2)

  host._extraCleanup = () => {
    renderer.setRenderTarget(null)
    rt.dispose()
  }

  start((t) => {
    knot.rotation.y = t * 0.6
    knot.rotation.x = t * 0.25
    ball.position.y = 0.55 + Math.sin(t * 2) * 0.15
  })
}
