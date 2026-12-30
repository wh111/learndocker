/**
 * 点云框练习共用工具（需求 2/3/4 + Xtreme1 AI 对齐）
 * Three.js Y-up：地面 XZ，高度 Y，yaw = rotation.y
 * 旋转约定与 Matrix4.makeRotationY 一致
 */

/** 生成一团「斜着的车」形状点云（世界坐标） */
export function makeCarCluster(THREE, {
  count = 800,
  center = { x: 0, y: 0.6, z: 0 },
  length = 4.5,
  width = 1.8,
  height = 1.4,
  yaw = Math.PI / 5,
} = {}) {
  const positions = new Float32Array(count * 3)
  const cos = Math.cos(yaw)
  const sin = Math.sin(yaw)
  for (let i = 0; i < count; i++) {
    const lx = (Math.random() - 0.5) * length
    const ly = Math.random() * height
    const lz = (Math.random() - 0.5) * width
    // Three.js R_y(yaw): x'=x c+z s, z'=-x s+z c
    const wx = center.x + lx * cos + lz * sin
    const wy = center.y - height / 2 + ly
    const wz = center.z - lx * sin + lz * cos
    positions[i * 3] = wx
    positions[i * 3 + 1] = wy
    positions[i * 3 + 2] = wz
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  const points = new THREE.Points(
    geo,
    new THREE.PointsMaterial({ size: 0.06, color: 0x8b949e, sizeAttenuation: true }),
  )
  return { points, positions, count }
}

export function countPointsInBox(THREE, positions, boxMesh) {
  boxMesh.updateMatrixWorld(true)
  const inv = new THREE.Matrix4().copy(boxMesh.matrixWorld).invert()
  const p = new THREE.Vector3()
  let n = 0
  const count = positions.length / 3
  for (let i = 0; i < count; i++) {
    p.set(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]).applyMatrix4(inv)
    if (
      p.x >= -0.5 && p.x <= 0.5 &&
      p.y >= -0.5 && p.y <= 0.5 &&
      p.z >= -0.5 && p.z <= 0.5
    ) {
      n++
    }
  }
  return n
}

export function shrinkFitBox(THREE, positions, boxMesh) {
  boxMesh.updateMatrixWorld(true)
  const matrix = boxMesh.matrixWorld.clone()
  const inv = new THREE.Matrix4().copy(matrix).invert()
  const p = new THREE.Vector3()
  let minX = Infinity
  let minY = Infinity
  let minZ = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  let maxZ = -Infinity
  let hit = 0
  const count = positions.length / 3

  for (let i = 0; i < count; i++) {
    p.set(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]).applyMatrix4(inv)
    if (
      p.x >= -0.5 && p.x <= 0.5 &&
      p.y >= -0.5 && p.y <= 0.5 &&
      p.z >= -0.5 && p.z <= 0.5
    ) {
      hit++
      minX = Math.min(minX, p.x)
      minY = Math.min(minY, p.y)
      minZ = Math.min(minZ, p.z)
      maxX = Math.max(maxX, p.x)
      maxY = Math.max(maxY, p.y)
      maxZ = Math.max(maxZ, p.z)
    }
  }
  if (hit < 8) return false

  const sx = Math.max(0.05, maxX - minX)
  const sy = Math.max(0.05, maxY - minY)
  const sz = Math.max(0.05, maxZ - minZ)
  const localCenter = new THREE.Vector3(
    (minX + maxX) / 2,
    (minY + maxY) / 2,
    (minZ + maxZ) / 2,
  )
  localCenter.applyMatrix4(matrix)
  boxMesh.position.copy(localCenter)
  boxMesh.scale.x *= sx
  boxMesh.scale.y *= sy
  boxMesh.scale.z *= sz
  return true
}

function worldToYawLocal(x, z, yaw) {
  const cos = Math.cos(yaw)
  const sin = Math.sin(yaw)
  return { x: x * cos - z * sin, z: x * sin + z * cos }
}

function yawLocalToWorld(x, z, yaw) {
  const cos = Math.cos(yaw)
  const sin = Math.sin(yaw)
  return { x: x * cos + z * sin, z: -x * sin + z * cos }
}

function linespace(start, stop, num) {
  if (num <= 1) return [start]
  const out = []
  for (let i = 0; i < num; i++) out.push(start + ((stop - start) * i) / (num - 1))
  return out
}

function angleNormalize(angle) {
  return angle - Math.floor((angle + Math.PI) / (2 * Math.PI)) * 2 * Math.PI
}

function std(arr) {
  if (arr.length === 0) return 0
  const m = arr.reduce((a, b) => a + b, 0) / arr.length
  const v = arr.reduce((a, b) => a + (b - m) * (b - m), 0) / arr.length
  return Math.sqrt(v)
}

