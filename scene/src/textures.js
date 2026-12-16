import * as THREE from 'three'

// All textures are drawn in code, so the scene ships no image files.
// v = 0 is the bottom of the mug and v = 1 the rim (see Mug.jsx UVs).

function rng(seed) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// Cheap value noise, wraps around horizontally so the mug has no seam.
function makeNoise(rand, cells) {
  const g = Array.from({ length: cells * cells }, rand)
  return (x, y) => {
    x = (((x % 1) + 1) % 1) * cells
    y = Math.min(0.9999, Math.max(0, y)) * (cells - 1)
    const x0 = Math.floor(x), y0 = Math.floor(y)
    const x1 = (x0 + 1) % cells, y1 = Math.min(y0 + 1, cells - 1)
    const fx = x - x0, fy = y - y0
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy)
    const a = g[y0 * cells + x0], b = g[y0 * cells + x1]
    const c = g[y1 * cells + x0], d = g[y1 * cells + x1]
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy
  }
}

function toTexture(canvas, { color = false, repeatU = 1 } = {}) {
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.repeat.set(repeatU, 1)
  tex.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace
  tex.anisotropy = 8
  return tex
}

// Condensation: a height field of droplets turned into a normal map, plus a
// roughness map where the glass is frosted except where droplets sit.
export function makeGlassMaps({ size = 1024, seed = 7 } = {}) {
  const rand = rng(seed)
  const noise = makeNoise(rand, 24)
  const fine = makeNoise(rand, 96)
  const h = new Float32Array(size * size)

  const drop = (cx, cy, r, stretch) => {
    const ry = r * stretch
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      if (y < 0 || y >= size) continue
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        const dx = (x - cx) / r, dy = (y - cy) / ry
        const d = dx * dx + dy * dy
        if (d >= 1) continue
        const xi = ((x % size) + size) % size
        const i = y * size + xi
        h[i] = Math.max(h[i], Math.sqrt(1 - d) * Math.min(1, r / 6))
      }
    }
  }

  // Droplet density follows the photo: dense over the cold liquid, sparse on
  // the thick frosted base and the rim.
  const density = (v) => 0.3 + 0.7 * smooth(0.1, 0.2, v) * (1 - smooth(0.82, 0.95, v))
  for (let n = 0; n < 15000; n++) {
    const x = rand() * size, y = rand() * size
    const v = 1 - y / size
    if (rand() > density(v)) continue
    const big = rand() < 0.025
    const r = big ? 4 + rand() * 6 : 0.9 + Math.pow(rand(), 2) * 3.4
    drop(x, y, r, big ? 1.15 + rand() * 0.35 : 1)
  }

  const nrm = document.createElement('canvas')
  const rgh = document.createElement('canvas')
  nrm.width = nrm.height = rgh.width = rgh.height = size
  const nCtx = nrm.getContext('2d'), rCtx = rgh.getContext('2d')
  const nImg = nCtx.createImageData(size, size), rImg = rCtx.createImageData(size, size)
  const H = (x, y) => h[Math.min(size - 1, Math.max(0, y)) * size + ((x + size) % size)]
  const strength = 3.2

  for (let y = 0; y < size; y++) {
    const v = 1 - y / size
    // Frost: heavy on the base, lighter over the liquid, a band at the rim.
    const frostBand = 0.66 - 0.45 * smooth(0.09, 0.2, v) + 0.2 * smooth(0.9, 0.985, v)
    for (let x = 0; x < size; x++) {
      const i = y * size + x, o = i * 4
      let nx = (H(x - 1, y) - H(x + 1, y)) * strength
      let ny = (H(x, y + 1) - H(x, y - 1)) * strength
      const l = Math.hypot(nx, ny, 1)
      nImg.data[o] = ((nx / l) * 0.5 + 0.5) * 255
      nImg.data[o + 1] = ((ny / l) * 0.5 + 0.5) * 255
      nImg.data[o + 2] = ((1 / l) * 0.5 + 0.5) * 255
      nImg.data[o + 3] = 255

      const u = x / size
      const blotch = noise(u, v * 3) * 0.16 + fine(u * 2, v * 6) * 0.08
      const wet = Math.min(1, h[i] * 3)
      const r = Math.min(1, Math.max(0.04, frostBand + blotch - 0.08) * (1 - 0.85 * wet))
      rImg.data[o] = rImg.data[o + 1] = rImg.data[o + 2] = r * 255
      rImg.data[o + 3] = 255
    }
  }
  nCtx.putImageData(nImg, 0, 0)
  rCtx.putImageData(rImg, 0, 0)
  return { normalMap: toTexture(nrm, { repeatU: 1.5 }), roughnessMap: toTexture(rgh, { repeatU: 1.5 }) }
}

// Foam head: tan bubbles, lighter towards the top.
export function makeFoamMap({ size = 512, seed = 11 } = {}) {
  const rand = rng(seed)
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')
  const grad = ctx.createLinearGradient(0, size, 0, 0)
  grad.addColorStop(0, '#6e4428')
  grad.addColorStop(0.3, '#9c7048')
  grad.addColorStop(0.75, '#b98e62')
  grad.addColorStop(1, '#d2b089')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, size, size)
  for (let n = 0; n < 9000; n++) {
    const x = rand() * size, y = rand() * size, r = 0.6 + Math.pow(rand(), 3) * 5
    const light = rand() < 0.6
    ctx.fillStyle = light ? `rgba(236,206,160,${0.12 + rand() * 0.3})` : `rgba(90,52,22,${0.1 + rand() * 0.22})`
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  return toTexture(c, { color: true, repeatU: 3 })
}

// The printed label. A Float Lab mark drawn for this case study.
export function makeLabelMap() {
  const w = 1024, h = 640
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  const cx = w / 2, cy = 236

  ctx.fillStyle = '#fbf3e6'
  ctx.beginPath()
  ctx.ellipse(cx, cy, 440, 205, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#e0561c'
  ctx.beginPath()
  ctx.ellipse(cx, cy, 420, 187, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#fbf3e6'
  ctx.beginPath()
  ctx.ellipse(cx, cy, 352, 130, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#5a2410'
  ctx.font = 'italic 900 150px Georgia, "Times New Roman", serif'
  ctx.fillText('Float', cx, cy - 40)
  ctx.font = 'italic 900 84px Georgia, "Times New Roman", serif'
  ctx.fillText('LAB', cx, cy + 74)

  ctx.fillStyle = '#ffffff'
  ctx.font = '800 96px "Arial Black", Arial, sans-serif'
  ctx.fillText('ROOT BEER', cx, 560)
  return toTexture(c, { color: true })
}
