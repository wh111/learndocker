/**
 * Demo 23 — 常用外部输入（对照 webgl-shader-intermediate）
 *
 * 原生课「常用外部输入变量」的 Three.js 版：
 *   · attribute：Three 提供的 position / uv（不必手写 initBuffer）
 *   · varying：vUv 传到片元
 *   · uniform：uTime / uMouse / uResolution / uMap
 *
 * 效果：贴图底图 + 鼠标附近同心波纹（同原生课思路）
 */

import { addSlider, createCheckerTexture } from '../createScene.js'

export const meta = {
  id: '23-ext-inputs',
  title: '23 · 外部输入变量',
  stage: '阶段1-2',
  desc: '对照原生课：uv / varying / uniform（时间·鼠标·分辨率·贴图）。重心在 Shader。',
  qa: [
    {
      q: '原生 a_texCoord 在 Three 里叫什么？',
      a: 'Geometry 自带的 attribute uv。不是 texture2D——texture2D 是采样函数。',
    },
    {
      q: 'attribute / varying / uniform 各一例？',
      a: 'uv（每顶点）；vUv（插值到片元）；uTime/uMouse/uMap（整次绘制共享）。',
    },
    {
      q: '为什么不用手写 initBuffer？',
      a: 'PlaneGeometry + ShaderMaterial 已上传缓冲并绑定 attribute。业务学 Three 应把精力放在 Shader。',
    },
  ],
}

const vertexShader = /* glsl */ `
varying vec2 vUv;

void main() {
  // Three 内置 attribute：position、uv（≈ 原生 a_Position、a_texCoord）
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

const fragmentShader = /* glsl */ `
uniform float uTime;
uniform vec2 uMouse;       // 0~1，画布归一化（原点左上风格，与原生课接近）
uniform vec2 uResolution;
uniform sampler2D uMap;
uniform float uRipple;
varying vec2 vUv;

void main() {
  // --- 1) 把「当前片元的屏幕像素」变成 roughly -1~1 的 2D 坐标 p ---
  // gl_FragCoord.xy：当前片元在画布上的像素位置（原点在左下，单位是像素）
  // * 2.0 - uResolution：先映射到大约 [-res, +res]，再…
  // / min(宽,高)：除以较短边，得到近似正方形里的归一化坐标（避免画布非正方形时拉扁）
  vec2 p = (gl_FragCoord.xy * 2.0 - uResolution) / min(uResolution.x, uResolution.y);

  // --- 2) 把鼠标从 0~1（JS 传入）变到与 p 同一套 -1~1 空间 ---
  // uMouse.x * 2 - 1：水平 0~1 → -1~1
  // -(uMouse.y * 2 - 1)：垂直翻转（屏幕 y 向下，和 gl_FragCoord 的 y 向上对齐）
  vec2 m = vec2(uMouse.x * 2.0 - 1.0, -(uMouse.y * 2.0 - 1.0));

  // --- 3) 当前像素到鼠标的距离（波纹圆心在鼠标） ---
  float d = length(p - m);

  // --- 4) 用距离 + 时间做出一圈圈明暗，并随距离衰减 ---
  // sin(d * 密度 + time)：同心圆环随时间向外「晃」
  // uRipple：滑条，调圆环疏密
  // exp(-d * 2.5)：离鼠标越远振幅越小，波纹只在附近明显
  float t = sin(d * 40.0 * uRipple + uTime * 2.0) * exp(-d * 2.5);

  // --- 5) 底图：用顶点传来的 UV 采样贴图（uv ≠ texture2D；前者坐标，后者查表） ---
  vec4 tex = texture2D(uMap, vUv);

  // --- 6) 贴图色 + 波纹亮度（t 可正可负，形成亮暗环） ---
  vec3 color = tex.rgb + vec3(t) * 0.35;

  // --- 7) 写出最终片元颜色（不透明） ---
  gl_FragColor = vec4(color, 1.0);
}
`
const  f=`
uniform float uTime;
uniform vec2 uMouse;
uniform vec2 uResolution;
uniform sampler2D  uMap;
unitform float uRipple;
varying vec2 vUv;
void main(){
     vec2 p= (gl_FragCoord.xy*2.0 -uResolution) /min(uResolution.x,uResolution.y);

     vec2 m = vec2(uMouse.x*2.0-1.0,-(uMouse.y*2.0-1))
    float d=length(p-m);
    
    float t = sin(d*40.0*uRipp;e +uTime*2)*exp(-d*2.5)

    vec4 tex=texture2D(uMap,vUv);

    vec3 color =txt.rgb+vec3(t)*0.35;

    gl_FragColor= vec3(color,1.0)
    
}









`
































export function create(host, ui) {
  const { THREE, scene, camera, renderer, controls, start, setOnResize } = host
  scene.background = new THREE.Color(0x0b1020)
  controls.enableRotate = false
  camera.position.set(0, 0, 2.2)
  camera.lookAt(0, 0, 0)

  const tip = document.createElement('div')
  tip.style.cssText = 'font-size:12px;line-height:1.45;opacity:0.9;margin-bottom:8px'
  tip.innerHTML =
    '对照原生课「常用外部输入变量」。<br/>' +
    '<b>uv</b>=attribute；<b>vUv</b>=varying；<b>uTime/uMouse/uMap</b>=uniform。<br/>' +
    '<b>texture2D</b> 是采样函数，不是 uv 的替代名。移动鼠标看波纹。'
  ui.appendChild(tip)

  const uniforms = {
    uTime: { value: 0 },
    uMouse: { value: new THREE.Vector2(0.5, 0.5) },
    uResolution: { value: new THREE.Vector2(1, 1) },
    uMap: { value: createCheckerTexture(256, 8) },
    uRipple: { value: 1.0 },
  }

  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.2, 2.2),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
    }),
  )
  scene.add(mesh)

  const syncRes = () => {
    const el = renderer.domElement
    uniforms.uResolution.value.set(el.clientWidth * renderer.getPixelRatio(), el.clientHeight * renderer.getPixelRatio())
  }
  syncRes()
  setOnResize(syncRes)

  const onMove = (e) => {
    const rect = renderer.domElement.getBoundingClientRect()
    const x = (e.clientX - rect.left) / rect.width
    const y = (e.clientY - rect.top) / rect.height
    uniforms.uMouse.value.set(x, y)
  }
  renderer.domElement.addEventListener('pointermove', onMove)

  addSlider(ui, {
    label: '波纹密度',
    min: 0.2,
    max: 2.5,
    step: 0.1,
    value: 1,
    onChange: (v) => {
      uniforms.uRipple.value = v
    },
  })

  start((t) => {
    uniforms.uTime.value = t
  })

  host._extraCleanup = () => {
    renderer.domElement.removeEventListener('pointermove', onMove)
    controls.enableRotate = true
  }
}
