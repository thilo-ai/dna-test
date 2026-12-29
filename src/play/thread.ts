import * as THREE from 'three'
import { BEADS, MIDDLE } from '../scenes/dna'
import { DNA } from '../sizes'
import { STEP, WRAPPED } from '../structures'
import { matrixOf } from '../structures/pdb'

/** Everything here is in nanometres. The thread always runs upwards, along y. */

const Y = new THREE.Vector3(0, 1, 0)
const { lerp, smoothstep } = THREE.MathUtils
const turned = (v: THREE.Vector3, angle: number) => v.clone().applyAxisAngle(Y, angle)

/** The average step of the measured helix, taken as a screw: so far up and so far round for each pair. */
const screw = (() => {
  const [at, turn] = [new THREE.Vector3(), new THREE.Quaternion()]
  STEP.decompose(at, turn, new THREE.Vector3())
  const angle = 2 * Math.acos(Math.min(1, Math.abs(turn.w)))
  const axis = new THREE.Vector3(turn.x, turn.y, turn.z).multiplyScalar(Math.sign(turn.w)).normalize()
  const rise = at.dot(axis)
  // A point the axis runs through, from how far the step moves aside while it turns.
  const aside = at.clone().addScaledVector(axis, -rise)
  const through = aside.clone().multiplyScalar(0.5).add(axis.clone().cross(aside).multiplyScalar(0.5 / Math.tan(angle / 2)))
  const upright = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(axis, Y))
  return { angle, rise, first: upright.multiply(new THREE.Matrix4().makeTranslation(through.negate())) }
})()
/** Length of straight DNA, and its twist, per base pair. */
export const RISE = screw.rise
export const TWIST = screw.angle
/** Brings a base pair from its own axes to the foot of the upright helix. */
export const UPRIGHT = screw.first

/** Two nucleosomes with their two linkers, as the journey has them. The string repeats this over and over. */
const REPEAT = BEADS.slice(MIDDLE, MIDDLE + 2)
const NEXT = BEADS[MIDDLE + 2]
const LINKER = REPEAT[0].linker.length
const REPEAT_LENGTH = 2 * (WRAPPED.length + LINKER) * RISE

/** From one repeat to the next, turned so that the string runs up the y axis. */
const packed = (() => {
  const step = matrixOf(NEXT.wrapped[0].pair).multiply(matrixOf(REPEAT[0].wrapped[0].pair).invert())
  const [move, turn] = [new THREE.Vector3(), new THREE.Quaternion()]
  step.decompose(move, turn, new THREE.Vector3())
  const axis = new THREE.Vector3(turn.x, turn.y, turn.z).normalize()
  if (axis.dot(move) < 0) axis.negate()
  const angle = 2 * Math.atan2(new THREE.Vector3(turn.x, turn.y, turn.z).dot(axis), turn.w)
  const pitch = move.dot(axis)
  const aside = move.clone().addScaledVector(axis, -pitch)
  const through = aside.clone().multiplyScalar(0.5).add(axis.clone().cross(aside).multiplyScalar(0.5 / Math.tan(angle / 2)))
  const upright = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(axis, Y))
  const start = REPEAT[0].centre.clone().sub(through).applyMatrix4(upright).y
  return { angle, pitch, all: new THREE.Matrix4().makeTranslation(0, -start, 0).multiply(upright).multiply(new THREE.Matrix4().makeTranslation(through.negate())) }
})()

/** Each nucleosome: its centre, the way its axis points, and its DNA as a coil around that axis. */
const beads = REPEAT.map((bead) => {
  const points = bead.wrapped.map((p) => p.pair.origin.clone().applyMatrix4(packed.all))
  const centre = bead.centre.clone().applyMatrix4(packed.all)
  const axis = bead.axis.clone().transformDirection(packed.all)
  if (points[points.length - 1].clone().sub(points[0]).dot(axis) < 0) axis.negate()
  /** Turns the finished nucleosome so that its axis lies along the thread. */
  const lying = new THREE.Quaternion().setFromUnitVectors(axis, Y)
  let last = 0
  const coil = points.map((p) => {
    const q = p.clone().sub(centre).applyQuaternion(lying)
    let angle = Math.atan2(q.z, q.x)
    angle += Math.round((last - angle) / (2 * Math.PI)) * 2 * Math.PI
    last = angle
    return { radius: Math.hypot(q.x, q.z), angle, up: q.y }
  })
  return {
    coil,
    centre,
    upright: lying.clone().invert(),
    move: packed.all.clone().multiply(bead.move),
    lying,
    linker: bead.linker.map((p) => p.pair.origin.clone().applyMatrix4(packed.all)),
  }
})

export type Shape = {
  /** One repeat of the thread, with a point before it and one after it. */
  points: THREE.Vector3[]
  /** Where the two histone cores sit, and their size from 0 to 1. */
  cores: THREE.Matrix4[]
  /** From one repeat to the next: so far up, and turned by so much. */
  pitch: number
  angle: number
  /** How long the string is, as a share of the straight thread. */
  share: number
  /** Its full width. */
  width: number
}

