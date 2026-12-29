import * as THREE from 'three'
import { PHONE } from '../device'
import { CELL, DNA } from '../sizes'
import { nucleusRadius, unevenBall } from '../scenes/cell'
import { Builder, random, type Opening } from '../scenes/kit'
import { INSIDE, RADIUS, shadeOf, wander } from '../scenes/nucleus'
import { layTube, tubeIndex } from './tube'

/** Everything here is in micrometres, from the middle of the nucleus. */

const UP = new THREE.Vector3(0, 1, 0)
const smooth = THREE.MathUtils.smoothstep
/** Phones get fewer and thicker ropes. */
const [GRID, ROPE, STEPS, SIDES] = PHONE ? [0.64, 0.28, 2, 5] : [0.46, 0.2, 3, 7]
/** A single thread, as wide as the string of beads. */
const THREAD = (DNA.fibre * 1e6 * 1.35) / 2
const SPREAD = 2.4
/** The window in the wall, through which the packed threads can be seen. */
const WINDOW: Opening = { centre: [0.25, 0.1], half: [4.3, 4], power: 2.3, behind: 0 }

/** The threads of all 46 chromosomes, packed. Two morphs undo that: one spreads them out, one makes them thin. */
export function tangle() {
  const paths = wander(GRID, INSIDE - ROPE, () => false).map((of) => of.filter((p) => p.length > 3))

  // The string of beads becomes one of these threads: the one that runs closest to the surface.
  let best = { far: 0, at: new THREE.Vector3(), along: UP }
  for (const path of paths.flat())
    for (let i = 2; i < path.length - 2; i++) {
      const along = path[i + 1].clone().sub(path[i - 1]).normalize()
      const far = path[i].clone().addScaledVector(along, -path[i].dot(along)).length()
      if (far > best.far) best = { far, at: path[i], along }
    }
  // Turn everything so that this thread runs upwards on the side that faces us.
  const turn = new THREE.Quaternion().setFromUnitVectors(best.along, UP)
  const front = best.at.clone().applyQuaternion(turn)
  turn.premultiply(new THREE.Quaternion().setFromAxisAngle(UP, -Math.atan2(front.x, front.z)))
  const home = best.at.clone().applyQuaternion(turn)
  const spread = (p: THREE.Vector3) => {
    const loose = smooth(p.distanceTo(home), 0.2, 2) * 1.1
    const wave = new THREE.Vector3(Math.sin(p.y * 1.3 + 1) + Math.sin(p.z * 0.7), Math.sin(p.z * 1.2 + 3) + Math.sin(p.x * 0.8), Math.sin(p.x * 1.4 + 5) + Math.sin(p.y * 0.6))
    return p.clone().multiplyScalar(SPREAD).addScaledVector(wave, loose)
  }

  const [position, normal, color, apart, thin, index] = Array.from({ length: 6 }, (): number[] => [])
  const light = random(23)
  paths.forEach((of, chromosome) => {
    const { r, g, b } = shadeOf(chromosome, light())
    for (const path of of) {
      const curve = new THREE.CatmullRomCurve3(path.map((p) => p.clone().applyQuaternion(turn)))
      const middle = curve.getPoints((path.length - 1) * STEPS)
      const ends = [middle[0].clone().sub(middle[1]).normalize(), middle[middle.length - 1].clone().sub(middle[middle.length - 2]).normalize()]
      // Two more rings at each end close it with a round cap.
      const rings = [
        ...[[0.95, 0.15], [0.6, 0.75]].map(([out, size]) => ({ at: middle[0], cap: ends[0], out, size })),
        ...middle.map((at) => ({ at, cap: UP, out: 0, size: 1 })),
        ...[[0.6, 0.75], [0.95, 0.15]].map(([out, size]) => ({ at: middle[middle.length - 1], cap: ends[1], out, size })),
      ]
      index.push(...tubeIndex(rings.length, SIDES, position.length / 3))
      layTube(rings.map((ring) => ring.at.clone().addScaledVector(ring.cap, ring.out * ROPE)), 0, rings.length, SIDES, (i, _, way) => {
        const { at, cap, out, size } = rings[i]
        const off = way.clone().multiplyScalar(size).addScaledVector(cap, out).multiplyScalar(ROPE)
        const away = spread(at).sub(at)
        position.push(at.x + off.x, at.y + off.y, at.z + off.z)
        const n = way.clone().multiplyScalar(size).addScaledVector(cap, out).normalize()
        normal.push(n.x, n.y, n.z)
        color.push(r, g, b)
        apart.push(away.x, away.y, away.z)
        off.multiplyScalar(THREAD / ROPE - 1)
        thin.push(off.x, off.y, off.z)
      })
    }
  })
  const geometry = new THREE.BufferGeometry()
  geometry.setIndex(index)
  const attribute = (list: number[]) => new THREE.Float32BufferAttribute(list, 3)
  geometry.setAttribute('position', attribute(position)).setAttribute('normal', attribute(normal)).setAttribute('color', attribute(color))
  geometry.morphAttributes.position = [attribute(apart), attribute(thin)]
  geometry.morphTargetsRelative = true

  const layer = new Builder({ rim: 0.6, glow: 0.05, grain: 12 }).mesh(geometry, '#ffffff').layer()
  const mesh = layer.object.children[0] as THREE.Mesh
  return {
    layer,
    /** Where the string of beads lies while everything is spread out. */
    site: spread(home),
    set(loose: number, slim: number) {
      mesh.morphTargetInfluences = [loose, slim]
    },
  }
}

