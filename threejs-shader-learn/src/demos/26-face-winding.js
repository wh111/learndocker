/**
 * Demo 26 — 正面 / 反面（顶点绕序 & 面剔除）
 * 用立方体 + 竖立纸片，直观感受从外面看 / 绕到背面看。
 */
import { addSlider } from '../createScene.js'

export const meta = {
  id: '26-face-winding',
  title: '26 · 正面 / 反面',
  stage: '阶段1',
  desc: '立方体 + 纸片：绿=正面 红=反面。绕物体转一圈，切换 FrontSide/BackSide。',
  qa: [
    {
      q: '什么叫正面 / 反面？',
      a: '每个三角面有内外两侧。从相机看，顶点逆时针(CCW)那一侧叫正面，顺时针(CW)叫反面。',
    },
    {
      q: '立方体为什么外面全是绿？',
      a: 'Box 每个面朝外，从外面看永远对着正面。FrontSide 时就像正常实心立方体。',
    },
    {
      q: '纸片为什么绕到后面变红？',
      a: '纸很薄，背面只有反面。DoubleSide 时背面画出来是红；FrontSide 时背面直接被剔除看不见。',
    },
    {
      q: 'BackSide 时立方体为什么消失了？',
      a: '从外面看立方体外壳全是正面，BackSide 只画反面 → 外面一片都不画，像隐形了。',
    },
  ],
}

function makeFacingMaterial(THREE, side = THREE.DoubleSide) {
  return new THREE.ShaderMaterial({
    side,
    vertexShader: /* glsl */ `
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      void main() {
        if (gl_FrontFacing) {
          gl_FragColor = vec4(0.15, 0.85, 0.45, 1.0); // 绿 = 正面
        } else {
          gl_FragColor = vec4(0.95, 0.25, 0.2, 1.0);  // 红 = 反面
        }
      }
    `,
  })
}

function makeLabel(THREE, text, color = '#ffffff') {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 64
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = color
  ctx.font = 'bold 36px system-ui'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 128, 34)
  const tex = new THREE.CanvasTexture(canvas)
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, transparent: true }),
  )
  sprite.scale.set(2.2, 0.55, 1)
  return sprite
}

export function create(host, ui) {
  const { THREE, scene, camera, addDefaultLights, addGrid, start } = host
  addDefaultLights()
  addGrid()

  camera.position.set(0, 2.2, 6.5)
  host.controls.target.set(0.6, 1.2, 0)

  const material = makeFacingMaterial(THREE, THREE.DoubleSide)

  // ── 实心立方体（封闭模型，外面永远是正面）──
  const cube = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), material)
  cube.position.set(0, 1.2, 0)
  scene.add(cube)

  const cubeEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(cube.geometry),
    new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 }),
  )
  cube.add(cubeEdges)

  const cubeLabel = makeLabel(THREE, '立方体 · 封闭外壳')
  cubeLabel.position.set(0, 2.5, 0)
  cube.add(cubeLabel)

  // ── 竖立纸片（很薄，能绕到背面）──
  const card = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.6), material)
  card.position.set(3.2, 1.5, 0)
  scene.add(card)

  const cardLabel = makeLabel(THREE, '纸片 · 绕到后面看', '#f0883e')
  cardLabel.position.set(0, 1.6, 0)
  card.add(cardLabel)

  // 纸片正面法线箭头（朝 +Z）
  const cardArrow = new THREE.ArrowHelper(
    new THREE.Vector3(0, 0, 1),
    new THREE.Vector3(0, 0, 0),
    1.2,
    0x58a6ff,
    0.2,
    0.12,
  )
  card.add(cardArrow)

  const titleRow = document.createElement('div')
  titleRow.className = 'face-legend'
  titleRow.innerHTML = `
    <p><strong>鼠标拖拽</strong>绕场景转一圈（像 Orbit 观察物体）。</p>
    <p><strong>立方体</strong>：从外面看每个面都是<strong>绿</strong>（正面）。切 BackSide 会从外面「消失」。</p>
    <p><strong>纸片</strong>：正面绿，<strong>绕到背面变红</strong>。切 FrontSide 背面直接被剔除。</p>
    <p><span class="chip green">绿 = 正面</span><span class="chip red">红 = 反面</span></p>
  `
  ui.appendChild(titleRow)

  const statusEl = document.createElement('p')
  statusEl.className = 'face-status'

  function setSide(mode) {
    material.side =
      mode === 'FrontSide'
        ? THREE.FrontSide
        : mode === 'BackSide'
          ? THREE.BackSide
          : THREE.DoubleSide
    const hints = {
      FrontSide: '只画正面：立方体正常；纸片背面消失',
      BackSide: '只画反面：立方体从外面消失；纸片背面变红可见',
      DoubleSide: '两面都画：立方体全绿；纸片正面绿背面红',
    }
    statusEl.textContent = `${mode} — ${hints[mode]}`
  }

  const sideRow = document.createElement('div')
  sideRow.className = 'btn-row'
  ;['FrontSide', 'BackSide', 'DoubleSide'].forEach((mode) => {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.textContent = mode
    btn.classList.toggle('active', mode === 'DoubleSide')
    btn.addEventListener('click', () => {
      sideRow.querySelectorAll('button').forEach((b) => b.classList.remove('active'))
      btn.classList.add('active')
      setSide(mode)
    })
    sideRow.appendChild(btn)
  })
  ui.appendChild(sideRow)
  ui.appendChild(statusEl)
  setSide('DoubleSide')

  addSlider(ui, {
    label: '纸片旋转 Y（模拟翻页）',
    min: -3.14,
    max: 3.14,
    step: 0.01,
    value: 0,
    onChange: (v) => {
      card.rotation.y = v
    },
  })

  start()
}
