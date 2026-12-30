/**
 * Demo 13 — 光照反射（Lambert 漫反射 + Blinn-Phong 高光）
 *
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 * 和「只有 Fresnel」的差别
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 *
 * Fresnel（06）：看边缘亮不亮（视线 V vs 法线 N）
 * 本课光照：看灯光照过来亮不亮（光线 L vs 法线 N）+ 高光反射
 *
 * 经典三分量（Phong / Blinn-Phong 家族）：
 *   1) Ambient  环境光：到处一点点底亮，避免背面全黑
 *   2) Diffuse  漫反射：dot(N, L)，正面朝光更亮（你贴的那段 v_diffuse）
 *   3) Specular 高光：朝相机看过去，高光点像金属反光
 *
 * Blinn-Phong 高光（本课用）：
 *   H = normalize(L + V)     // 半角向量
 *   spec = pow(max(dot(N, H), 0), shininess)
 *
 * 空间：全部在世界空间算（和 06 一样），L / N / V 必须同一空间。
 */

import { addSlider } from '../createScene.js'

export const meta = {
  id: '13-lighting',
  title: '13 · 光照反射',
  stage: '阶段3',
  desc: 'Ambient + Diffuse + Specular。对照原生 GLSL 的 light_dir / normal_matrix 写法。',
  qa: [
    {
      q: 'Diffuse 的 dot(N,L) 是什么？',
      a: '法线与光线夹角的余弦。正对光源≈1（亮），侧光变小，背光 max 成 0。',
    },
    {
      q: 'Specular 高光怎么来？',
      a: 'Blinn：半角 H=normalize(L+V)，pow(dot(N,H), shininess)。shininess 越大高光越尖。',
    },
    {
      q: '和 mvp / normal_matrix 那套怎么对应？',
      a: '那边灯光在眼空间用 normal_matrix；这边用世界空间 modelMatrix + 世界光方向，本质一样。',
    },
  ],
}

const vertexShader = /* glsl */ `
varying vec3 vWorldNormal;
varying vec3 vWorldPos;

void main() {
  // 位置：局部 → 世界（给片元算视线 V）
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vWorldPos = worldPos.xyz;

  // 法线：局部 → 世界（均匀缩放简化；完整应用 inverse-transpose）
  // 对应你贴的：normalize(normal_matrix * a_normal)
  vWorldNormal = normalize(mat3(modelMatrix) * normal);


  gl_Position = projectionMatrix * viewMatrix * worldPos;




  vec4 worldPos = modelMatrix * vec4(position,1.0);
  vWorldPos = worldPos.xyz;

  vWorldNormal = normalize(mat3(modelMatrix)*normal);
  
  gl_Position =projectionMatrix*viewMatrix *worldPos ;




}
`

const fragmentShader = /* glsl */ `
uniform vec3 uColor;       // 物体固有色
uniform vec3 uLightDir;    // 世界空间光方向（指向光源的方向，已单位化）
uniform vec3 uLightColor;  // 光颜色
uniform float uAmbient;    // 环境光强度 0~1
uniform float uSpecStrength; // 高光强度
uniform float uShininess;  // 高光锐度（越大越尖）

varying vec3 vWorldNormal;
varying vec3 vWorldPos;

void main() {
  // 插值后必须再 normalize（和 Fresnel 课同一原因）
  vec3 N = normalize(vWorldNormal);
  // L：光线方向（约定从表面指向光源）
  vec3 L = normalize(uLightDir);
  // V：视线（表面 → 相机）
  vec3 V = normalize(cameraPosition - vWorldPos);

  // ---------- 1) Ambient ----------
  vec3 ambient = uColor * uAmbient;

  // ---------- 2) Diffuse（Lambert）----------
  // 对应你贴的：v_diffuse = max(dot(ec_light_dir, ec_normal), 0.0)
  float diff = max(dot(N, L), 0.0);
  vec3 diffuse = uColor * uLightColor * diff;

  // ---------- 3) Specular（Blinn-Phong 高光反射）----------
  // H 干什么：光线与视线的角平分方向；N 越对齐 H，高光越强
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), uShininess);
  // 背光面不要高光
  spec *= step(0.0, diff);
  vec3 specular = uLightColor * spec * uSpecStrength;

  vec3 color = ambient + diffuse + specular;
  gl_FragColor = vec4(color, 1.0);


  vec3 N=normalize(vWorldNormal);
  vec3 L=normalize(uLightDir);
  vec3 V=normalize(cameraPosition - vWorldPos);

  vec3 ambient = uColer *nAmbient

  float diff= max(dot(N,L),0.0)
  vec3 diffuse =uColor * uLightColor *diff;
  float  diff =max(dot(N,L),0.0)
  vec3 diffuse = uColor * uLightColor*diff

  vec3 H= normalize(L+v) //高光反射 是 入射角 和相机向量的一半  

  float s[ec =pow(max(dot(N,H),0.0)),uShininess)

  spec *= step(0.0,diff);
  vec3  specular = uLightColor *spec *uSpecStrength;

   vec3 color = ambient  +diffuse +specular
    gl_FragColor = vec4(color,1.0);

    

  









  










}
`

export function create(host, ui) {
  const { THREE, scene, addGrid, start } = host
  addGrid()

  // 光方向：世界空间，从场景指向「太阳」一侧
  const lightDir = new THREE.Vector3(0.6, 0.85, 0.4).normalize()

  const uniforms = {
    uColor: { value: new THREE.Color('#4cc9f0') },
    uLightDir: { value: lightDir.clone() },
    uLightColor: { value: new THREE.Color('#ffffff') },
    uAmbient: { value: 0.18 },
    uSpecStrength: { value: 0.85 },
    uShininess: { value: 48 },
  }

  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.05, 64, 64),
    new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms }),
  )
  scene.add(mesh)

  // 小黄球：示意光大致从哪边来（不是真实灯光物体，只是方向提示）
  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xffe066 }),
  )
  scene.add(sun)

  addSlider(ui, {
    label: '环境光',
    min: 0,
    max: 0.6,
    step: 0.01,
    value: 0.18,
    onChange: (v) => {
      uniforms.uAmbient.value = v
    },
  })
  addSlider(ui, {
    label: '高光强度',
    min: 0,
    max: 2,
    step: 0.05,
    value: 0.85,
    onChange: (v) => {
      uniforms.uSpecStrength.value = v
    },
  })
  addSlider(ui, {
    label: '高光锐度',
    min: 4,
    max: 128,
    step: 1,
    value: 48,
    onChange: (v) => {
      uniforms.uShininess.value = v
    },
  })
  addSlider(ui, {
    label: '绕光旋转',
    min: 0,
    max: Math.PI * 2,
    step: 0.05,
    value: 0,
    onChange: (v) => {
      // 绕 Y 转光方向，观察漫反射/高光怎么跟着走
      const d = new THREE.Vector3(Math.sin(v) * 0.75, 0.85, Math.cos(v) * 0.75).normalize()
      uniforms.uLightDir.value.copy(d)
      sun.position.copy(d.clone().multiplyScalar(2.4))
    },
  })

  const tip = document.createElement('p')
  tip.style.cssText = 'margin:8px 0 0;color:#9aa8c7;font-size:0.85rem'
  tip.textContent = '拖「绕光旋转」看漫反射明暗 + 高光点移动；锐度越大高光越尖'
  ui.appendChild(tip)

  // 初始小太阳位置
  sun.position.copy(lightDir.clone().multiplyScalar(2.4))
  host.camera.position.set(2.6, 1.6, 3.2)

  start((t) => {
    mesh.rotation.y = t * 0.25
  })
}
