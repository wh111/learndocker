import { Container, Graphics, Text } from 'pixi.js'

const COLORS = {
  normal: { fill: 0x3fb950, stroke: 0x3fb950, fillAlpha: 0.06 },
  selected: { fill: 0x58a6ff, stroke: 0x58a6ff, fillAlpha: 0.08 },
  preview: { fill: 0xf0883e, stroke: 0xf0883e, fillAlpha: 0.12 },
}

/**
 * GPU 框图层：已保存框合并进一个 Graphics（一次 tessellate / GPU draw），
 * 拖拽预览单独一层，拖动时只 dirty 预览层。
 */
export class BoxLayer {
  constructor() {
    this.container = new Container()
    this.savedGfx = new Graphics()
    this.previewGfx = new Graphics()
    this.labelLayer = new Container()
    this.container.addChild(this.savedGfx, this.previewGfx, this.labelLayer)

    /** @type {{ id: number, x: number, y: number, w: number, h: number }[]} */
    this.boxes = []
    this.selectedId = null
    this._selectedLabel = null
  }

  setBoxes(boxes, selectedId) {
    this.boxes = boxes
    this.selectedId = selectedId
    this.rebuildSaved()
    this.rebuildLabel()
  }

  rebuildSaved() {
    const g = this.savedGfx
    g.clear()
    for (const b of this.boxes) {
      const style = b.id === this.selectedId ? COLORS.selected : COLORS.normal
      g.rect(b.x, b.y, b.w, b.h)
        .fill({ color: style.fill, alpha: style.fillAlpha })
        .stroke({ width: b.id === this.selectedId ? 3 : 2, color: style.stroke })
    }
  }

  rebuildLabel() {
    this.labelLayer.removeChildren()
    this._selectedLabel = null
    if (this.selectedId == null) return
    const b = this.boxes.find((box) => box.id === this.selectedId)
    if (!b) return
    const label = new Text({
      text: `#${b.id}`,
      style: { fontFamily: 'system-ui, sans-serif', fontSize: 12, fill: 0x58a6ff },
    })
    label.position.set(b.x + 4, Math.max(0, b.y - 16))
    this.labelLayer.addChild(label)
    this._selectedLabel = label
  }

  /** @param {{ x: number, y: number, w: number, h: number } | null} rect */
  setPreview(rect) {
    const g = this.previewGfx
    g.clear()
    if (!rect || rect.w <= 2 || rect.h <= 2) return
    const s = COLORS.preview
    g.rect(rect.x, rect.y, rect.w, rect.h)
      .fill({ color: s.fill, alpha: s.fillAlpha })
      .stroke({ width: 2, color: s.stroke })
  }

  clearPreview() {
    this.previewGfx.clear()
  }
}
