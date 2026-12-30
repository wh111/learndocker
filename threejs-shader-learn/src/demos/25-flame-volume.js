/**
 * Demo 25 — 立体火焰（软精灵）
 *
 * 升级点（相对「一堆圆点」）：
 *   · InstancedMesh + 相机对齐四边形（真 billboard 精灵，不是 gl_PointSize）
 *   · 竖向拉长的软光斑贴图，彼此重叠融成光团
 *   · 三层：外焰大团 / 内芯 / 火星 —— 俯视也有体积，且不再像沙粒
 */

import { addSlider } from '../createScene.js'

export const meta = {
  id: '25-flame-volume',
  title: '25 · 立体火焰（软精灵）',
  stage: '阶段3',
  desc: '相机对齐的半透明精灵在 3D 体积里上升；三层叠加，俯视也细腻。',
  qa: [
    {
      q: '为什么不用 Points？',
      a: 'gl_PointSize 画出来的点又小又硬，放大后像沙。四边形精灵可拉长、可很大、边缘可很软。',
    },
    {
      q: '相机对齐是怎么做的？',
      a: '从 view 矩阵取出相机右/上方向，把四边形顶点沿这两轴展开，精灵永远正对镜头。',
    },
    {
      q: '三层分别干什么？',
      a: '外焰：大、橙、透明，铺体积；内芯：中、黄白，提高亮度；火星：小、快，增加跳动细节。',
    },
  ],
}

/** 竖椭圆软光斑：中心亮、边缘透明 */
function createSoftSpriteTexture(THREE) {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  const g = ctx.createRadialGradient(size * 0.5, size * 0.55, 0, size * 0.5, size * 0.5, size * 0.5)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.25, 'rgba(255,230,160,0.85)')
  g.addColorStop(0.55, 'rgba(255,100,20,0.35)')
  g.addColorStop(0.8, 'rgba(120,20,0,0.08)')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

const vertexShader = /* glsl */ `
uniform float uTime;
uniform float uSpeed;
uniform float uSpread;
uniform float uHeight;
uniform float uSize;

attribute vec3 aData; // x=seed, y=speed, z=radius01
attribute vec2 aScale; // 精灵宽高系数

varying vec2 vUv;
varying float vLife;
varying float vSeed;

void main() {
  vUv = uv;
  float seed = aData.x;
  float spd = aData.y;
  float radius01 = aData.z;
  vSeed = seed;

  float life = fract(seed + uTime * uSpeed * spd);
  vLife = life;

  float h = life * uHeight;
  float taper = pow(1.0 - life, 0.65);
  float ang = seed * 6.2831853 + life * 1.8 + uTime * (0.25 + seed * 0.4);

  // 湍流：两层正弦，避免整齐螺旋
  float turb = sin(uTime * 2.2 + seed * 17.0) * 0.08
             + sin(uTime * 3.7 + seed * 9.0) * 0.05;
  float r = radius01 * uSpread * (0.35 + 0.65 * taper) * (1.0 + turb);

  vec3 center = vec3(cos(ang) * r, h, sin(ang) * r);

  // 相机对齐：取 view 矩阵的右 / 上（列）
  vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 camUp    = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);

  float lifeSize = smoothstep(0.0, 0.1, life) * (1.0 - smoothstep(0.72, 1.0, life));
  // 越往上精灵略拉长
  vec2 scale = aScale * uSize * lifeSize * mix(1.0, 1.35, life);
  vec3 offset = camRight * position.x * scale.x + camUp * position.y * scale.y;

  vec4 mv = modelViewMatrix * vec4(center + offset, 1.0);
  gl_Position = projectionMatrix * mv;
}
`

const fragmentShader = /* glsl */ `
uniform sampler2D uMap;
uniform float uBrightness;
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform vec3 uColorC;

varying vec2 vUv;
varying float vLife;
varying float vSeed;

void main() {
  vec4 tex = texture2D(uMap, vUv);
  float mask = tex.a * tex.r;
  if (mask < 0.02) discard;

  // 生命色带
  vec3 col = mix(uColorC, uColorB, smoothstep(0.0, 0.35, vLife));
  col = mix(col, uColorA, smoothstep(0.35, 0.85, vLife));

  // 部分粒子更亮（芯）
  float tip = step(0.78, fract(vSeed * 5.91));
  col = mix(col, uColorC, tip * (1.0 - vLife) * 0.55);

  float alpha = mask * (1.0 - smoothstep(0.78, 1.0, vLife)) * uBrightness;
  gl_FragColor = vec4(col * alpha, alpha);
}
`

function makeLayer(THREE, softMap, count, opts) {
  const geo = new THREE.PlaneGeometry(1, 1)
  const aData = new Float32Array(count * 3)
  const aScale = new Float32Array(count * 2)

  for (let i = 0; i < count; i++) {
    const seed = Math.random()
    aData[i * 3] = seed
    aData[i * 3 + 1] = opts.speedMin + Math.random() * (opts.speedMax - opts.speedMin)
    // 中心更密
    aData[i * 3 + 2] = Math.pow(Math.random(), opts.radiusPow)
    const s = opts.sizeMin + Math.random() * (opts.sizeMax - opts.sizeMin)
    aScale[i * 2] = s * opts.aspectX
    aScale[i * 2 + 1] = s * opts.aspectY
  }

  geo.setAttribute('aData', new THREE.InstancedBufferAttribute(aData, 3))
  geo.setAttribute('aScale', new THREE.InstancedBufferAttribute(aScale, 2))

  const uniforms = {
    uTime: { value: 0 },
    uSpeed: { value: opts.uSpeed },
    uSpread: { value: opts.uSpread },
    uHeight: { value: opts.uHeight },
    uSize: { value: opts.uSize },
    uMap: { value: softMap },
    uBrightness: { value: opts.brightness },
    uColorA: { value: new THREE.Color(opts.colorA) },
    uColorB: { value: new THREE.Color(opts.colorB) },
    uColorC: { value: new THREE.Color(opts.colorC) },
  }

  const mat = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  })

  const mesh = new THREE.InstancedMesh(geo, mat, count)
  // InstancedMesh 需要 instanceMatrix；默认单位矩阵即可（位移全在 VS）
  mesh.frustumCulled = false
  return { mesh, uniforms }
}