/**
 * 粗框抠 subpc（Xtreme1：框外点永不进入拟合）
 * 判定：invert(粗框) → 单位盒内
 */
export function extractSubPc(THREE, positions, coarseBox) {
  coarseBox.updateMatrixWorld(true)
  const inv = new THREE.Matrix4().copy(coarseBox.matrixWorld).invert()
  const p = new THREE.Vector3()
  const tmp = []
  const n = positions.length / 3
  for (let i = 0; i < n; i++) {
    p.set(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]).applyMatrix4(inv)
    if (
      p.x >= -0.5 && p.x <= 0.5 &&
      p.y >= -0.5 && p.y <= 0.5 &&
      p.z >= -0.5 && p.z <= 0.5
    ) {
      tmp.push(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2])
    }
  }
  return { subpc: new Float32Array(tmp), count: tmp.length / 3 }
}

/** Xtreme1 genRects：贴边 loss */
function scoreYawEdgeLoss(subpc, yaw, edgeGap = 0.5) {
  const n = subpc.length / 3
  const xs = new Float32Array(n)
  const zs = new Float32Array(n)
  let minX = Infinity
  let maxX = -Infinity
  let minZ = Infinity
  let maxZ = -Infinity
  for (let i = 0; i < n; i++) {
    const loc = worldToYawLocal(subpc[i * 3], subpc[i * 3 + 2], yaw)
    xs[i] = loc.x
    zs[i] = loc.z
    minX = Math.min(minX, loc.x)
    maxX = Math.max(maxX, loc.x)
    minZ = Math.min(minZ, loc.z)
    maxZ = Math.max(maxZ, loc.z)
  }

  const sideDists = [[], [], [], []]
  for (let i = 0; i < n; i++) {
    const dists = [
      Math.abs(xs[i] - minX),
      Math.abs(zs[i] - minZ),
      Math.abs(xs[i] - maxX),
      Math.abs(zs[i] - maxZ),
    ]
    let best = 0
    for (let k = 1; k < 4; k++) if (dists[k] < dists[best]) best = k
    if (dists[best] < edgeGap) sideDists[best].push(dists[best])
  }

  let _stdLoss = 0
  let validCount = 0
  for (let s = 0; s < 4; s++) {
    const arr = sideDists[s]
    if (arr.length > 0) {
      _stdLoss += std(arr) * arr.length
      validCount += arr.length
    }
  }
  if (validCount === 0) {
    return { loss: 1e9, sizeX: maxX - minX, sizeZ: maxZ - minZ }
  }
  const stdLoss = _stdLoss / validCount
  return {
    loss: (stdLoss / validCount) * 50,
    sizeX: maxX - minX,
    sizeZ: maxZ - minZ,
  }
}

function boundsAtYaw(subpc, yaw) {
  const n = subpc.length / 3
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  let minZ = Infinity
  let maxZ = -Infinity
  for (let i = 0; i < n; i++) {
    const loc = worldToYawLocal(subpc[i * 3], subpc[i * 3 + 2], yaw)
    minX = Math.min(minX, loc.x)
    maxX = Math.max(maxX, loc.x)
    minY = Math.min(minY, subpc[i * 3 + 1])
    maxY = Math.max(maxY, subpc[i * 3 + 1])
    minZ = Math.min(minZ, loc.z)
    maxZ = Math.max(maxZ, loc.z)
  }
  return { minX, maxX, minY, maxY, minZ, maxZ }
}

/**
 * 对齐 Xtreme1 bestBoundingBox2d + bestBoundingBox3d：
 * 只在 subpc 上：三轮搜角 + 贴边 loss + 长边约定 + headAngle 翻 180°
 */
