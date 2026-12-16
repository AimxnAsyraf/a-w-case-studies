import { useMemo } from 'react'
import * as THREE from 'three'
import { makeFoamMap, makeGlassMaps, makeLabelMap } from './textures.js'

// Proportions taken from the reference photo of a frosted root beer mug.
export const HEIGHT = 3
const R_BOTTOM = 0.68 // outer radius at the foot
const R_TOP = 0.71 // outer radius at the rim
const WALL = 0.06
const BASE = 0.36 // thick glass foot
const LIQUID_TOP = 2.55
const SEGMENTS = 128

const outerR = (y) => R_BOTTOM + (R_TOP - R_BOTTOM) * (y / HEIGHT)
const innerR = (y) => outerR(y) - WALL

// Lathe UVs run along the profile; remap v to height so the frost and
// droplet maps line up with the photo's bands on every surface.
function latheByHeight(points) {
  const geo = new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), SEGMENTS)
  const pos = geo.attributes.position, uv = geo.attributes.uv
  for (let i = 0; i < pos.count; i++) uv.setY(i, pos.getY(i) / HEIGHT)
  return geo
}

function glassProfile() {
  const p = [[0, 0], [R_BOTTOM - 0.06, 0], [R_BOTTOM - 0.015, 0.012], [R_BOTTOM, 0.05]]
  for (let y = 0.15; y < HEIGHT - 0.05; y += 0.15) p.push([outerR(y), y])
  // Rounded rim
  for (let a = 0; a <= Math.PI; a += Math.PI / 8) {
    const r = outerR(HEIGHT) - WALL / 2 + (WALL / 2) * Math.cos(a)
    p.push([r, HEIGHT - WALL / 2 + (WALL / 2) * Math.sin(a)])
  }
  for (let y = HEIGHT - 0.1; y > BASE + 0.1; y -= 0.15) p.push([innerR(y), y])
  p.push([innerR(BASE) - 0.02, BASE + 0.02], [innerR(BASE) - 0.1, BASE], [0, BASE - 0.03])
  return p
}

function liquidProfile() {
  const r = (y) => innerR(y) - 0.004
  const p = [[0, BASE - 0.02], [r(BASE) - 0.1, BASE + 0.002], [r(BASE), BASE + 0.03]]
  for (let y = BASE + 0.15; y < LIQUID_TOP; y += 0.15) p.push([r(y), y])
  p.push([r(LIQUID_TOP), LIQUID_TOP], [0, LIQUID_TOP])
  return p
}

function foamProfile() {
  const r = (y) => innerR(y) - 0.006
  const top = HEIGHT - 0.035
  const p = [[0, LIQUID_TOP - 0.02], [r(LIQUID_TOP), LIQUID_TOP - 0.02]]
  for (let y = LIQUID_TOP + 0.1; y < top; y += 0.1) p.push([r(y), y])
  // Slight dome that meets the rim
  for (let t = 0; t <= 1.0001; t += 0.125) {
    p.push([r(top) * (1 - t), top + 0.05 * Math.sin((t * Math.PI) / 2) - 0.012 * t * t])
  }
  return p
}

function handleCurve() {
  // D-shaped handle on the right (+x), ends sunk into the wall.
  const pts = [
    [0.64, 2.52], [0.95, 2.52], [1.2, 2.44], [1.3, 2.2], [1.32, 1.5],
    [1.3, 0.85], [1.2, 0.64], [0.95, 0.56], [0.64, 0.56],
  ]
  return new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal')
}

export default function Mug(props) {
  const res = useMemo(() => {
    const { normalMap, roughnessMap } = makeGlassMaps()
    const glass = new THREE.MeshPhysicalMaterial({
      color: '#f4f8f8',
      transmission: 1,
      thickness: 0.25,
      ior: 1.5,
      roughness: 1,
      roughnessMap,
      normalMap,
      normalScale: new THREE.Vector2(0.9, 0.9),
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      clearcoatNormalMap: normalMap,
      clearcoatNormalScale: new THREE.Vector2(1.2, 1.2),
      specularIntensity: 1,
      envMapIntensity: 1.1,
      attenuationColor: new THREE.Color('#e6f0ee'),
      attenuationDistance: 3,
    })

    const handleMaps = makeGlassMaps({ size: 512, seed: 3 })
    handleMaps.roughnessMap.repeat.set(4, 1)
    handleMaps.normalMap.repeat.set(4, 1)
    const handle = glass.clone()
    handle.roughnessMap = handleMaps.roughnessMap
    handle.normalMap = handleMaps.normalMap
    handle.clearcoatNormalMap = handleMaps.normalMap
    handle.thickness = 0.6
    handle.roughness = 1.25
    handle.normalScale = new THREE.Vector2(0.5, 0.5)
    handle.clearcoatNormalScale = new THREE.Vector2(0.6, 0.6)

    const foamMap = makeFoamMap()
    const foam = new THREE.MeshStandardMaterial({
      map: foamMap,
      bumpMap: foamMap,
      bumpScale: 2,
      roughness: 0.95,
    })

    const liquid = new THREE.MeshPhysicalMaterial({
      color: '#260603',
      roughness: 0.12,
      clearcoat: 0.6,
      sheen: 1,
      sheenColor: new THREE.Color('#8e2412'),
      sheenRoughness: 0.5,
      emissive: new THREE.Color('#3a0a04'),
      emissiveIntensity: 0.35,
    })

    const label = new THREE.MeshStandardMaterial({
      map: makeLabelMap(),
      transparent: true,
      roughness: 0.35,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })

    // Label wraps the front of the glass just below the foam.
    const yMid = 2.22, labelH = 0.62
    const labelGeo = new THREE.CylinderGeometry(
      outerR(yMid + labelH / 2) + 0.003, outerR(yMid - labelH / 2) + 0.003,
      labelH, 64, 1, true, -0.7, 1.4,
    )
    labelGeo.translate(0, yMid, 0)

    return {
      glass, handle, foam, liquid, label, labelGeo,
      glassGeo: latheByHeight(glassProfile()),
      liquidGeo: latheByHeight(liquidProfile()),
      foamGeo: latheByHeight(foamProfile()),
      handleGeo: new THREE.TubeGeometry(handleCurve(), 96, 0.105, 32, false),
    }
  }, [])

  return (
    <group {...props}>
      <mesh geometry={res.liquidGeo} material={res.liquid} castShadow />
      <mesh geometry={res.foamGeo} material={res.foam} castShadow />
      <mesh geometry={res.glassGeo} material={res.glass} castShadow receiveShadow />
      <mesh geometry={res.handleGeo} material={res.handle} castShadow />
      <mesh geometry={res.labelGeo} material={res.label} />
    </group>
  )
}
