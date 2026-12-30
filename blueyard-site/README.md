# BlueYard.com — 前端构建产物镜像

从 https://blueyard.com/ 抓取的**线上构建产物**（打包压缩后的 JS/CSS + WebGL 资源）。

> Unseen Studio 的原始工程源码**未公开**，这里拿到的是 minify 后的生产包，适合对照学习，不能当完整可开发源码用。

## 已确认技术栈

| 技术 | 证据 |
|------|------|
| Nuxt | `/_nuxt/`、`_payload.json` |
| Three.js | `WebGLRenderer`、`THREE` |
| Theatre.js | `/webgl/theatre/blueyard/state.json` |
| GSAP | bundle 中大量引用 |
| Lenis | 平滑滚动 |
| Sanity CMS | `cdn.sanity.io` 内容图 |
| KTX2 / Basis | 压缩贴图 |
| 自定义 `.unseen` | `webgl/crypto-orb.unseen`（工作室自定义格式） |

## 目录

```
blueyard-site/
  README.md
  site/
    index.html
    _nuxt/                 # 打包 JS/CSS（主逻辑在 DMtH1R3f.js ~1.9MB）
    webgl/
      models/*.glb         # 分区 3D 模型
      textures/            # jpg/png/ktx2 环境与细节贴图
      theatre/.../state.json
      crypto-orb.unseen
```

约 19MB。

## 本地预览

```bash
cd /home/wujie/work/docker-learn/blueyard-site/site
npx --yes serve .
```

部分 Logo 仍走 Sanity CDN，需联网。

## 学习建议

1. 用 `webgl/models/*.glb` 在 https://gltf.report 或 Blender 里看模型结构
2. 打开 `webgl/theatre/blueyard/state.json` 看动画时间轴数据
3. 对 `_nuxt/DMtH1R3f.js` 做 prettier/反混淆，搜索 `fluid` / `ShaderMaterial` 看流体实现