export function bestBoundingBoxLikeXtreme1(subpc, headAngle = null) {
  if (!subpc || subpc.length < 30) return null

  function pickBest(angles) {
    let bestI = 0
    let bestLoss = Infinity
    const scores = []
    for (let i = 0; i < angles.length; i++) {
      const sc = scoreYawEdgeLoss(subpc, angles[i])
      scores.push(sc)
      if (sc.loss < bestLoss) {
        bestLoss = sc.loss
        bestI = i
      }
    }
    return { bestI, scores, loss: bestLoss }
  }

  const angles1 = linespace(0, Math.PI / 2, 10)
  const r1 = pickBest(angles1)
  const angles2 = linespace(
    angles1[Math.max(0, r1.bestI - 1)],
    angles1[Math.min(angles1.length - 1, r1.bestI + 1)],
    11,
  ).slice(1, -1)
  const r2 = pickBest(angles2)
  const angles3 = linespace(
    angles2[Math.max(0, r2.bestI - 1)],
    angles2[Math.min(angles2.length - 1, r2.bestI + 1)],
    9,
  )
  const r3 = pickBest(angles3)

  let yaw = angles3[r3.bestI]
  let loss = r3.loss

  // 长边沿 local X（Xtreme1: if dx < dy then swap + 转 90°）
  let b = boundsAtYaw(subpc, yaw)
  if (b.maxX - b.minX < b.maxZ - b.minZ) {
    yaw += Math.PI / 2
    b = boundsAtYaw(subpc, yaw)
    loss = scoreYawEdgeLoss(subpc, yaw).loss
  }

  // headAngle：与粗框朝向差超过 90° → 翻 180°
  if (headAngle != null && Math.abs(angleNormalize(yaw - headAngle)) > Math.PI / 2) {
    yaw += Math.PI
  }

  b = boundsAtYaw(subpc, yaw)
  const cx = (b.minX + b.maxX) / 2
  const cy = (b.minY + b.maxY) / 2
  const cz = (b.minZ + b.maxZ) / 2
  const w = yawLocalToWorld(cx, cz, yaw)

  return {
    position: { x: w.x, y: cy, z: w.z },
    scale: {
      x: Math.max(0.1, b.maxX - b.minX),
      y: Math.max(0.1, b.maxY - b.minY),
      z: Math.max(0.1, b.maxZ - b.minZ),
    },
    yaw,
    loss,
    subpcCount: subpc.length / 3,
  }
}

export function applyFitResult(boxMesh, result) {
  if (!result) return
  boxMesh.position.set(result.position.x, result.position.y, result.position.z)
  boxMesh.scale.set(result.scale.x, result.scale.y, result.scale.z)
  boxMesh.rotation.set(0, result.yaw, 0)
  boxMesh.visible = true
}

function aabbAreaAtYaw(positions, yaw) {
  const count = positions.length / 3
  let minX = Infinity
  let maxX = -Infinity
  let minZ = Infinity
  let maxZ = -Infinity
  for (let i = 0; i < count; i++) {
    const { x, z } = worldToYawLocal(positions[i * 3], positions[i * 3 + 2], yaw)
    minX = Math.min(minX, x)
    maxX = Math.max(maxX, x)
    minZ = Math.min(minZ, z)
    maxZ = Math.max(maxZ, z)
  }
  return { area: (maxX - minX) * (maxZ - minZ), sizeX: maxX - minX, sizeZ: maxZ - minZ }
}

export function findBestYawByMinArea(positions, steps = 19) {
  const candidates = []
  let bestYaw = 0
  let bestArea = Infinity
  for (let s = 0; s < steps; s++) {
    const yaw = (s / (steps - 1)) * (Math.PI / 2)
    const { area, sizeX, sizeZ } = aabbAreaAtYaw(positions, yaw)
    candidates.push({ yaw, area, sizeX, sizeZ })
    if (area < bestArea) {
      bestArea = area
      bestYaw = yaw
    }
  }
  const step = (Math.PI / 2) / (steps - 1)
  for (let s = 0; s < 11; s++) {
    const yaw = bestYaw - step + (2 * step * s) / 10
    if (yaw < 0 || yaw > Math.PI / 2) continue
    const { area, sizeX, sizeZ } = aabbAreaAtYaw(positions, yaw)
    candidates.push({ yaw, area, sizeX, sizeZ })
    if (area < bestArea) {
      bestArea = area
      bestYaw = yaw
    }
  }
  candidates.sort((a, b) => a.yaw - b.yaw)
  return { yaw: bestYaw, area: bestArea, candidates }
}

export function fitBoxAtYaw(THREE, positions, boxMesh, yaw) {
  const count = positions.length / 3
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  let minZ = Infinity
  let maxZ = -Infinity
  for (let i = 0; i < count; i++) {
    const local = worldToYawLocal(positions[i * 3], positions[i * 3 + 2], yaw)
    minX = Math.min(minX, local.x)
    maxX = Math.max(maxX, local.x)
    minY = Math.min(minY, positions[i * 3 + 1])
    maxY = Math.max(maxY, positions[i * 3 + 1])
    minZ = Math.min(minZ, local.z)
    maxZ = Math.max(maxZ, local.z)
  }
  const w = yawLocalToWorld((minX + maxX) / 2, (minZ + maxZ) / 2, yaw)
  boxMesh.position.set(w.x, (minY + maxY) / 2, w.z)
  boxMesh.rotation.set(0, yaw, 0)
  boxMesh.scale.set(
    Math.max(0.1, maxX - minX),
    Math.max(0.1, maxY - minY),
    Math.max(0.1, maxZ - minZ),
  )
}
