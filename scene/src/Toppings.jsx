import { useMemo } from 'react'
import * as THREE from 'three'
import { HEIGHT } from './Mug.jsx'

// Float toppings that sit on the mug: a scoop of ice cream, an optional
// boost (Milo powder, gula melaka or pandan drizzle), an optional crown
// (whipped cream or crushed biscuit) and a striped straw.
// Ids match the Float Lab menu: float van|choc, boost none|milo|gula|pandan,
// crown none|cream|biscuit.

const SCOOP_R = 0.6
const SCOOP_Y = HEIGHT + 0.2 // centre of the scoop, a little above the rim

function rng(seed) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const SCOOP = {
  van: { color: '#f3e4c4', speck: 'rgba(70,45,25,0.55)', specks: 900 },
  choc: { color: '#5b301a', speck: 'rgba(30,14,6,0.5)', specks: 500 },
}

function scoopTexture(kind, seed = 5) {
  const rand = rng(seed)
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const ctx = c.getContext('2d')
  ctx.fillStyle = SCOOP[kind].color
  ctx.fillRect(0, 0, 512, 512)
  // Soft mottling so it doesn't read as plastic.
  for (let i = 0; i < 260; i++) {
    const light = rand() < 0.5
    ctx.fillStyle = light ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)'
    ctx.beginPath()
    ctx.arc(rand() * 512, rand() * 512, 6 + rand() * 26, 0, Math.PI * 2)
    ctx.fill()
  }
  // Vanilla bean specks / cocoa flecks.
  for (let i = 0; i < SCOOP[kind].specks; i++) {
    ctx.fillStyle = SCOOP[kind].speck
    ctx.beginPath()
    ctx.arc(rand() * 512, rand() * 512, 0.6 + rand() * 1.4, 0, Math.PI * 2)
    ctx.fill()
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  return tex
}

// A lumpy scoop with the ridge a scooper leaves round its middle.
function scoopGeometry() {
  const g = new THREE.SphereGeometry(SCOOP_R, 128, 96)
  const p = g.attributes.position, v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const n = v.clone().normalize()
    const th = Math.atan2(n.z, n.x)
    let d =
      0.03 * Math.sin(7 * n.x + 1.3) * Math.sin(6 * n.y + 0.7) * Math.sin(8 * n.z + 2.1) +
      0.012 * Math.sin(17 * n.x + 11 * n.z) +
      0.006 * Math.sin(31 * n.y + 23 * n.x)
    d += 0.05 * Math.exp(-(((n.y + 0.12) / 0.09) ** 2)) * (0.7 + 0.3 * Math.sin(5 * th + 1))
    v.copy(n).multiplyScalar(SCOOP_R * (1 + d))
    p.setXYZ(i, v.x, v.y, v.z)
  }
  g.computeVertexNormals()
  return g
}

// Piped whipped cream: a tiered cone with star-nozzle ridges that twist.
function creamGeometry() {
  const prof = [
    [0.001, 0], [0.4, 0], [0.45, 0.05], [0.44, 0.12], [0.36, 0.17], [0.34, 0.21],
    [0.37, 0.27], [0.33, 0.33], [0.25, 0.37], [0.24, 0.41], [0.25, 0.46], [0.19, 0.52],
    [0.13, 0.56], [0.12, 0.6], [0.07, 0.67], [0.02, 0.73], [0, 0.75],
  ]
  const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 160)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const th = Math.atan2(z, x)
    const k = 1 + 0.11 * Math.cos(8 * th + 9 * y)
    p.setXYZ(i, x * k, y, z * k)
  }
  g.computeVertexNormals()
  return g
}

// Drizzle lines across the top of the scoop, with a few drips down its side.
function drizzleGeometries(rand) {
  const R = SCOOP_R * 1.035
  const onSphere = (x, z) => new THREE.Vector3(x, Math.sqrt(Math.max(0, R * R - x * x - z * z)), z)
  const geos = []
  // Zigzag lines seen from above.
  for (let line = 0; line < 3; line++) {
    const pts = []
    const z0 = -0.32 + line * 0.3 + (rand() - 0.5) * 0.06
    for (let t = 0; t <= 1.0001; t += 1 / 40) {
      const x = -0.5 + t
      const z = z0 + 0.09 * Math.sin(t * Math.PI * 3 + line)
      if (x * x + z * z < 0.54 * 0.54) pts.push(onSphere(x, z))
    }
    if (pts.length > 3) geos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.032, 10))
  }
  // Drips down the front and sides.
  for (const a of [-0.55, 0.2, 0.9, 1.9]) {
    const pts = []
    const start = 0.5 + rand() * 0.15, stop = 0.2 - rand() * 0.35
    for (let lat = start; lat > stop; lat -= 0.05) {
      const r = R * Math.cos(lat)
      pts.push(new THREE.Vector3(r * Math.sin(a), R * Math.sin(lat), r * Math.cos(a)))
    }
    geos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.026, 10))
    const end = pts[pts.length - 1]
    const bulb = new THREE.SphereGeometry(0.036, 16, 12)
    bulb.translate(end.x, end.y - 0.01, end.z)
    geos.push(bulb)
  }
  return geos
}

function strawTexture() {
  const c = document.createElement('canvas')
  c.width = 64
  c.height = 512
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#fbfaf7'
  ctx.fillRect(0, 0, 64, 512)
  ctx.fillStyle = '#f26c31'
  for (let y = -64; y < 576; y += 64) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(64, y + 32)
    ctx.lineTo(64, y + 56)
    ctx.lineTo(0, y + 24)
    ctx.fill()
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(1, 3)
  return tex
}

