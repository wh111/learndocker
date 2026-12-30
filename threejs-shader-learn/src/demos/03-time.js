/**
 * Demo 03 — uTime 呼吸色
 */
import { addSlider } from '../createScene.js'

export const meta = {
  id: '03-time',
  title: '03 · 时间动画 uTime',
  stage: '阶段1',
  desc: 'CPU 每帧把时间塞进 uniform，GPU 用 sin(uTime) 做呼吸灯。',
  qa: [
    {
      q: 'uniform 是什么？',
      a: 'CPU → GPU 的全局参数。所有顶点/片元共享同一份值，例如 uTime、uColor。',
    },
    {
      q: '动画不动最常见原因？',
      a: '忘了在 JS 里更新 uniforms.uTime.value = t。Shader 自己不会长出时间。',
    },
    {
      q: 'attribute / varying / uniform 区别？',
      a: 'attribute：每个顶点不同（position/uv）。varying：顶点→片元插值。uniform：整帧常量。',
    },
  ],
}

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);


}
`


const fragmentShader = /* glsl */ `
varying vec2 vUv;
uniform float uTime;
uniform float uSpeed;
uniform vec3 uColorA;
uniform vec3 uColorB;

void main() {
  float pulse = 0.5 + 0.5 * sin(uTime * uSpeed);
  vec3 color = mix(uColorA, uColorB, pulse);
  // 边缘稍暗，更有球体感
  float rim = smoothstep(0.0, 0.85, length(vUv - 0.5));
  color *= 1.0 - rim * 0.35;
  gl_FragColor = vec4(color, 1.0); 
}
`
const fragmentShader1 =  `
varying vec2 vUv;
uniform float uTime;
uniform float uSpeed;
uniform  vec3 uColorA;
uniform vec3 uColorB;
void main(){
  float  pulse =0.5 + 0.5*sin(uTime*uSpeed)
  vec3 color=min(uColorA,uColorB,pulse);

  float rim = smoothstep(0.0,0.85，length(vUv-0.5));


  color *= 1.0 -rim *0.35;
  gl_FragColor =vec4(color,1.0);


}


`
export function create(host, ui) {
  const { THREE, scene, addGrid, start } = host
  addGrid()

  const uniforms = {
    uTime: { value: 0 },
    uSpeed: { value: 2.0 },
    uColorA: { value: new THREE.Color('#fff') },
    uColorB: { value: new THREE.Color('#4cc9f0') },
  }

  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.1, 64, 64),
    new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms }),
  )
  scene.add(mesh)

  addSlider(ui, {
    label: '速度',
    min: 0.2,
    max: 6,
    step: 0.1,
    value: 2,
    onChange: (v) => {
      uniforms.uSpeed.value = v
    },
  })

  start((t) => {
    uniforms.uTime.value = t
    mesh.rotation.y = t * 0.25
  })
}
