/**
 * Demo 04 — 顶点波浪
 */
import { addSlider } from '../createScene.js'

export const meta = {
  id: '04-wave',
  title: '04 · 顶点波浪',
  stage: '阶段1-2',
  desc: '在 Vertex Shader 里改 position.z，Fragment 按高度上色。形变发生在顶点阶段。',
  qa: [
    {
      q: '为什么波浪要改顶点而不是片元？',
      a: '片元只能上色，不能真正移动网格顶点。几何形变必须在 Vertex（或改 geometry）完成。',
    },
    {
      q: 'PlaneGeometry 分段为什么要多？',
      a: '顶点少则波浪呈折线。widthSegments/heightSegments 越大，波纹越光滑。',
    },
    {
      q: 'gl_Position 常见写法？',
      a: 'projectionMatrix * modelViewMatrix * vec4(position, 1.0)，即 MVP 变换。',
    },
  ],
}

const vertexShader = /* glsl */ `
uniform float uTime;
uniform float uAmp;
uniform float uFreq;
varying float vHeight;
varying vec2 vUv;

void main() {
  vUv = uv;
  vec3 pos = position;
  float wave = sin(pos.x * uFreq + uTime * 2.0) * cos(pos.y * uFreq * 0.8 + uTime * 1.5);
  pos.z += wave * uAmp;
  vHeight = pos.z;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`
const vertexShader1 = /* glsl */ `
uniform float uTime;
uniform float uAmp;
uniform float uFreq;
varying float vHeight;
varying vec2 vUv;

void main() {
    vUv=uv;
    vec3 pos = position;

    float wave =sin(pos.x* uFreq + uTime +2.0) *cos(pos.y *uFreq*0.8 +uTime*1.5);
    pos.z+=wave*uAmp;


    vHeight = pos.z;

    gl_Position = projectionMatrix *modelViewMatrix *vec4(pos,1.0);

}
`

const fragmentShader = /* glsl */ `
varying float vHeight;
varying vec2 vUv;
uniform float uAmp;

void main() {
  float h = vHeight / max(uAmp, 0.0001);
  vec3 lowC = vec3(0.05, 0.15, 0.35);
  vec3 highC = vec3(0.3, 0.9, 1.0);
  vec3 color = mix(lowC, highC, 0.5 + 0.5 * h);
  gl_FragColor = vec4(color, 1.0);


}
`

const FShader =`
varying float vHeight;
varying vec2 vUv;
uniform float uAmp;

void main(){
      float h =vHeight / max(uAmp,0.0001);
      vec3 lowC =
       vec3(0.05,0.15,0.35);
      vec3 heghC = vec3(0.3,0.9.1.0);

      vec3 color = mix(lowC,highC,0.5+0.5*h);
      gl_FragColor = vec4(color,1.0)
      
}
`

export function create(host, ui) {
  const { THREE, scene, addGrid, start } = host
  addGrid()

  const uniforms = {
    uTime: { value: 0 },
    uAmp: { value: 0.25 },
    uFreq: { value: 3.0 },
  }

  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(3.5, 3.5, 80, 80),
    new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms,
      side: THREE.DoubleSide,
      wireframe: false,
    }),
  )
  mesh.rotation.x = -Math.PI * 0.42
  scene.add(mesh)
  host.camera.position.set(0, 2.2, 3.5)

  addSlider(ui, {
    label: '振幅',
    min: 0,
    max: 0.6,
    step: 0.01,
    value: 0.25,
    onChange: (v) => {
      uniforms.uAmp.value = v
    },
  })
  addSlider(ui, {
    label: '频率',
    min: 0.5,
    max: 8,
    step: 0.1,
    value: 3,
    onChange: (v) => {
      uniforms.uFreq.value = v
    },
  })
  addSlider(ui, {
    label: '线框(0/1)',
    min: 0,
    max: 1,
    step: 1,
    value: 0,
    onChange: (v) => {
      mesh.material.wireframe = v > 0.5
    },
  })

  start((t) => {
    uniforms.uTime.value = t
  })
}
