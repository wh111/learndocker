/**
 * Demo 17 — GLTF 加载 + 点击高亮
 *
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 * 业务里几乎都是加载模型，不是 new BoxGeometry。
 * 本课：GLTFLoader 装 GLB → Raycaster 点选 Mesh → emissive 高亮
 *
 * 注意：GLTF 常共享 Material，改前要 clone，否则一改全亮。
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 */

import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

export const meta = {
  id: '17-gltf',
  title: '17 · GLTF 加载拾取',
  stage: '阶段5',
  desc: '加载 GLB 模型，点击零件 emissive 高亮。真项目第一步。',
  qa: [
    {
      q: 'GLTF/GLB 是什么？',
      a: 'glTF 是实时 3D 资产标准；GLB 是单文件二进制包。Three 用 GLTFLoader 加载。',
    },
    {
      q: '加载后怎么点选零件？',
      a: 'traverse 收集 Mesh，Raycaster.intersectObjects。选中改 emissive；材质先 clone。',
    },
    {
      q: '为什么要 material.clone()？',
      a: '多个 Mesh 可能共用同一 Material。不 clone 就改一处、全部一起变。',
    },
  ],
}

function ensureCloned(mesh, THREE) {
  if (Array.isArray(mesh.material)) {
    mesh.material = mesh.material.map((m) => cloneOnce(m, THREE))
  } else {
    mesh.material = cloneOnce(mesh.material, THREE)
  }
}

function cloneOnce(mat, THREE) {
  if (mat.userData._clonedForPick) return mat
  const c = mat.clone()
  c.userData._clonedForPick = true
  c.userData._emi0 = mat.emissive?.clone?.() ?? new THREE.Color(0x000000)
  c.userData._emiI0 = mat.emissiveIntensity ?? 1
  return c
}

export function create(host, ui) {
  const { THREE, scene, camera, renderer, addDefaultLights, addGrid, start } = host
  addDefaultLights()
  addGrid()

  const status = document.createElement('p')
  status.style.cssText = 'margin:0 0 8px;color:#9aa8c7;font-size:0.85rem'
  status.textContent = '加载中…'
  ui.appendChild(status)

  const tip = document.createElement('p')
  tip.style.cssText = 'margin:0;color:#9aa8c7;font-size:0.85rem'
  tip.textContent = '点击卡车/鸭子零件高亮；点空白取消。'
  ui.appendChild(tip)

  const pickables = []
  let selected = null

  function clearSelect() {
    if (!selected) return
    const mats = Array.isArray(selected.material) ? selected.material : [selected.material]
    for (const m of mats) {
      if (m.userData._emi0) {
        m.emissive.copy(m.userData._emi0)
        m.emissiveIntensity = m.userData._emiI0
      }
    }
    selected = null
    status.textContent = '点击零件高亮'
  }

  function selectMesh(mesh) {
    clearSelect()
    ensureCloned(mesh, THREE)
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    for (const m of mats) {
      m.emissive.set(0xffd166)
      m.emissiveIntensity = 0.9
    }
    selected = mesh
    status.textContent = `选中：${mesh.name || '(unnamed)'}`
  }

  const loader = new GLTFLoader()

  loader.load(
    '/models/CesiumMilkTruck.glb',
    (gltf) => {
      const root = gltf.scene
      root.scale.setScalar(0.55)
      scene.add(root)
      root.traverse((obj) => {
        if (obj.isMesh) pickables.push(obj)
      })
      status.textContent = `已加载卡车：${pickables.length} 个 Mesh`
    },
    undefined,
    (err) => {
      console.error(err)
      status.textContent = '卡车加载失败，检查 public/models/CesiumMilkTruck.glb'
    },
  )

  loader.load('/models/Duck.glb', (gltf) => {
    const duck = gltf.scene
    duck.scale.setScalar(0.08)
    duck.position.set(2.2, 0, 0)
    duck.rotation.y = -Math.PI / 2
    scene.add(duck)
    duck.traverse((obj) => {
      if (obj.isMesh) pickables.push(obj)
    })
  })

  const raycaster = new THREE.Raycaster()
  const pointer = new THREE.Vector2()

  function onPointerDown(e) {
    const rect = renderer.domElement.getBoundingClientRect()
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
    raycaster.setFromCamera(pointer, camera)
    const hits = raycaster.intersectObjects(pickables, false)
    if (hits.length) selectMesh(hits[0].object)
    else clearSelect()
  }
  renderer.domElement.addEventListener('pointerdown', onPointerDown)

  host.camera.position.set(3.2, 2.2, 4.2)
  host._extraCleanup = () => {
    renderer.domElement.removeEventListener('pointerdown', onPointerDown)
  }

  start(() => {})
}
