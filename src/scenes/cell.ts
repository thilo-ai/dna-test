import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { CELL } from '../sizes'
import { MARROW_SITE } from './body'
import { Builder, random, shapeBall, uneven, wedge, type Scene, type UnevenBall, type Wedge } from './kit'

const UM = 1e-6
const um = (metres: number) => metres / UM
const RADIUS = um(CELL.diameter) / 2
const NUCLEUS_RADIUS = um(CELL.nucleus) / 2
/** Drawn far thicker than in life, or the cut would not show it. */
const SKIN = 0.1

/** The nucleus sits off-centre, as it does in this kind of cell. That leaves the most room on the right. */
export const NUCLEUS_CENTRE = new THREE.Vector3(-0.42, -0.25, -0.35)
/** The place on the chromatin where we go in, from the middle of the nucleus. */
export const SITE = new THREE.Vector3(0.6, 0.4, 1.1)

/** The wedge opens towards us and to the right, so one face is seen squarely and the other at a slant. */
const OPEN = new THREE.Vector3(0.12, 0.26, 1).normalize()
const AXIS = new THREE.Vector3(-0.3, 1, 0).addScaledVector(OPEN, -new THREE.Vector3(-0.3, 1, 0).dot(OPEN)).normalize()
/** Its inner edge runs just behind the thread we follow. */
const APEX = NUCLEUS_CENTRE.clone().add(SITE).addScaledVector(OPEN, -0.75)
const CELL_CUT = wedge(APEX, OPEN, AXIS, THREE.MathUtils.degToRad(70))
/** Narrower, so a strip of the nucleus stands out from the face of the cell. In the nucleus's own coordinates. */
export const NUCLEUS_CUT = wedge(APEX.clone().sub(NUCLEUS_CENTRE), OPEN, AXIS, THREE.MathUtils.degToRad(61))

/** From the inner edge of the wedge outwards. The faces get darker towards that edge, so the cut looks deep. */
export const deep = (cut: Wedge, below: number, above: number, dark: number) => ({
  from: cut.apex.clone().addScaledVector(OPEN, -below),
  to: cut.apex.clone().addScaledVector(OPEN, above),
  dark,
})

type RadiusAt = (direction: THREE.Vector3) => number
const ORIGIN = new THREE.Vector3()

/** Neither is a perfect ball. */
const CELL_BALL: UnevenBall = { centre: ORIGIN, radius: RADIUS, amount: 0.12, seed: 1.3 }
/** In the nucleus's own coordinates. */
export const NUCLEUS_BALL: UnevenBall = { centre: ORIGIN, radius: NUCLEUS_RADIUS, amount: 0.05, seed: 4.2 }
const radiusOf = ({ radius, amount, seed }: UnevenBall): RadiusAt => (d) => radius + amount * uneven(d, seed)
const cellRadius = radiusOf(CELL_BALL)
export const nucleusRadius = radiusOf(NUCLEUS_BALL)

export const unevenBall = (radiusAt: RadiusAt, centre = ORIGIN) =>
  shapeBall(new THREE.SphereGeometry(1, 160, 110), radiusAt).translate(...centre.toArray())

/** Where a face of the wedge leaves an uneven ball, at an angle from -90° to 90° along that face. */
function exit(cut: Wedge, side: 0 | 1, angle: number, centre: THREE.Vector3, radiusAt: RadiusAt) {
  const along = cut.sides[side].clone().multiplyScalar(Math.cos(angle)).addScaledVector(cut.axis, Math.sin(angle))
  let [near, far] = [0, 3 * RADIUS]
  const p = new THREE.Vector3()
  for (let i = 0; i < 26; i++) {
    const t = (near + far) / 2
    p.copy(cut.apex).addScaledVector(along, t).sub(centre)
    const distance = p.length()
    if (distance < radiusAt(p.divideScalar(distance))) near = t
    else far = t
  }
  return cut.apex.clone().addScaledVector(along, near)
}

/** The line that a cut draws on an uneven ball: down one face and up the other. */
export function cutLine(cut: Wedge, centre: THREE.Vector3, radiusAt: RadiusAt) {
  const STEPS = 90
  const angle = (i: number) => (i / STEPS - 0.5) * Math.PI
  return [
    ...Array.from({ length: STEPS }, (_, i) => exit(cut, 0, angle(i), centre, radiusAt)),
    ...Array.from({ length: STEPS }, (_, i) => exit(cut, 1, angle(STEPS - i), centre, radiusAt)),
  ]
}

/** A bean lying along the wall: n points out of the cell, t along the bean. */
function bean(at: THREE.Vector3, n: THREE.Vector3, t: THREE.Vector3, radius: number, length: number) {
  const geometry = new THREE.CapsuleGeometry(radius, length - 2 * radius, 8, 18, 14)
  const b = t.clone().cross(n)
  const bend = 4.5
  const { position, normal } = geometry.attributes
  const direction = new Float32Array(position.count * 3)
  const [out, along] = [new THREE.Vector3(), new THREE.Vector3()]
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)]
    const [nx, ny, nz] = [normal.getX(i), normal.getY(i), normal.getZ(i)]
    const angle = y / bend
    out.copy(n).multiplyScalar(Math.cos(angle)).addScaledVector(t, Math.sin(angle))
    along.copy(t).multiplyScalar(Math.cos(angle)).addScaledVector(n, -Math.sin(angle))
    const p = at.clone().addScaledVector(n, -bend).addScaledVector(out, bend + z).addScaledVector(b, x)
    position.setXYZ(i, p.x, p.y, p.z)
    const m = out.clone().multiplyScalar(nz).addScaledVector(along, ny).addScaledVector(b, nx)
    normal.setXYZ(i, m.x, m.y, m.z)
    // The round ends have no direction.
    if (Math.abs(ny) < 0.01) along.toArray(direction, i * 3)
  }
  return geometry.setAttribute('along', new THREE.BufferAttribute(direction, 3))
}

