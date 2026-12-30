/**
 * Demo 06 — Fresnel 边缘光
 *
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 * 物理直觉（为什么边缘会亮？）
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 *
 * 真实世界里：你正对玻璃/水面看，几乎能透过去；斜着“擦边”看，
 * 反射突然变强 —— 这就是 Fresnel 效应。
 *
 * Shader 里用视线方向 V 和表面法线 N 的夹角来模拟：
 *
 *   · 正对表面：N 与 V 几乎同向 → dot(N,V) ≈ 1 → 边缘光 ≈ 0（暗）
 *   · 擦边看：  N 与 V 几乎垂直 → dot(N,V) ≈ 0 → 边缘光 ≈ 1（亮）
 *
 * 核心公式：
 *   fresnel = pow(1.0 - saturate(dot(N, V)), power)
 *
 *   · 1.0 - dot：把“正对=1”翻成“正对=0、擦边=1”
 *   · pow(..., power)：控制亮边宽窄
 *       power 小（如 0.5）→ 亮边很宽，整体偏亮
 *       power 大（如 5）  → 亮边又细又锐，只剩轮廓
 *
 * 常见用途：全息、玻璃、能量罩、选中高亮（不改模型也能“亮边”）。
 * 下一课 08-hologram 就是在本课 Fresnel 上再叠扫描线。
 */

import { addSlider } from '../createScene.js'

export const meta = {
  id: '06-fresnel',
  title: '06 · Fresnel 边缘光',
  stage: '阶段3',
  desc: '视角掠射时边缘更亮。全息、玻璃感、选中高亮常用。',
  qa: [
    {
      q: 'Fresnel 直觉是什么？',
      a: '视线与法线夹角越大（越擦边），反射/边缘光越强。用 pow(1.0 - dot(N,V), power)。',
    },
    {
      q: '为什么要 normalize？',
      a: '插值后的法线/视线长度不一定为 1，点乘前必须归一化，否则结果漂。',
    },
    {
      q: '和机器人选中高亮有什么关系？',
      a: '给选中连杆加 fresnel 发光，不改模型几何也能「亮边」提示。',
    },
  ],
}

/**
 * 顶点着色器
 *
 * 任务：把“世界空间位置”和“世界空间法线”传给片元，
 * 因为 Fresnel 的 N、V 必须在同一坐标系里比较才有意义。
 *
 * 为什么用世界空间？
 *   cameraPosition（Three.js 内置）是世界空间下的相机坐标，
 *   所以 N、顶点位置也要变到世界空间，才能算 V = camera - pos。
 */
const vertexShader = /* glsl */ `
varying vec3 vWorldNormal;
varying vec3 vWorldPos;

void main() {
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vWorldPos = worldPos.xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

const vertexShader1 =`
varying vec3 vWorldNormal;
varying vec3 vWorldPos;
void main(){
    vec4 worldPos = modelMatrix * vec4(position,1.0);
    vWorldNormal = normalize(mat3(modelMatrix)*normal);

    vec3 worldPos = modelMatrix *vec4(position,1.0);
    vWorldNormal = normalize(mat3(modelMatrix)*normal);
    vWorldPos = worldPos.xyz;
    





}


`

/**
 * 片元着色器 —— Fresnel 发生的地方
 *
 * 每个像素都会跑一遍：算出该点的 fresnel 系数，再用它在
 * “底色 uBase” 和 “边缘光色 uGlow” 之间插值。
 */
const fragmentShader = /* glsl */ `
uniform vec3 uBase;
uniform vec3 uGlow;
uniform float uPower;
uniform float uIntensity;

varying vec3 vWorldNormal;
varying vec3 vWorldPos;

void main() {
  // ★ 关键：varying 在三角形上是插值出来的，长度会偏离 1。
  //   不 normalize 的话，dot(N,V) 会漂，边缘光忽亮忽暗。
  vec3 N = normalize(vWorldNormal);
  // 视线方向 V：从表面指向相机（注意方向：相机 - 表面点）
  // cameraPosition 是 Three.js ShaderMaterial 自动提供的内置 uniform。
  vec3 V = normalize(cameraPosition - vWorldPos);

  // ---------- Fresnel 核心三步 ----------
  // 1) dot(N,V)：正对 ≈1，擦边 ≈0；max(...,0) 防止背面点乘为负
  // 2) 1.0 - ...：翻成「擦边才大」
  // 3) pow(..., uPower)：用指数收窄/加宽亮边
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), uPower);

  // fresnel * uIntensity 作为 mix 的权重：
  //   正对 → 权重≈0 → 更接近 uBase
  //   擦边 → 权重大 → 更接近 uGlow
  vec3 color = mix(uBase, uGlow, fresnel * uIntensity);

  gl_FragColor = vec4(color, 1.0);
}
`
const fragmentShader1=`
uniform  vec3 uBase;
uniform  vec3 uGlow;
uniform float uPower;
uniform flaot uIntensity;

varying vec3 vWorldNormal;
varying vec3 vWorldPos;

void main(){
   vec3 N= normalize（vWorldNormal）;

   vec3 V= normalize(cameraPosition - vWorldPos);


   float fresnel = pow(1.0 - max(dot(N，U)，0.0),uPower);


   vec3 color = mix(uBase,uGrow,fresnel * uIntensity);
   gl_FragColor =vec4(color,1.0)




}






`





export function create(host, ui) {
  const { THREE, scene, addGrid, start } = host
  addGrid()

  // 与 fragmentShader 里的 uniform 一一对应；拖滑条时只改 .value
  const uniforms = {
    uBase: { value: new THREE.Color('#1b263b') }, // 深蓝底
    uGlow: { value: new THREE.Color('#4cc9f0') }, // 青蓝边缘光
    uPower: { value: 2.5 },
    uIntensity: { value: 1.4 },
  }

  // TorusKnot：弯曲表面法线变化丰富，Fresnel 亮边特别明显；
  // 若换成 Box，只有棱角附近会亮，效果没那么好看。
  const mesh = new THREE.Mesh(
    new THREE.TorusKnotGeometry(0.7, 0.22, 160, 24),
    new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms }),
  )
  scene.add(mesh)

  // Power：调 fresnel 指数 → 亮边宽窄
  addSlider(ui, {
    label: 'Power',
    min: 0.5,
    max: 6,
    step: 0.1,
    value: 2.5,
    onChange: (v) => {
      uniforms.uPower.value = v
    },
  })
  // 强度：整体放大边缘光（可 >1，mix 权重会被钳到视觉上更“爆”）
  addSlider(ui, {
    label: '强度',
    min: 0,
    max: 3,
    step: 0.05,
    value: 1.4,
    onChange: (v) => {
      uniforms.uIntensity.value = v
    },
  })

  // 慢转：让你从不同角度观察同一表面的 Fresnel 变化
  start((t) => {
    mesh.rotation.y = t * 0.45
    mesh.rotation.x = t * 0.2
  })
}
