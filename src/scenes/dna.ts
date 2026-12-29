import * as THREE from 'three'
import { DNA, NUCLEOSOME as N } from '../sizes'
import { random } from './kit'

/** Everything here is in nanometres. */
const NM = 1e-9
const nm = (metres: number) => metres / NM

const RISE = nm(DNA.rise)
const TWIST = (2 * Math.PI) / DNA.basePairsPerTurn
const RADIUS = nm(N.superhelixRadius)
const CLIMB = nm(N.superhelixPitch) / (2 * Math.PI)
const TURN = (N.turns * 2 * Math.PI) / (N.basePairs - 1)

/** Place of one base pair: z runs along the helix, y towards the first strand, x to the major groove. */
export type Pair = { origin: THREE.Vector3; x: THREE.Vector3; y: THREE.Vector3; z: THREE.Vector3 }
type Frame = { at: THREE.Vector3; along: THREE.Vector3; inward: THREE.Vector3 }
export type Bead = { centre: THREE.Vector3; axis: THREE.Vector3; wrapped: Pair[]; linker: Pair[] }

const basis = (f: Frame) =>
  new THREE.Matrix4().makeBasis(f.along, f.inward, f.along.clone().cross(f.inward)).setPosition(f.at)

/** The left-handed path of DNA around one nucleosome, before it is put in place. */
function wrapAt(i: number): Frame {
  const a = i * TURN
  return {
    at: new THREE.Vector3(RADIUS * Math.cos(a), RADIUS * Math.sin(a), -CLIMB * a),
    along: new THREE.Vector3(-RADIUS * Math.sin(a), RADIUS * Math.cos(a), -CLIMB).normalize(),
    inward: new THREE.Vector3(-Math.cos(a), -Math.sin(a), 0),
  }
}
const WRAP = Array.from({ length: N.basePairs }, (_, i) => wrapAt(i))
const ENTRY_INVERSE = basis(WRAP[0]).invert()
const LOCAL_CENTRE = new THREE.Vector3(0, 0, (-CLIMB * TURN * (N.basePairs - 1)) / 2)

const move = (f: Frame, m: THREE.Matrix4): Frame => ({
  at: f.at.clone().applyMatrix4(m),
  along: f.along.clone().transformDirection(m),
  inward: f.inward.clone().transformDirection(m),
})

const pairFrom = (f: Frame, angle: number): Pair => {
  const side = f.along.clone().cross(f.inward)
  const x = f.inward.clone().multiplyScalar(Math.cos(angle)).addScaledVector(side, Math.sin(angle))
  return { origin: f.at.clone(), x, y: f.along.clone().cross(x), z: f.along.clone() }
}

/**
 * A string of nucleosomes joined by straight linkers. Each new one may roll freely around its linker;
 * we pick the roll that keeps the string compact without two nucleosomes touching.
 */