/** The wall of the nucleus with its pores, and a window to look in. */
export function wall() {
  const { centre, half, power, behind } = WINDOW
  const inWindow = (p: THREE.Vector3, margin: number) =>
    p.z > behind && (Math.abs(p.x - centre[0]) / (half[0] + margin)) ** power + (Math.abs(p.y - centre[1]) / (half[1] + margin)) ** power < 1
  const shell = new Builder({ rim: 0.8, grain: 9, opening: WINDOW }).mesh(unevenBall(nucleusRadius), '#5f50ab')
  const lining = new Builder({ rim: 0, opening: WINDOW }).mesh(new THREE.SphereGeometry(INSIDE, 64, 44), '#2c2458', THREE.BackSide)

  const pores = new Builder({ rim: 0.8 })
  const size = (CELL.pore * 1e6) / 2
  const PORES = PHONE ? 420 : 900
  for (let i = 0; i < PORES; i++) {
    const y = 1 - (2 * (i + 0.5)) / PORES
    const s = Math.sqrt(1 - y * y)
    const out = new THREE.Vector3(Math.cos(i * 2.399963) * s, y, Math.sin(i * 2.399963) * s)
    const at = out.clone().multiplyScalar(nucleusRadius(out))
    if (inWindow(at, 0.22)) continue
    const turn = new THREE.Quaternion().setFromUnitVectors(UP, out)
    pores.ball(at, size, '#e4dcff', 'ring', turn).ball(at, [size * 0.6, size * 0.15, size * 0.6], '#1d1740', 'roughBall', turn)
  }

  const rim: THREE.Vector3[] = []
  const thick = RADIUS - INSIDE
  for (let i = 0; i < 160; i++) {
    const a = (i / 160) * 2 * Math.PI
    const oval = (v: number) => Math.sign(v) * Math.abs(v) ** (2 / power)
    const [x, y] = [centre[0] + half[0] * oval(Math.cos(a)), centre[1] + half[1] * oval(Math.sin(a))]
    let z = Math.sqrt(RADIUS ** 2 - x * x - y * y)
    for (let k = 0; k < 4; k++) z = Math.sqrt((nucleusRadius(new THREE.Vector3(x, y, z).normalize()) - thick / 2) ** 2 - x * x - y * y)
    rim.push(new THREE.Vector3(x, y, z))
  }
  const edge = new Builder({ rim: 0.4, glow: 0.25 }).path(rim, thick * 0.62, '#c3b6f2', 8, 480, true)
  return [shell, lining, pores, edge].map((part) => part.layer())
}
