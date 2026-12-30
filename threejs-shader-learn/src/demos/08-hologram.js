/**
 * Demo 08 — 全息扫描线
 *
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 * 核心思路（全息感从哪来？）
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 *
 * 叠三层效果，再靠「半透明 + 加法混合」做出发光投影感：
 *
 *   1) Fresnel 边缘光（来自 06）→ 轮廓更亮，像能量罩
 *   2) 扫描亮线（世界坐标 y + 时间）→ 一条上下扫的高亮带
 *   3) UV 细条纹（step 硬切）→ 轻微电视扫描线纹理
 *
 * 最终透明度 alpha = 底透明度 + fresnel + 扫描线 + 细条纹
 * 颜色也随 fresnel / 扫描线一起变亮。
 *
 * 和 06 的关系：06 只做边缘色；08 把边缘光当「发光强度」，
 * 再叠运动条纹 + 透明混合，才像全息投影。
 */

import { addSlider } from '../createScene.js'

export const meta = {
  id: '08-hologram',
  title: '08 · 全息扫描线',
  stage: '阶段3',
  desc: 'Fresnel + 扫描线 + 透明混合。科幻 UI / 机器人投影常用套路。',
  qa: [
    {
      q: 'transparent + blending 要注意什么？',
      a: '开启 transparent，注意深度写入(depthWrite)常关掉，避免半透明排序问题。',
    },
    {
      q: '扫描线怎么做？',
      a: '用世界坐标或 UV 的某一轴 + fract(y * freq - time) 得到条纹，再乘强度。',
    },
    {
      q: 'mix / step 怎么用？',
      a: 'mix(a,b,t) 插值；step(edge,x) 硬阈值。扫描亮线可用 smoothstep 做软边。',
    },
  ],
}

/**
 * 顶点着色器
 *
 * 【main 干什么的】每个顶点：传 UV、世界位置、世界法线给片元。
 *   · UV          → 细条纹用
 *   · 世界位置 y  → 扫描线沿高度扫
 *   · 世界法线    → Fresnel 用（要和 cameraPosition 同一空间）
 */
const vertexShader = /* glsl */ `
varying vec3 vWorldNormal;
varying vec3 vWorldPos;
varying vec2 vUv;

void main() {
  vUv = uv;

  // modelMatrix 干什么：局部坐标 → 世界坐标
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vWorldPos = worldPos.xyz;

  // mat3(modelMatrix) 干什么：只取旋转/缩放，用法线变换（丢掉平移）
  // normalize 干什么：保证法线长度为 1（片元里插值后还要再 normalize）
  vWorldNormal = normalize(mat3(modelMatrix) * normal);

  // projection * view 干什么：世界 → 裁剪，写出屏幕位置
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`
const vertexShader1=`
  varying vec vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;


  void main(){
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`



/**
 * 片元着色器 —— Fresnel + 扫描线 + 细条纹 → 半透明发光色
 */
