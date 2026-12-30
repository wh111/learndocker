/**
 * Demo 01 — Three.js 基础（无自定义 Shader）
 */
import { addSlider } from '../createScene.js'

export const meta = {
  id: '01-basics',
  title: '01 · Three.js 基础',
  stage: '阶段0',
  desc: '标准材质立方体 + 灯光 + 旋转。学 Shader 前必须先会这一步。',
  qa: [
    {
      q: 'Scene / Camera / Renderer 各干什么？',
      a: 'Scene 放物体；Camera 决定从哪看；Renderer 把场景画到 canvas。三者缺一不可。',
    },
    {
      q: 'Mesh = ?',
      a: 'Mesh = Geometry（形状）+ Material（外观）。换材质不必换几何体。',
    },
    {
      q: '为什么这里还没用 Shader？',
      a: '先建立 Three.js 心智模型。后面所有 ShaderMaterial 都挂在同样的 Mesh 上。',
    },
  ],
}

export function create(host, ui) {
  const { THREE, scene, addDefaultLights, addGrid, start } = host
  addDefaultLights()
  addGrid()

  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 1.2, 1.2),
    new THREE.MeshStandardMaterial({ color: 0x4cc9f0, metalness: 0.2, roughness: 0.45 }),
  )
  scene.add(mesh)

  let speed = 0.8
  addSlider(ui, {
    label: '旋转速度',
    min: 0,
    max: 3,
    step: 0.1,
    value: speed,
    onChange: (v) => {
      speed = v
    },
  })

  start((t) => {
    mesh.rotation.y = t * speed
    mesh.rotation.x = Math.sin(t * 0.4) * 0.25
  })
}
