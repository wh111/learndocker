/**
 * Demo 18 — 阴影 ShadowMap + 环境贴图 IBL
 *
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 * 1) 阴影：灯开 castShadow → 物体 cast/receive → renderer.shadowMap.enabled
 * 2) 环境：PMREM + 简易景箱 → scene.environment（金属能「映」出周围）
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 */

import { addSlider } from '../createScene.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

export const meta = {
  id: '18-shadows-env',
  title: '18 · 阴影与环境光',
  stage: '阶段5',
  desc: 'ShadowMap 投射阴影 + PMREM 环境贴图让金属反射周围。',
  qa: [
    {
      q: '阴影怎么开？',
      a: 'renderer.shadowMap.enabled；DirectionalLight.castShadow；Mesh castShadow + receiveShadow；地面 receive。',
    },
    {
      q: 'scene.environment 干什么？',
      a: '给 PBR 材质做 IBL（基于图像的照明）。金属/光滑表面会映出环境，比只有平行光更真。',
    },
    {
      q: '阴影发虚/有条纹怎么办？',
      a: '调 shadow.mapSize、camera 范围、bias/normalBias；范围太紧或太松都会花。',
    },
  ],
}

export function create(host, ui) {
  const { THREE, scene, renderer, start } = host

  // —— 阴影 ——
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap

  const amb = new THREE.AmbientLight(0xffffff, 0.25)
  scene.add(amb)

  const dir = new THREE.DirectionalLight(0xffffff, 1.35)
  dir.position.set(4, 7, 3)
  dir.castShadow = true
  dir.shadow.mapSize.set(1024, 1024)
  dir.shadow.camera.near = 0.5
  dir.shadow.camera.far = 24
  dir.shadow.camera.left = -6
  dir.shadow.camera.right = 6
  dir.shadow.camera.top = 6
  dir.shadow.camera.bottom = -6
  dir.shadow.bias = -0.0002
  dir.shadow.normalBias = 0.02
  scene.add(dir)

  const helper = new THREE.CameraHelper(dir.shadow.camera)
  helper.visible = false
  scene.add(helper)

  // —— 环境贴图（RoomEnvironment → PMREM）——
  const pmrem = new THREE.PMREMGenerator(renderer)
  const envScene = new RoomEnvironment()
  const envMap = pmrem.fromScene(envScene, 0.04).texture
  scene.environment = envMap
  scene.background = new THREE.Color(0x1a2238)

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 10),
    new THREE.MeshStandardMaterial({ color: 0x2a3348, roughness: 0.9, metalness: 0.05 }),
  )
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  scene.add(ground)

  const metal = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 48, 48),
    new THREE.MeshStandardMaterial({
      color: 0xb8c0cc,
      metalness: 1.0,
      roughness: 0.15,
    }),
  )
  metal.position.set(-1.1, 0.55, 0)
  metal.castShadow = true
  metal.receiveShadow = true
  scene.add(metal)

  const plastic = new THREE.Mesh(
    new THREE.TorusKnotGeometry(0.4, 0.14, 120, 16),
    new THREE.MeshStandardMaterial({
      color: 0x4cc9f0,
      metalness: 0.1,
      roughness: 0.45,
    }),
  )
  plastic.position.set(1.1, 0.7, 0)
  plastic.castShadow = true
  scene.add(plastic)

  const box = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 0.7, 0.7),
    new THREE.MeshStandardMaterial({ color: 0xff6b6b, metalness: 0.35, roughnessness: 0.35 }),
  )
  box.position.set(0, 0.35, -1.3)
  box.castShadow = true
  scene.add(box)

  addSlider(ui, {
    label: '金属度(球)',
    min: 0,
    max: 1,
    step: 0.05,
    value: 1,
    onChange: (v) => {
      metal.material.metalness = v
    },
  })
  addSlider(ui, {
    label: '粗糙度(球)',
    min: 0,
    max: 1,
    step: 0.05,
    value: 0.15,
    onChange: (v) => {
      metal.material.roughness = v
    },
  })
  addSlider(ui, {
    label: '环境强度',
    min: 0,
    max: 2,
    step: 0.05,
    value: 1,
    onChange: (v) => {
      scene.environmentIntensity = v
    },
  })
  addSlider(ui, {
    label: '显示阴影相机',
    min: 0,
    max: 1,
    step: 1,
    value: 0,
    onChange: (v) => {
      helper.visible = v > 0.5
    },
  })

  const tip = document.createElement('p')
  tip.style.cssText = 'margin:8px 0 0;color:#9aa8c7;font-size:0.85rem'
  tip.textContent =
    '金属球主要靠 environment 反射；拖金属度/粗糙度对比。地面上的影子来自 ShadowMap。'
  ui.appendChild(tip)

  host.camera.position.set(3.5, 2.8, 4.5)

  host._extraCleanup = () => {
    renderer.shadowMap.enabled = false
    scene.environment = null
    envMap.dispose()
    pmrem.dispose()
    envScene.dispose()
  }

  start((t) => {
    plastic.rotation.y = t * 0.4
    box.rotation.y = t * 0.25
  })
}