const lengthOf = (points: THREE.Vector3[]) => points.reduce((sum, p, i) => (i ? sum + p.distanceTo(points[i - 1]) : 0), 0)

/**
 * The thread wound up by an amount from 0 (straight) to 1 (beads on a string). It curls into a coil that gets
 * wider and shorter until it fits the measured nucleosome. The DNA itself keeps its length: from that follows
 * how far apart the nucleosomes are.
 */
export function wind(amount: number, every: number): Shape {
  const curl = smoothstep(amount, 0, 0.75)
  const settle = smoothstep(amount, 0.4, 1)
  const coils = beads.map(({ coil, upright }) => {
    const first = coil[0]
    const last = coil[coil.length - 1]
    const around = (last.angle - first.angle) * 4.18
    const straight = (coil.length - 1) * RISE
    // What is not used up going round is left for going along.
    const along = Math.sqrt(Math.max(0, straight ** 2 - (around * curl) ** 2))
    const lean = new THREE.Quaternion().slerp(upright, settle)
    return coil.map((c, j) => {
      const up = lerp((j / (coil.length - 1) - 0.5) * along, c.up, smoothstep(curl, 0.75, 1))
      const r = c.radius * curl
      return new THREE.Vector3(Math.cos(c.angle) * r, up, Math.sin(c.angle) * r).applyQuaternion(lean)
    })
  })

  const layOut = (pitch: number) => {
    const share = lerp(0.5, (beads[1].centre.y - beads[0].centre.y) / packed.pitch, settle)
    const centres = beads.map((b, k) => new THREE.Vector3(b.centre.x * settle, k * share * pitch, b.centre.z * settle))
    const wrapped = coils.map((coil, k) => coil.map((p) => p.clone().add(centres[k])))
    const after = wrapped[0].slice(0, 2).map((p) => turned(p, packed.angle).setY(p.y + pitch))
    const points: THREE.Vector3[] = []
    wrapped.forEach((coil, k) => {
      points.push(...coil)
      const n = coil.length
      const [to, beyond] = k === 0 ? wrapped[1] : after
      const start = coil[n - 1].clone().sub(coil[n - 2]).multiplyScalar(LINKER + 1)
      const end = beyond.clone().sub(to).multiplyScalar(LINKER + 1)
      for (let i = 1; i <= LINKER; i++) {
        const t = i / (LINKER + 1)
        const p = coil[n - 1].clone().multiplyScalar(2 * t ** 3 - 3 * t ** 2 + 1)
        p.addScaledVector(start, t ** 3 - 2 * t ** 2 + t).addScaledVector(to, 3 * t ** 2 - 2 * t ** 3).addScaledVector(end, t ** 3 - t ** 2)
        // At the end the linker takes the bent path of the journey.
        points.push(p.lerp(beads[k].linker[i - 1], smoothstep(amount, 0.8, 1)))
      }
    })
    points.push(after[0])
    return { points, centres }
  }
  // Bring the nucleosomes closer, starting from the straight thread, until the DNA between them is used up.
  const extra = (pitch: number) => lengthOf(layOut(pitch).points) - REPEAT_LENGTH
  let [low, high] = [REPEAT_LENGTH * 1.02, REPEAT_LENGTH * 1.02]
  for (let left = extra(high); left > 0 && low > packed.pitch; ) {
    const next = extra(low * 0.96)
    if (next >= left) break
    high = low
    low *= 0.96
    left = next
  }
  for (let i = 0; i < 8; i++) {
    const middle = (low + high) / 2
    if (extra(middle) > 0) high = middle
    else low = middle
  }
  const pitch = lerp((low + high) / 2, packed.pitch, smoothstep(amount, 0.7, 1))
  const { points, centres } = layOut(pitch)

  const cores = beads.map((b, k) => {
    const lean = new THREE.Quaternion().slerp(b.upright, settle).multiply(b.lying)
    const size = Math.max(1e-4, curl)
    return new THREE.Matrix4()
      .compose(centres[k], lean, new THREE.Vector3(size, size, size))
      .multiply(new THREE.Matrix4().makeTranslation(b.centre.clone().negate()))
      .multiply(b.move)
  })
  const width = 2 * Math.max(...points.map((p) => Math.hypot(p.x, p.z))) + DNA.diameter * 1e9
  const kept = points.filter((_, i) => i % every === 0 || i === points.length - 1)
  const before = turned(points[points.length - 1 - every], -packed.angle)
  before.y -= pitch
  const beyond = turned(points[every], packed.angle)
  beyond.y += pitch
  return { points: [before, ...kept, beyond], cores, pitch, angle: packed.angle, share: pitch / REPEAT_LENGTH, width }
}