const fragmentShader = /* glsl */ `
uniform float uTime;       // 时间：驱动扫描线和细条纹运动
uniform float uScanSpeed;  // 扫描带移动速度
uniform float uScanFreq;   // 沿 y 方向几条周期（越大条带越密）
uniform float uOpacity;    // 整体透明度倍率
uniform vec3 uColor;       // 全息主色
varying vec3 vWorldNormal;
varying vec3 vWorldPos;
varying vec2 vUv;

void main() {
  // ---------- 1) Fresnel（和 06 同一套路）----------
  // normalize 干什么：插值后长度会漂，点乘前必须再归一化
  vec3 N = normalize(vWorldNormal);
  // V：从表面指向相机；cameraPosition 是 Three 内置世界坐标相机位置
  vec3 V = normalize(cameraPosition - vWorldPos);
  // pow / max / dot 干什么：见 06。擦边亮、正对暗。
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.2);

  // ---------- 2) 扫描亮线（沿世界高度上下扫）----------
  // fract(x) 干什么：取小数部分，把值卷回 0~1，形成周期循环
  // vWorldPos.y * uScanFreq：高度方向重复多少次
  // - uTime * uScanSpeed：随时间平移 → 看起来在扫
  float scan = fract(vWorldPos.y * uScanFreq - uTime * uScanSpeed);

  // abs(scan - 0.5) 干什么：离 0.5 越近越小 → 一条带的中心
  // smoothstep(0.15, 0.0, x) 干什么：
  //   x 从 0.15→0 时结果从 0→1（注意边界反着写，得到“中心亮、两侧灭”）
  //   也就是软边高亮扫描带
  float line = smoothstep(0.15, 0.0, abs(scan - 0.5));

  // ---------- 3) 细扫描条纹（电视线感）----------
  // step(edge, x) 干什么：x < edge → 0，否则 → 1（硬切，无软边）
  // fract(vUv.y * 40 + time)：UV 竖直方向切 40 条，再滚动
  // 结果 stripes 只有 0 或 1，叠一点点透明度当纹理噪点/条纹
  float stripes = step(0.5, fract(vUv.y * 40.0 + uTime));

  // ---------- 合成透明度 ----------
  // 底 0.15：再淡也看得见一点
  // fresnel * 0.75：边缘更不透明（更亮）
  // line * 0.55：扫描带更实
  // stripes * 0.08：细纹轻微闪烁
  // 最后 * uOpacity：整体旋钮
  float alpha = (0.15 + fresnel * 0.75 + line * 0.55 + stripes * 0.08) * uOpacity;

  // 颜色：底亮度 + 边缘光 + 扫描带一起提亮
  vec3 color = uColor * (0.55 + fresnel + line);

  // clamp 干什么：把 alpha 钳在 0~1，避免超过 1 出怪结果
  gl_FragColor = vec4(color, clamp(alpha, 0.0, 1.0));
}
`
const fragmentShader1=`
    uniform float uTime;  // 时间：驱动扫描线和细条纹运动
    uniform float uScanSpeed;  //扫描带移动速度
    uniform float uScanFreq;  //沿y 方向几条周是
    uniform float uOpacity; // 整体透明beilu
    varying vec2 vUv;
    varying vec3 vWorldNormal;
    varying vec3 vWorldPos;
    void main(){
       vec3 N=normalize(vWorldNormal);
       vec3 V=normalize(cameraPosition-vWorldPos)
      
       float fresnel = pow(1.0-max(dot(N,V),0.0),2.2) //dot N V  正对相机的面值小 
       float scan= fract(vWorldPos.y * uScanFreq - uTime *uScanSpeed)
       float line= smoothstep(0.15,0.0,abs(scan-0.5));

       float stripes=step(0.5,fract(vUv.y*40.0+uTime));

       float alpha =(0.15+fresnel*0.75 + line*0.55 +stripes*0.08 )*uOpacity;
       vec3 color =uColor*(0.55+frasnel +line);


       gl_FragColor = vec4(color,clamp(alpha,0.0,1.0));


       




    
    }





`

export function create(host, ui) {
  const { THREE, scene, addGrid, start } = host
  addGrid()

  const uniforms = {
    uTime: { value: 0 },
    uScanSpeed: { value: 0.6 },
    uScanFreq: { value: 1.8 },
    uOpacity: { value: 0.9 },
    uColor: { value: new THREE.Color('#4cc9f0') },
  }

  // open-ended 空心圆柱（最后 true）：像能量罩筒，能看见里面的 core
  // transparent: true     —— 启用 alpha
  // depthWrite: false     —— 半透明通常关深度写入，减少排序花屏
  // DoubleSide            —— 内外都能看见罩子
  // AdditiveBlending      —— 加法混合：颜色往亮里叠，更像发光全息
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.7, 0.7, 2.0, 48, 1, true),
    new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }),
  )
  scene.add(mesh)

  // 内部深色实体：对比用，衬出外层半透明全息罩
  const core = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.35, 1.6, 24),
    new THREE.MeshBasicMaterial({ color: 0x1b263b }),
  )
  scene.add(core)

  addSlider(ui, {
    label: '扫描速度',
    min: 0,
    max: 2,
    step: 0.05,
    value: 0.6,
    onChange: (v) => {
      uniforms.uScanSpeed.value = v
    },
  })
  addSlider(ui, {
    label: '透明度',
    min: 0.2,
    max: 1,
    step: 0.01,
    value: 0.9,
    onChange: (v) => {
      uniforms.uOpacity.value = v
    },
  })

  // 每帧写入时间，驱动 fract(... - time) 动起来
  start((t) => {
    uniforms.uTime.value = t
    mesh.rotation.y = t * 0.3
  })
}
