/**
 * Demo 14 — Clipping 切面 + Stencil 补洞（封盖）
 *
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 * 为什么切开是洞？
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 *
 * Mesh 只是一层皮（空心壳）。Clipping 丢掉半边片元后，
 * 切口没有三角面 → 能看穿内部 = 「洞」。
 *
 * 补洞常用办法（本课）：Stencil 封盖
 *   1) 用被裁模型的背面/正面写入模板缓冲，标出「切口内部」区域
 *   2) 再画一张贴在切面上的平面，只画模板 ≠ 0 的地方
 *   → 视觉上剖面被颜色填上，没有改几何
 *
 * 官方完整版：examples/webgl_clipping_stencil.html
 */

import { addSlider } from '../createScene.js'

export const meta = {
  id: '14-clipping',
  title: '14 · Clipping 切面',
  stage: '阶段4',
  desc: '平面裁剪 + Stencil 封盖补洞。拖切面看实心剖面。',
  qa: [
    {
      q: 'Clipping 原理是什么？',
      a: '平面方程 n·p+d，负侧片元不画。不是改三角网格，是渲染时裁剪。',
    },
    {
      q: '切开为什么是空心洞？怎么补？',
      a: 'Mesh 是空壳，裁掉后切口无面。用 Stencil 标出切口区域，再画一张切面平面封盖。',
    },
    {
      q: '封盖为什么会缺一块？',
      a: '封盖是一张有限大的 PlaneGeometry。切口超出平面四边时，那一块 stencil≠0 也画不上。加大平面或把物体放回原点附近即可。',
    },
    {
      q: 'localClippingEnabled 干什么？',
      a: '打开后材质上的 clippingPlanes 才生效；默认关闭。封盖还需要 renderer stencil:true。',
    },
  ],
}

/**
 * 【createPlaneStencilGroup 干什么的】
 * 同一份 geometry 画两遍（只写模板、不写颜色）：
 *   背面 Increment、正面 Decrement → 切口内部模板值 ≠ 0
 */
function createPlaneStencilGroup(THREE, geometry, plane, renderOrder) {
  const group = new THREE.Group()
  const baseMat = new THREE.MeshBasicMaterial()
  baseMat.depthWrite = false
  baseMat.depthTest = false
  baseMat.colorWrite = false
  baseMat.stencilWrite = true
  baseMat.stencilFunc = THREE.AlwaysStencilFunc

  const matBack = baseMat.clone()
  matBack.side = THREE.BackSide
  matBack.clippingPlanes = [plane]
  matBack.stencilFail = THREE.IncrementWrapStencilOp
  matBack.stencilZFail = THREE.IncrementWrapStencilOp
  matBack.stencilZPass = THREE.IncrementWrapStencilOp
  const meshBack = new THREE.Mesh(geometry, matBack)
  meshBack.renderOrder = renderOrder
  group.add(meshBack)

  const matFront = baseMat.clone()
  matFront.side = THREE.FrontSide
  matFront.clippingPlanes = [plane]
  matFront.stencilFail = THREE.DecrementWrapStencilOp
  matFront.stencilZFail = THREE.DecrementWrapStencilOp
  matFront.stencilZPass = THREE.DecrementWrapStencilOp
  const meshFront = new THREE.Mesh(geometry, matFront)
  meshFront.renderOrder = renderOrder
  group.add(meshFront)

  return group
}

export function create(host, ui) {
  const { THREE, scene, renderer, addDefaultLights, addGrid, start } = host
  addDefaultLights()
  addGrid()

  renderer.localClippingEnabled = true

  const clipPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0.0)

  const planeHelper = new THREE.PlaneHelper(clipPlane, 6, 0x4cc9f0)
  planeHelper.visible = false
  scene.add(planeHelper)

  // 结略小、放近原点：封盖平面必须盖住所有切口，否则边缘会「切掉」半块红盖
  const geometry = new THREE.TorusKnotGeometry(0.55, 0.2, 160, 24)
  const object = new THREE.Group()
  object.position.y = 0.2
  scene.add(object)

  // 1) Stencil 标记切口区域
  const stencilGroup = createPlaneStencilGroup(THREE, geometry, clipPlane, 1)
  object.add(stencilGroup)

  // 2) 封盖平面：只画模板 ≠ 0 的像素 = 把洞补上
  //    【坑】PlaneGeometry 太小 → 切口超出平面四边 → 半边洞补不上（你看到的上边那块）
  const capMat = new THREE.MeshStandardMaterial({
    color: 0xff6b6b,
    metalness: 0.1,
    roughness: 0.55,
    side: THREE.DoubleSide,
    stencilWrite: true,
    stencilRef: 0,
    stencilFunc: THREE.NotEqualStencilFunc,
    stencilFail: THREE.ReplaceStencilOp,
    stencilZFail: THREE.ReplaceStencilOp,
    stencilZPass: THREE.ReplaceStencilOp,
  })
  const capMesh = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), capMat)
  capMesh.renderOrder = 1.1
  capMesh.onAfterRender = (r) => r.clearStencil()
  scene.add(capMesh)

  // 3) 被裁的彩色外壳
  const shellMat = new THREE.MeshStandardMaterial({
    color: 0x4cc9f0,
    metalness: 0.25,
    roughness: 0.4,
    clippingPlanes: [clipPlane],
    clipShadows: true,
    side: THREE.FrontSide,
  })
  const shell = new THREE.Mesh(geometry, shellMat)
  shell.renderOrder = 6
  object.add(shell)

  function syncCapToPlane() {
    // 封盖平面贴到切面上：位置 + 朝向
    clipPlane.coplanarPoint(capMesh.position)
    capMesh.lookAt(
      capMesh.position.x - clipPlane.normal.x,
      capMesh.position.y - clipPlane.normal.y,
      capMesh.position.z - clipPlane.normal.z,
    )
  }
  syncCapToPlane()

  addSlider(ui, {
    label: '切面位置',
    min: -1.2,
    max: 1.2,
    step: 0.02,
    value: 0,
    onChange: (v) => {
      clipPlane.constant = v
      syncCapToPlane()
    },
  })

  addSlider(ui, {
    label: '显示刀面辅助',
    min: 0,
    max: 1,
    step: 1,
    value: 0,
    onChange: (v) => {
      planeHelper.visible = v > 0.5
    },
  })

  addSlider(ui, {
    label: '封盖(补洞)',
    min: 0,
    max: 1,
    step: 1,
    value: 1,
    onChange: (v) => {
      capMesh.visible = v > 0.5
      stencilGroup.visible = v > 0.5
    },
  })

  const tip = document.createElement('p')
  tip.style.cssText = 'margin:8px 0 0;color:#9aa8c7;font-size:0.85rem'
  tip.textContent =
    '红色 = Stencil 封盖。若某切口半边是黑的：多半是封盖 Plane 太小，切口超出平面边缘。'
  ui.appendChild(tip)

  host.camera.position.set(2.8, 2.0, 3.4)

  host._extraCleanup = () => {
    renderer.localClippingEnabled = false
  }

  start((t) => {
    object.rotation.y = t * 0.35
    // 物体在转，切面世界位置不变，但封盖相对物体要跟着 stencil 几何（同 group）
    // stencil/shell 在 object 里一起转；cap 在世界切面上，需每帧对齐
    syncCapToPlane()
  })
}
