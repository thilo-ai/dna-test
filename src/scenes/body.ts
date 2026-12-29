import * as THREE from 'three'
import figure from './figure.bin?url&inline'
import { Builder, type Opening, type Scene } from './kit'
import { skeleton } from './skeleton'

const SKIN = '#a9826f'
const HAIR = '#2f2521'
const v = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z)

/** Where the journey enters the hip bone, in metres from the floor between the feet. */
export const MARROW_SITE = v(0.1, 1.0, 0.0)

/** The front is open from the collarbones to the hips. */
const OPENING: Opening = { centre: [0, 1.155], half: [0.122, 0.3], power: 2.6, behind: 0 }
/** Drawn as one even layer: skin and the flesh under it. */
const THICK = 0.011

/** The figure made by tools/figure.ts: how many points and triangles, then both, as 16-bit numbers. */
function readFigure() {
  const bytes = Uint8Array.from(atob(figure.slice(figure.indexOf(',') + 1)), (c) => c.charCodeAt(0))
  const data = new Uint16Array(bytes.buffer)
  const [points, triangles] = data
  const position = new Float32Array(points * 3)
  for (let i = 0; i < position.length; i++) position[i] = (data[2 + i] / 65535) * 2 - (i % 3 === 1 ? 0 : 1)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3))
  const start = 2 + points * 3
  geometry.setIndex(new THREE.BufferAttribute(data.slice(start, start + triangles * 3), 1))
  geometry.computeVertexNormals()
  return geometry
}

/** Short hair and eyebrows: a darker colour, and a little thickness on the head. */
function groom(geometry: THREE.BufferGeometry) {
  const { smoothstep } = THREE.MathUtils
  const { position, normal } = geometry.attributes
  const colors = new Float32Array(position.count * 3)
  const [skin, hair, color] = [new THREE.Color(SKIN), new THREE.Color(HAIR), new THREE.Color()]
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [Math.abs(position.getX(i)), position.getY(i), position.getZ(i)]
    // From the forehead down to the nape, but not over the ears.
    const ear = smoothstep(x, 0.073, 0.077) * (1 - smoothstep(y, 1.665, 1.68))
    const scalp = y > 1.55 ? smoothstep(y - 1.634 - 0.83 * z, -0.004, 0.008) * (1 - ear) : 0
    const brow = z > 0.09 ? smoothstep(x, 0.01, 0.017) * (1 - smoothstep(x, 0.042, 0.05)) * (1 - smoothstep(Math.abs(y - 1.6635 + 0.1 * Math.abs(x - 0.03)), 0.002, 0.006)) : 0
    position.setXYZ(i, ...v(position.getX(i), y, z).addScaledVector(v(normal.getX(i), normal.getY(i), normal.getZ(i)), 0.007 * scalp).toArray())
    color.copy(skin).lerp(hair, Math.max(scalp, 0.6 * brow)).toArray(colors, i * 3)
  }
  return geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
}

/** The inner side of the trunk, one layer further in. */
function liningOf(skin: THREE.BufferGeometry) {
  const { position, normal } = skin.attributes
  const inner = position.clone()
  for (let i = 0; i < position.count; i++)
    inner.setXYZ(i, position.getX(i) - THICK * normal.getX(i), position.getY(i) - THICK * normal.getY(i), position.getZ(i) - THICK * normal.getZ(i))
  const index = skin.index!
  const trunk = (i: number) => Math.abs(position.getX(i)) < 0.17 && position.getY(i) > 0.76 && position.getY(i) < 1.53
  const kept: number[] = []
  for (let i = 0; i < index.count; i += 3) {
    const corners = [index.getX(i), index.getX(i + 1), index.getX(i + 2)]
    if (corners.every(trunk)) kept.push(...corners)
  }
  return new THREE.BufferGeometry().setIndex(kept).setAttribute('position', inner).setAttribute('normal', normal)
}

