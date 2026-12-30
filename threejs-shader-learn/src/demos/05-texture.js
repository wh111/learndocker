/**
 * Demo 05 — 贴图采样
 */
import { addSlider, createCheckerTexture } from '../createScene.js'

export const meta = {
  id: '05-texture',
  title: '05 · 贴图采样',
  stage: '阶段2',
  desc: 'Fragment 里 texture2D(uMap, vUv) 采样。可用 UV 缩放做重复贴图。',
  qa: [
    {
      q: 'texture2D / texture 做什么？',
      a: '按 UV 从贴图取颜色。Three.js WebGL1 常用 texture2D，WebGL2 可用 texture。',
    },
    {
      q: 'uv 和 texture2D 是一回事吗？',
      a: '不是。uv/vUv 是坐标（attribute→varying）；texture2D(sampler, uv) 才是查贴图。',
    },
    {
      q: '贴图全黑或花屏常见原因？',
      a: '没传 uv、uniforms 名不匹配、纹理未设置、或 colorSpace 不对。',
    },
    {
      q: '为什么用 CanvasTexture？',
      a: '本课不依赖外部图片，程序生成棋盘格，方便离线运行。',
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
const vShader=`
varying vec2 vUv;
void main(){
    vUv=uv;
    gl_Position= projectionMatrix *modelViewMatrix* vec4(position,1.0);
}
`

const fragmentShader = /* glsl */ `
uniform sampler2D uMap;
uniform float uRepeat;
uniform float uMixSolid;
uniform vec3 uTint;
varying vec2 vUv;

void main() {
  vec2 uv = vUv * uRepeat;
  vec4 tex = texture2D(uMap, uv);
  vec3 color = mix(tex.rgb, uTint, uMixSolid);
  gl_FragColor = vec4(color, 1.0);
}
`
const fShader =`
uniform  sampler2D uMap;
uniform float uRepeat;
uniform float uMixSolid; 
uniform  vec3 uTint;
varying vec2 vUv;
void main(){
    vec2 uv =vUv*uRepeat;
    vec4 tex = texture2D(uMap,uv)
    vec3 color =mix(tex.rgb,uTint)
    



}




`


export function create(host, ui) {
  const { THREE, scene, addDefaultLights, addGrid, start } = host
  addDefaultLights()
  addGrid()

  const map = createCheckerTexture()
  const uniforms = {
    uMap: { value: map },
    uRepeat: { value: 2.0 },
    uMixSolid: { value: 0.0 },
    uTint: { value: new THREE.Color('#80ed99') },
  }

  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 1.5, 1.5),
    new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms }),
  )
  scene.add(mesh)

  addSlider(ui, {
    label: 'UV 重复',
    min: 1,
    max: 8,
    step: 1,
    value: 2,
    onChange: (v) => {
      uniforms.uRepeat.value = v
    },
  })
  addSlider(ui, {
    label: '混纯色',
    min: 0,
    max: 1,
    step: 0.01,
    value: 0,
    onChange: (v) => {
      uniforms.uMixSolid.value = v
    },
  })

  start((t) => {
    mesh.rotation.y = t * 0.4
  })
}