/** Mitochondria in the gap between wall and nucleus, on both faces of the cut: as many as one slice shows. */
function mitochondria(radius: number, core: number) {
  const rand = random(19)
  const [short, long] = CELL.mitochondrionLength.map(um)
  const placed: { at: THREE.Vector3; length: number }[] = []
  const beans = { whole: [] as THREE.BufferGeometry[], cut: [] as THREE.BufferGeometry[], core: [] as THREE.BufferGeometry[] }
  for (let tries = 0; tries < 4000 && placed.length < CELL.mitochondriaPerSlice; tries++) {
    const side = rand() < 0.6 ? 0 : 1
    const angle = (rand() - 0.5) * 2.7
    const inner = exit(CELL_CUT, side, angle, NUCLEUS_CENTRE, nucleusRadius)
    const outer = exit(CELL_CUT, side, angle, ORIGIN, cellRadius)
    const room = inner.distanceTo(outer) - SKIN - 2 * radius - 0.12
    if (room < 0) continue
    const n = outer.clone().sub(inner).normalize()
    const length = short + rand() * (long - short)
    const at = inner.clone().addScaledVector(n, 0.06 + radius + rand() * room)
    if (placed.some((o) => o.at.distanceTo(at) < (o.length + length) / 2 + 0.12)) continue
    placed.push({ at, length })
    const face = CELL_CUT.normals[side]
    const t = n.clone().cross(face).normalize()
    // Every third one was missed by the cut and sticks out whole; the others are sliced, some at a slant.
    if (placed.length % 3 === 0) {
      beans.whole.push(bean(at, n, t.applyAxisAngle(n, (rand() - 0.5) * 0.5), radius, length))
    } else {
      at.addScaledVector(face, -0.06 * rand())
      t.applyAxisAngle(n, (rand() - 0.5) * 0.4)
      beans.cut.push(bean(at, n, t, radius, length))
      beans.core.push(bean(at, n, t, core, length - 2 * (radius - core)))
    }
  }
  return { whole: mergeGeometries(beans.whole), cut: mergeGeometries(beans.cut), core: mergeGeometries(beans.core) }
}

/** A young red blood cell (polychromatic erythroblast): first whole, then with a wedge taken out. */
export function cell(): Scene {
  const red = '#c9473f'
  const matte = { rim: 0.85, grain: 5, breathes: true }
  // A little inside the whole cell, which is still there while the wedge fades in.
  const wallBall = { ...CELL_BALL, radius: RADIUS - 0.02 }
  const fillBall = { ...CELL_BALL, radius: RADIUS - 0.02 - SKIN }
  const wall = radiusOf(wallBall)
  const hollow = { centre: NUCLEUS_CENTRE, radius: NUCLEUS_RADIUS - 0.08 }
  const girth = um(CELL.mitochondrionWidth) / 2
  const core = girth - 0.055
  const beans = mitochondria(girth, core)

  const parts = [
    new Builder({ ...matte, cut: CELL_CUT, face: '#f0b3a2', solid: wallBall, hollow }).mesh(unevenBall(wall), red),
    // What fills the cell: haemoglobin and ribosomes, too small to draw one by one.
    new Builder({ breathes: true, cut: CELL_CUT, face: '#a8423d', solid: fillBall, hollow, nest: 1, pattern: 1, shade: deep(CELL_CUT, 0.3, 2.3, 0.42) }).mesh(unevenBall(radiusOf(fillBall)), red),
    new Builder({ rim: 0.6, cut: CELL_CUT, face: '#ffd9a0', nest: 2, girth }).mesh(beans.cut, '#e39a4f'),
    new Builder({ rim: 0.6, cut: CELL_CUT, face: '#e08a45', nest: 3, pattern: 2, girth: core }).mesh(beans.core, '#e39a4f'),
    new Builder({ rim: 0.7, grain: 14 }).mesh(beans.whole, '#e39a4f'),
    new Builder({ rim: 0.4, glow: 0.7 }).path(cutLine(CELL_CUT, ORIGIN, wall), 0.022, '#ffd0c0', 6, 420, true),
  ]
  return {
    unit: UM,
    position: MARROW_SITE.clone(),
    layers: [
      new Builder({ ...matte, glow: 0.12 }).mesh(unevenBall(cellRadius), red).layer({ appear: [0.03, 0.012], vanish: [60e-6, 34e-6] }),
      ...parts.map((part) => part.layer({ appear: [100e-6, 70e-6], vanish: [6e-6, 3e-6] })),
    ],
  }
}
