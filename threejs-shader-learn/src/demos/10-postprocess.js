/**
 * Demo 10 — 后处理 Post-Processing
 *
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 * 后处理是干什么的？
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 *
 * 以前（01～09）：直接 renderer.render(scene, camera) → 画到屏幕。
 *
 * 后处理：先把整幅画面画到一张「离屏贴图」(Render Target)，
 * 再拿这张图当输入，用全屏四边形跑一遍（或多遍）片元着色器，
 * 做发光、暗角、调色等「整屏滤镜」，最后才显示到屏幕。
 *
 * 流程：
 *   场景 → RenderPass（画到缓冲）
 *        → UnrealBloomPass（提取亮部、模糊、叠回去 = 泛光）
 *        → 自定义 VignettePass（四周压暗）
 *        → OutputPass（颜色空间收尾）
 *        → 屏幕
 *
 * 和物体 Shader 的差别：
 *   · 物体 Shader：每个 Mesh 自己算颜色
 *   · 后处理 Shader：已经画完的整张图再加工，不管里面有几个物体
 */

import { addSlider } from '../createScene.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'

export const meta = {
  id: '10-postprocess',
  title: '10 · 后处理 Bloom',
  stage: '阶段4',
  desc: 'EffectComposer：整屏先渲染再滤镜。Bloom 泛光 + 自定义暗角。',
  qa: [
    {
      q: '后处理是干什么的？',
      a: '场景先画到离屏缓冲，再对整张图做全屏 Shader（发光、暗角、调色）。不改模型，改最终画面。',
    },
    {
      q: 'EffectComposer / Pass 各干什么？',
      a: 'Composer 管一条「通道链」。每个 Pass 吃上一张图、吐下一张图。RenderPass 负责画场景，后面的 Pass 做特效。',
    },
    {
      q: 'Bloom 为什么要物体偏亮？',
      a: 'Bloom 提取「够亮」的像素再模糊叠加。材质太暗就几乎看不到泛光，所以用 emissive / 亮色。',
    },
  ],
}

/**
 * 自定义暗角 Pass 的 Shader
 *
 * 【片元干什么的】采样上一 Pass 的整屏图 tDiffuse，再按距中心距离压暗四周。
 * Three 的 ShaderPass 会自动塞入：
 *   · tDiffuse：上一张渲染结果（sampler2D）
 *   · vUv：全屏四边形的 UV
 */
const VignetteShader = {
  name: 'VignetteShader',
  uniforms: {
    tDiffuse: { value: null },
    uOffset: { value: 1.0 }, // 暗角从多远开始
    uDarkness: { value: 1.1 }, // 四周有多黑
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uOffset;
    uniform float uDarkness;
    varying vec2 vUv;

    void main() {
      // texture2D 干什么：按 UV 从整屏贴图取色（上一 Pass 的画面）
      vec4 color = texture2D(tDiffuse, vUv);

      // 距画面中心的距离；越靠边越大
      vec2 uv = (vUv - 0.5) * vec2(uOffset);
      // dot(uv,uv) 干什么：距离平方，省一次 sqrt
      // clamp 干什么：把暗角系数限制在 0~1
      float vignette = clamp(1.0 - dot(uv, uv) * uDarkness, 0.0, 1.0);

      gl_FragColor = vec4(color.rgb * vignette, color.a);
    }
  `,
}

export function create(host, ui) {
  const { THREE, scene, camera, renderer, addDefaultLights, addGrid, start, setRender, setOnResize } =
    host

  addDefaultLights()
  addGrid()

  // ---------- 场景：几块偏亮的物体，Bloom 才看得出来 ----------
  const mats = []
  const colors = [0x4cc9f0, 0xffd166, 0x80ed99]
  colors.forEach((c, i) => {
    const mat = new THREE.MeshStandardMaterial({
      color: c,
      emissive: c,
      emissiveIntensity: 0.85,
      metalness: 0.2,
      roughness: 0.35,
    })
    mats.push(mat)
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, 1), mat)
    mesh.position.set((i - 1) * 1.35, 0.7, 0)
    scene.add(mesh)
  })

  const torus = new THREE.Mesh(
    new THREE.TorusKnotGeometry(0.55, 0.18, 120, 16),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x4cc9f0,
      emissiveIntensity: 0.55,
      metalness: 0.4,
      roughness: 0.3,
    }),
  )
  torus.position.set(0, 0.7, -1.6)
  scene.add(torus)
  mats.push(torus.material)

  // ---------- 后处理链 ----------
  const size = new THREE.Vector2()
  renderer.getSize(size)

  // EffectComposer 干什么：按顺序执行一串 Pass，管理离屏缓冲
  const composer = new EffectComposer(renderer)

  // RenderPass 干什么：把 scene/camera 画进缓冲（相当于原来的 renderer.render）
  composer.addPass(new RenderPass(scene, camera))

  // UnrealBloomPass 干什么：提亮部 → 模糊 → 叠回原图 = 泛光/Bloom
  // 参数：分辨率, strength 强度, radius 光晕半径, threshold 多亮才发光
  const bloomPass = new UnrealBloomPass(size.clone(), 0.9, 0.4, 0.15)
  composer.addPass(bloomPass)

  // ShaderPass 干什么：用自定义全屏 Shader 处理上一张图
  const vignettePass = new ShaderPass(VignetteShader)
  composer.addPass(vignettePass)

  // OutputPass 干什么：做颜色空间/色调映射收尾（新版 Three 后处理常用）
  composer.addPass(new OutputPass())

  // 用 composer 替换默认 render；否则会画两遍（先 composer 再 renderer.render）
  setRender(() => composer.render())
  setOnResize((w, h) => {
    composer.setSize(w, h)
    bloomPass.resolution.set(w, h)
  })

  host._extraCleanup = () => {
    composer.dispose()
  }

  // ---------- UI ----------
  addSlider(ui, {
    label: 'Bloom 强度',
    min: 0,
    max: 2.5,
    step: 0.05,
    value: 0.9,
    onChange: (v) => {
      bloomPass.strength = v
    },
  })
  addSlider(ui, {
    label: 'Bloom 阈值',
    min: 0,
    max: 1,
    step: 0.01,
    value: 0.15,
    onChange: (v) => {
      bloomPass.threshold = v
    },
  })
  addSlider(ui, {
    label: '暗角强度',
    min: 0,
    max: 2.5,
    step: 0.05,
    value: 1.1,
    onChange: (v) => {
      vignettePass.uniforms.uDarkness.value = v
    },
  })

  const tip = document.createElement('p')
  tip.style.cssText = 'margin:8px 0 0;color:#9aa8c7;font-size:0.85rem'
  tip.textContent = '拖「Bloom 强度」到 0 = 关闭泛光，对比有无后处理。'
  ui.appendChild(tip)

  camera.position.set(2.8, 2.0, 4.0)

  start((t) => {
    torus.rotation.y = t * 0.45
    torus.rotation.x = t * 0.2
    scene.children.forEach((obj) => {
      if (obj.isMesh && obj.geometry?.type === 'IcosahedronGeometry') {
        obj.rotation.y = t * (0.4 + obj.position.x * 0.1)
      }
    })
  })
}
