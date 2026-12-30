import './style.css'
import { createSceneHost } from './createScene.js'

import * as demo01 from './demos/01-basics.js'
import * as demo02 from './demos/02-uv.js'
import * as demo03 from './demos/03-time.js'
import * as demo04 from './demos/04-wave.js'
import * as demo05 from './demos/05-texture.js'
import * as demo06 from './demos/06-fresnel.js'
import * as demo07 from './demos/07-dissolve.js'
import * as demo08 from './demos/08-hologram.js'
import * as demo09 from './demos/09-highlight.js'
import * as demo10 from './demos/10-postprocess.js'
import * as demo11 from './demos/11-gpu-pick.js'
import * as demo12 from './demos/12-ripple.js'
import * as demo13 from './demos/13-lighting.js'
import * as demo14 from './demos/14-clipping.js'
import * as demo15 from './demos/15-noise-map.js'
import * as demo16 from './demos/16-framebuffer-texture.js'
import * as demo17 from './demos/17-gltf.js'
import * as demo18 from './demos/18-shadows-env.js'
import * as demo19 from './demos/19-instancing.js'
import * as demo20 from './demos/20-mirror-rt.js'
import * as demo21 from './demos/21-pc-annotate.js'
import * as demo22 from './demos/22-pc-shader.js'
import * as demo23 from './demos/23-ext-inputs.js'
import * as demo24 from './demos/24-flame.js'
import * as demo25 from './demos/25-flame-volume.js'
import * as demo26 from './demos/26-face-winding.js'
import * as demo27 from './demos/27-world-box.js'
import * as demo28 from './demos/28-count-in-box.js'
import * as demo29 from './demos/29-shrink-fit.js'
import * as demo30 from './demos/30-yaw-search.js'

const demos = [
  demo01,
  demo02,
  demo03,
  demo04,
  demo05,
  demo06,
  demo07,
  demo08,
  demo09,
  demo10,
  demo11,
  demo12,
  demo13,
  demo14,
  demo15,
  demo16,
  demo17,
  demo18,
  demo19,
  demo20,
  demo21,
  demo22,
  demo23,
  demo24,
  demo25,
  demo26,
  demo27,
  demo28,
  demo29,
  demo30,
]

const nav = document.getElementById('demo-nav')
const hostEl = document.getElementById('canvas-host')
const titleEl = document.getElementById('demo-title')
const descEl = document.getElementById('demo-desc')
const controlsEl = document.getElementById('controls')
const qaPanel = document.getElementById('qa-panel')
const qaBody = document.getElementById('qa-body')
const toggleQa = document.getElementById('toggle-qa')
const closeQa = document.getElementById('close-qa')

let currentHost = null
let currentId = null
let cleanupExtra = null

function renderNav() {
  nav.innerHTML = ''
  demos.forEach((d) => {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.dataset.id = d.meta.id
    btn.innerHTML = `<span class="tag">${d.meta.stage}</span>${d.meta.title}`
    btn.addEventListener('click', () => loadDemo(d.meta.id))
    nav.appendChild(btn)
  })
}

function setActiveNav(id) {
  nav.querySelectorAll('button').forEach((b) => {
    b.classList.toggle('active', b.dataset.id === id)
  })
}

function renderQa(list) {
  qaBody.innerHTML = ''
  list.forEach((item, i) => {
    const wrap = document.createElement('article')
    wrap.className = 'qa-item'
    wrap.innerHTML = `<h3>Q${i + 1}. ${item.q}</h3><p class="answer">${item.a}</p>`
    qaBody.appendChild(wrap)
  })
}

function loadDemo(id) {
  const demo = demos.find((d) => d.meta.id === id)
  if (!demo) return

  if (cleanupExtra) {
    cleanupExtra()
    cleanupExtra = null
  }
  if (currentHost) {
    currentHost.dispose()
    currentHost = null
  }
  hostEl.innerHTML = ''
  controlsEl.innerHTML = ''

  currentId = id
  setActiveNav(id)
  titleEl.textContent = demo.meta.title
  descEl.textContent = demo.meta.desc
  renderQa(demo.meta.qa)

  currentHost = createSceneHost(hostEl)
  demo.create(currentHost, controlsEl)

  // 支持 demo 注册额外清理（如 pointer 监听）
  if (typeof currentHost._extraCleanup === 'function') {
    cleanupExtra = currentHost._extraCleanup
  }

  history.replaceState(null, '', `#${id}`)
}

toggleQa.addEventListener('click', () => {
  qaPanel.classList.toggle('hidden')
  toggleQa.textContent = qaPanel.classList.contains('hidden') ? '显示问答' : '隐藏问答'
})
closeQa.addEventListener('click', () => {
  qaPanel.classList.add('hidden')
  toggleQa.textContent = '显示问答'
})

renderNav()
const initial = location.hash.replace('#', '') || demos[0].meta.id
loadDemo(initial)