// Drop particles from above onto whatever is on top (scoop or cream).
function scatter(targets, count, radius, rand, minUp = 0.4) {
  const ray = new THREE.Raycaster()
  const down = new THREE.Vector3(0, -1, 0)
  const hits = []
  for (let i = 0; i < count * 4 && hits.length < count; i++) {
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * radius
    ray.set(new THREE.Vector3(Math.cos(a) * r, 10, Math.sin(a) * r), down)
    const h = ray.intersectObjects(targets, false)[0]
    if (h && h.face && h.face.normal.y > minUp - 0.3) hits.push(h.point)
  }
  return hits
}

function Particles({ points, sizes, colors, shape, roughness = 0.8, seed = 1 }) {
  const mesh = useMemo(() => {
    const rand = rng(seed)
    const geo = shape === 'box' ? new THREE.BoxGeometry(1, 0.55, 0.8) : new THREE.IcosahedronGeometry(1, 0)
    const mat = new THREE.MeshStandardMaterial({ roughness })
    const m = new THREE.InstancedMesh(geo, mat, points.length)
    const o = new THREE.Object3D(), col = new THREE.Color()
    points.forEach((p, i) => {
      const s = sizes[0] + rand() * (sizes[1] - sizes[0])
      o.position.copy(p)
      o.rotation.set(rand() * 6.3, rand() * 6.3, rand() * 6.3)
      o.scale.set(s * (0.7 + rand() * 0.6), s * (0.6 + rand() * 0.5), s * (0.7 + rand() * 0.6))
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
      m.setColorAt(i, col.set(colors[Math.floor(rand() * colors.length)]))
    })
    m.castShadow = true
    return m
  }, [points, sizes, colors, shape, roughness, seed])
  return <primitive object={mesh} />
}

export default function Toppings({ float = 'van', boost = 'none', crown = 'none' }) {
  const parts = useMemo(() => {
    const rand = rng(42)
    const scoopGeo = scoopGeometry()
    const scoopMap = scoopTexture(float)
    const scoopMat = new THREE.MeshPhysicalMaterial({
      map: scoopMap, bumpMap: scoopMap, bumpScale: 1.2,
      roughness: 0.62, clearcoat: 0.25, clearcoatRoughness: 0.5,
      sheen: 0.6, sheenColor: new THREE.Color(float === 'van' ? '#fff3dc' : '#8a5236'), sheenRoughness: 0.6,
    })
    // Melted ring where the scoop sits in the foam.
    const meltGeo = new THREE.TorusGeometry(0.55, 0.09, 16, 96)
    meltGeo.rotateX(Math.PI / 2)
    meltGeo.scale(1, 0.55, 1)

    const creamGeo = crown === 'cream' ? creamGeometry() : null
    const creamY = SCOOP_R * 0.86
    const creamMat = new THREE.MeshPhysicalMaterial({
      color: '#fffaf1', roughness: 0.55, sheen: 0.5, sheenColor: new THREE.Color('#ffffff'),
    })

    // Meshes in the scoop's local space for the particle raycasts.
    const targets = [new THREE.Mesh(scoopGeo)]
    if (creamGeo) {
      const cm = new THREE.Mesh(creamGeo)
      cm.position.y = creamY
      cm.updateMatrixWorld()
      targets.push(cm)
    }
    targets.forEach((t) => t.updateMatrixWorld())

    const drizzle = boost === 'gula' || boost === 'pandan' ? drizzleGeometries(rand) : []
    const drizzleMat = new THREE.MeshPhysicalMaterial({
      color: boost === 'pandan' ? '#3f7d24' : '#a85512',
      roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05,
    })

    const milo = boost === 'milo' ? scatter(targets, 700, 0.56, rand, 0.2) : null
    const biscuit = crown === 'biscuit' ? scatter(targets, 260, 0.52, rand, 0.3) : null

    // Straw: tilted to the right and a little behind the scoop.
    const a = new THREE.Vector3(0.05, 1.6, -0.28), b = new THREE.Vector3(0.95, 4.6, -0.18)
    const len = a.distanceTo(b)
    const strawGeo = new THREE.CylinderGeometry(0.055, 0.055, len, 24, 1, true)
    const strawQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())
    const strawPos = a.clone().add(b).multiplyScalar(0.5)
    const strawMat = new THREE.MeshPhysicalMaterial({ map: strawTexture(), roughness: 0.35, clearcoat: 0.6, side: THREE.DoubleSide })

    return { scoopGeo, scoopMat, meltGeo, creamGeo, creamY, creamMat, drizzle, drizzleMat, milo, biscuit, strawGeo, strawQuat, strawPos, strawMat }
  }, [float, boost, crown])

  const p = parts
  return (
    <group>
      <mesh geometry={p.strawGeo} material={p.strawMat} position={p.strawPos} quaternion={p.strawQuat} castShadow />
      <group position={[0, SCOOP_Y, 0]}>
        <mesh geometry={p.scoopGeo} material={p.scoopMat} castShadow />
        <mesh geometry={p.meltGeo} material={p.scoopMat} position={[0, HEIGHT - SCOOP_Y + 0.02, 0]} castShadow />
        {p.drizzle.map((g, i) => (
          <mesh key={i} geometry={g} material={p.drizzleMat} castShadow />
        ))}
        {p.creamGeo && <mesh geometry={p.creamGeo} material={p.creamMat} position={[0, p.creamY, 0]} castShadow />}
        {p.milo && (
          <Particles points={p.milo} sizes={[0.012, 0.03]} colors={['#4a2e18', '#5e3a1e', '#3a2210', '#6b4426']} shape="ico" seed={3} />
        )}
        {p.biscuit && (
          <Particles points={p.biscuit} sizes={[0.035, 0.085]} colors={['#231510', '#2a1a12', '#1b100b', '#3a2418', '#e9dcc6']} shape="box" seed={9} />
        )}
      </group>
    </group>
  )
}