function stringOfBeads(count: number): Bead[] {
  const rand = random(5)
  const beads: Bead[] = []
  let entry: Frame = { at: new THREE.Vector3(), along: new THREE.Vector3(1, 0, 0), inward: new THREE.Vector3(0, 1, 0) }
  let angle = 0
  const LINK = (N.linkerBasePairs + 1) * RISE
  const ROLLS = 40

  const place = (f: Frame, roll: number) => {
    const rolled = { ...f, inward: f.inward.clone().applyAxisAngle(f.along, roll) }
    const m = basis(rolled).multiply(ENTRY_INVERSE)
    const exit = move(WRAP[WRAP.length - 1], m)
    return { m, exit, centre: LOCAL_CENTRE.clone().applyMatrix4(m) }
  }
  const cost = (centre: THREE.Vector3, before: THREE.Vector3[]) => {
    const wantedX = (before.length ? before[before.length - 1].x : -9) + 9
    let c = (centre.x - wantedX) ** 2 * 0.6 + centre.y ** 2 + centre.z ** 2
    for (const o of before.slice(-8)) c += 60 * Math.max(0, 11.6 - o.distanceTo(centre)) ** 2
    return c
  }

  for (let i = 0; i < count; i++) {
    const before = beads.map((b) => b.centre)
    let best = { cost: Infinity, roll: 0 }
    for (let a = 0; a < ROLLS; a++) {
      const roll = ((a + rand() * 0.5) / ROLLS) * 2 * Math.PI
      const first = place(entry, roll)
      const here = cost(first.centre, before)
      if (here >= best.cost) continue
      const next = { ...first.exit, at: first.exit.at.clone().addScaledVector(first.exit.along, LINK) }
      let ahead = Infinity
      for (let b = 0; b < 16; b++) {
        ahead = Math.min(ahead, cost(place(next, (b / 16) * 2 * Math.PI).centre, [...before, first.centre]))
      }
      if (here + ahead < best.cost) best = { cost: here + ahead, roll }
    }
    const { m, exit, centre } = place(entry, best.roll)
    angle -= best.roll
    const wrapped = WRAP.map((f, n) => pairFrom(move(f, m), angle + n * TWIST))
    angle += (N.basePairs - 1) * TWIST
    const linker = Array.from({ length: N.linkerBasePairs }, (_, n) =>
      pairFrom({ ...exit, at: exit.at.clone().addScaledVector(exit.along, (n + 1) * RISE) }, angle + (n + 1) * TWIST),
    )
    angle += (N.linkerBasePairs + 1) * TWIST
    beads.push({ centre, axis: new THREE.Vector3(0, 0, 1).transformDirection(m), wrapped, linker })
    entry = { ...exit, at: exit.at.clone().addScaledVector(exit.along, LINK) }
  }
  return beads
}

export const BEADS = stringOfBeads(121)
export const MIDDLE = 60

/** Example letters, made up for this site. The A at TARGET_INDEX is the pair we end at. */
export const LINKER_LETTERS = 'CATTGACCTAAGTCGGTTACGATACCTGATTGCAAC'
export const TARGET_INDEX = 18

/** Turn the string so that it runs across the screen and centre it on the middle nucleosome. */
const camFromHelix = (() => {
  const { linker } = BEADS[MIDDLE]
  const target = linker[TARGET_INDEX]
  const crowd = BEADS[MIDDLE].centre.clone().add(BEADS[MIDDLE + 1].centre).multiplyScalar(0.5)
  const away = target.origin.clone().sub(crowd)
  return away.addScaledVector(target.z, -away.dot(target.z)).normalize()
})()
const run = new THREE.Vector3(1, 0, 0)
const depth = camFromHelix.clone().addScaledVector(run, -camFromHelix.dot(run)).normalize()
const from = new THREE.Matrix4().makeBasis(run, depth.clone().cross(run), depth)
const tilt = new THREE.Matrix4().makeRotationZ(0.3)
export const CHROMATIN_TURN = new THREE.Quaternion().setFromRotationMatrix(tilt.multiply(from.transpose()))

{
  const shift = BEADS[MIDDLE].centre.clone()
  const place = (p: Pair) => {
    p.origin.sub(shift).applyQuaternion(CHROMATIN_TURN)
    for (const a of [p.x, p.y, p.z]) a.applyQuaternion(CHROMATIN_TURN)
  }
  for (const b of BEADS) {
    b.centre.sub(shift).applyQuaternion(CHROMATIN_TURN)
    b.axis.applyQuaternion(CHROMATIN_TURN)
    b.wrapped.forEach(place)
    b.linker.forEach(place)
  }
}

export const TARGET = BEADS[MIDDLE].linker[TARGET_INDEX]
/** Direction from the target base pair to a camera that sees the helix from its free side. */
export const HELIX_SIDE = camFromHelix.applyQuaternion(CHROMATIN_TURN)

/** A point given in a base pair's own axes, in nanometres. */
export const inPair = (p: Pair, x: number, y: number, z = 0) =>
  p.origin.clone().addScaledVector(p.x, x).addScaledVector(p.y, y).addScaledVector(p.z, z)