/** The cut edge of the opening: the line on the skin, and the band that joins it to the inner side. */
function edgeOf(skin: THREE.BufferGeometry) {
  const STEPS = 220
  const { position, normal } = skin.attributes
  const index = skin.index!
  const { centre, half, power, behind } = OPENING
  const front: number[] = []
  for (let i = 0; i < index.count; i += 3) {
    const c = [0, 1, 2].map((k) => index.getX(i + k))
    if (c.some((p) => position.getZ(p) > behind && normal.getZ(p) > 0 && Math.abs(position.getY(p) - centre[1]) < half[1] + 0.03 && Math.abs(position.getX(p)) < half[0] + 0.03)) front.push(...c)
  }
  const outer: THREE.Vector3[] = []
  const inner: THREE.Vector3[] = []
  const [a, b, c, bary, n] = Array.from({ length: 5 }, () => v(0, 0))
  for (let s = 0; s < STEPS; s++) {
    const angle = (s / STEPS) * 2 * Math.PI
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
    const x = centre[0] + half[0] * Math.sign(cos) * Math.abs(cos) ** (2 / power)
    const y = centre[1] + half[1] * Math.sign(sin) * Math.abs(sin) ** (2 / power)
    let best = -Infinity
    for (let i = 0; i < front.length; i += 3) {
      a.fromBufferAttribute(position, front[i])
      b.fromBufferAttribute(position, front[i + 1])
      c.fromBufferAttribute(position, front[i + 2])
      if (Math.min(a.x, b.x, c.x) > x || Math.max(a.x, b.x, c.x) < x || Math.min(a.y, b.y, c.y) > y || Math.max(a.y, b.y, c.y) < y) continue
      const area = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)
      const w = ((x - a.x) * (c.y - a.y) - (c.x - a.x) * (y - a.y)) / area
      const u = ((b.x - a.x) * (y - a.y) - (x - a.x) * (b.y - a.y)) / area
      if (!(w >= -1e-6 && u >= -1e-6 && w + u <= 1 + 1e-6)) continue
      const z = a.z + w * (b.z - a.z) + u * (c.z - a.z)
      if (z < best) continue
      best = z
      bary.set(1 - w - u, w, u)
      n.set(0, 0, 0)
      front.slice(i, i + 3).forEach((p, k) => n.addScaledVector(v(normal.getX(p), normal.getY(p), normal.getZ(p)), bary.getComponent(k)))
      n.normalize()
    }
    if (best === -Infinity) continue
    const p = v(x, y, best)
    outer.push(p)
    // Straight back rather than along the skin, so that the band stays on the edge the opening cuts.
    inner.push(v(x, y, best - THICK / Math.max(0.35, n.z)))
  }
  const band = new THREE.BufferGeometry()
  const middle = v(centre[0], centre[1])
  const points = [...outer, ...inner]
  const normals = points.map((p) => v((middle.x - p.x) / half[0] ** 2, (middle.y - p.y) / half[1] ** 2, 0).normalize())
  band.setAttribute('position', new THREE.Float32BufferAttribute(points.flatMap((p) => p.toArray()), 3))
  band.setAttribute('normal', new THREE.Float32BufferAttribute(normals.flatMap((p) => p.toArray()), 3))
  band.setIndex(outer.flatMap((_, i) => {
    const j = (i + 1) % outer.length
    const m = outer.length
    return [i, i + m, j, j, i + m, j + m]
  }))
  return { band, outer, inner }
}

export function body(): Scene {
  const surface = groom(readFigure())
  const { band, outer, inner } = edgeOf(surface)
  const { bone, cartilage } = skeleton()
  const parts = [
    new Builder({ rim: 0.7, grain: 170, opening: OPENING }).mesh(surface, SKIN),
    new Builder({ rim: 0, grain: 90, opening: OPENING, shade: { from: v(0, 0, -0.11), to: v(0, 0, 0.09), dark: 0.45 } }).mesh(liningOf(surface), '#4a211f', THREE.BackSide),
    new Builder({ rim: 0.2, glow: 0.12, grain: 300 }).mesh(band, '#c98d78', THREE.DoubleSide),
    new Builder({ rim: 0.4, glow: 0.65 }).path(outer, 0.0013, '#ffd9c4', 6, 440, true).path(inner, 0.0008, '#ffc2a6', 5, 440, true),
  ]
  const bones = [
    new Builder({ rim: 0.75, glow: 0.13, grain: 420 }).mesh(bone, '#d9bf8e'),
    new Builder({ rim: 0.7, glow: 0.08, grain: 300 }).mesh(cartilage, '#8fa6b4'),
  ]
  return {
    unit: 1,
    position: v(0, 0),
    layers: [
      ...parts.map((part) => part.layer({ vanish: [0.95, 0.4] })),
      ...bones.map((part) => part.layer({ vanish: [0.036, 0.016] })),
    ],
  }
}