export function create(host, ui) {
  const { THREE, scene, camera, controls, start } = host

  scene.background = new THREE.Color(0x02030a)
  camera.position.set(1.6, 1.9, 2.5)
  controls.target.set(0, 0.95, 0)
  controls.update()

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(2.6, 64),
    new THREE.MeshBasicMaterial({ color: 0x06080f }),
  )
  floor.rotation.x = -Math.PI / 2
  scene.add(floor)

  const softMap = createSoftSpriteTexture(THREE)

  // 全局可调，同步到三层
  const shared = {
    speed: 0.42,
    spread: 0.62,
    height: 2.15,
    size: 1.0,
  }

  const outer = makeLayer(THREE, softMap, 280, {
    speedMin: 0.35,
    speedMax: 0.7,
    radiusPow: 0.7,
    sizeMin: 0.55,
    sizeMax: 1.15,
    aspectX: 0.75,
    aspectY: 1.55,
    uSpeed: shared.speed * 0.9,
    uSpread: shared.spread * 1.15,
    uHeight: shared.height,
    uSize: shared.size * 1.25,
    brightness: 0.55,
    colorA: '#5a0a00',
    colorB: '#ff4a00',
    colorC: '#ffb060',
  })

  const core = makeLayer(THREE, softMap, 420, {
    speedMin: 0.5,
    speedMax: 1.0,
    radiusPow: 1.1,
    sizeMin: 0.28,
    sizeMax: 0.65,
    aspectX: 0.65,
    aspectY: 1.35,
    uSpeed: shared.speed,
    uSpread: shared.spread * 0.55,
    uHeight: shared.height * 0.92,
    uSize: shared.size,
    brightness: 0.95,
    colorA: '#ff2a00',
    colorB: '#ff9a20',
    colorC: '#fff2c0',
  })

  const sparks = makeLayer(THREE, softMap, 180, {
    speedMin: 0.9,
    speedMax: 1.6,
    radiusPow: 0.9,
    sizeMin: 0.08,
    sizeMax: 0.22,
    aspectX: 0.7,
    aspectY: 1.1,
    uSpeed: shared.speed * 1.35,
    uSpread: shared.spread * 0.85,
    uHeight: shared.height * 1.15,
    uSize: shared.size * 0.7,
    brightness: 1.2,
    colorA: '#ff8000',
    colorB: '#ffe080',
    colorC: '#ffffff',
  })

  const group = new THREE.Group()
  group.position.y = 0.04
  group.add(outer.mesh, core.mesh, sparks.mesh)
  scene.add(group)

  const layers = [outer, core, sparks]

  const ember = new THREE.PointLight(0xff6418, 3.0, 9, 2)
  ember.position.set(0, 0.45, 0)
  scene.add(ember)

  const baseGlow = new THREE.Mesh(
    new THREE.CircleGeometry(0.75, 48),
    new THREE.MeshBasicMaterial({
      color: 0xff4a10,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  )
  baseGlow.rotation.x = -Math.PI / 2
  baseGlow.position.y = 0.025
  scene.add(baseGlow)

  function syncShared() {
    outer.uniforms.uSpeed.value = shared.speed * 0.9
    outer.uniforms.uSpread.value = shared.spread * 1.15
    outer.uniforms.uHeight.value = shared.height
    outer.uniforms.uSize.value = shared.size * 1.25

    core.uniforms.uSpeed.value = shared.speed
    core.uniforms.uSpread.value = shared.spread * 0.55
    core.uniforms.uHeight.value = shared.height * 0.92
    core.uniforms.uSize.value = shared.size

    sparks.uniforms.uSpeed.value = shared.speed * 1.35
    sparks.uniforms.uSpread.value = shared.spread * 0.85
    sparks.uniforms.uHeight.value = shared.height * 1.15
    sparks.uniforms.uSize.value = shared.size * 0.7
  }

  addSlider(ui, {
    label: '上升速度',
    min: 0.15,
    max: 1.1,
    step: 0.05,
    value: shared.speed,
    onChange: (v) => {
      shared.speed = v
      syncShared()
    },
  })
  addSlider(ui, {
    label: '火焰宽度',
    min: 0.25,
    max: 1.3,
    step: 0.05,
    value: shared.spread,
    onChange: (v) => {
      shared.spread = v
      syncShared()
    },
  })
  addSlider(ui, {
    label: '火焰高度',
    min: 1.2,
    max: 3.2,
    step: 0.1,
    value: shared.height,
    onChange: (v) => {
      shared.height = v
      syncShared()
    },
  })
  addSlider(ui, {
    label: '精灵大小',
    min: 0.5,
    max: 1.8,
    step: 0.05,
    value: shared.size,
    onChange: (v) => {
      shared.size = v
      syncShared()
    },
  })

  start((t) => {
    for (const L of layers) L.uniforms.uTime.value = t
    ember.intensity = 2.2 + Math.sin(t * 6.8) * 0.55 + Math.sin(t * 12.5) * 0.3
    baseGlow.material.opacity = 0.2 + Math.sin(t * 5.2) * 0.06
  })
}
