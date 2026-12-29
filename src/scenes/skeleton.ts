import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import joints from './figure.json'
import { blend, egg, limb, skinOf, type Solid } from './soft'

const v = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z)
type Triple = [number, number, number]
const line = (points: Triple[]) => new THREE.CatmullRomCurve3(points.map((p) => v(...p)))
const { lerp, smoothstep } = THREE.MathUtils

/**
 * A strip with an oval section and round ends that follows a curve. The section gives half the height and
 * half the thickness at each point from 0 to 1; the thin side faces away from the middle of the chest.
 */
function strap(curve: THREE.Curve<THREE.Vector3>, section: (t: number) => [number, number], steps = 36, sides = 12) {
  const length = curve.getLength()
  const position: number[] = []
  const normal: number[] = []
  const index: number[] = []
  const [out, up, p] = [v(0, 0), v(0, 0), v(0, 0)]
  for (let i = 0; i <= steps; i++) {
    const t = (1 - Math.cos((i / steps) * Math.PI)) / 2
    const [high, thick] = section(t)
    const end = Math.min(1, (Math.min(t, 1 - t) * length) / high)
    const round = Math.max(0.02, Math.sqrt(1 - (1 - end) ** 2))
    curve.getPointAt(t, p)
    const along = curve.getTangentAt(t)
    out.set(p.x, 0, p.z).addScaledVector(along, -(p.x * along.x + p.z * along.z)).normalize()
    up.crossVectors(along, out)
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * 2 * Math.PI
      const [c, d] = [Math.cos(a), Math.sin(a)]
      const at = p.clone().addScaledVector(up, c * high * round).addScaledVector(out, d * thick * round)
      const n = up.clone().multiplyScalar(c / high).addScaledVector(out, d / thick).normalize()
      n.addScaledVector(along, (1 - end) * (t < 0.5 ? -1 : 1) * 2).normalize()
      position.push(...at.toArray())
      normal.push(...n.toArray())
      if (i === steps) continue
      const [q, r] = [i * sides + s, i * sides + ((s + 1) % sides)]
      index.push(q, q + sides, r, r, q + sides, r + sides)
    }
  }
  const geometry = new THREE.BufferGeometry().setIndex(index)
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  return geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
}

/** A long bone: slim in the middle, wider at both ends. */
const shaft = (a: THREE.Vector3, b: THREE.Vector3, slim: number, ra: number, rb: number) =>
  strap(new THREE.LineCurve3(a, b), (t) => {
    const r = slim + (ra - slim) * (1 - smoothstep(t, 0, 0.22)) + (rb - slim) * smoothstep(t, 0.78, 1)
    return [r, r]
  }, 22)

const ball = (at: THREE.Vector3, r: number, squash: Triple = [1, 1, 1]) => {
  const geometry = new THREE.SphereGeometry(r, 24, 16).scale(...squash).translate(...at.toArray())
  geometry.deleteAttribute('uv')
  return geometry
}

function mirrored(geometry: THREE.BufferGeometry) {
  const other = geometry.clone().scale(-1, 1, 1)
  const index = other.index!
  for (let i = 0; i < index.count; i += 3) {
    const [a, b] = [index.getX(i), index.getX(i + 1)]
    index.setX(i, b)
    index.setX(i + 1, a)
  }
  return other
}

/** How far forward the middle of the spine lies at a height: hollow in the back and neck, round at the chest. */
const SPINE: [number, number][] = [[0.98, -0.052], [1.03, -0.038], [1.08, -0.032], [1.14, -0.04], [1.22, -0.054], [1.32, -0.058], [1.42, -0.044], [1.5, -0.018], [1.6, -0.006]]
const spineAt = (y: number) => {
  const i = Math.max(0, Math.min(SPINE.length - 2, SPINE.findIndex(([h]) => h > y) - 1))
  const [[y0, z0], [y1, z1]] = [SPINE[i], SPINE[i + 1]]
  return lerp(z0, z1, smoothstep(y, y0, y1))
}

/** From the lowest lumbar vertebra to the top of the neck: height of the middle, half width, half height. */
const VERTEBRAE = [
  ...Array.from({ length: 5 }, (_, i) => [1.018 + i * 0.034, 0.0245 - i * 0.0009, 0.0135]),
  ...Array.from({ length: 12 }, (_, i) => [1.183 + i * 0.0242, 0.0185 - i * 0.0005, 0.0098]),
  ...Array.from({ length: 6 }, (_, i) => [1.471 + i * 0.0178, 0.0125, 0.007]),
]

function spine() {
  const bones: THREE.BufferGeometry[] = []
  const discs: THREE.BufferGeometry[] = []
  const profile = [[0, -1], [0.8, -1], [0.97, -0.94], [1, -0.8], [0.86, -0.3], [0.84, 0], [0.86, 0.3], [1, 0.8], [0.97, 0.94], [0.8, 1], [0, 1]]
  VERTEBRAE.forEach(([y, wide, high], i) => {
    const z = spineAt(y)
    const lean = Math.atan2(spineAt(y + 0.01) - spineAt(y - 0.01), 0.02)
    const body = new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r * wide, h * high)), 28)
    body.deleteAttribute('uv')
    bones.push(body.scale(1, 1, 0.8).rotateX(lean).translate(0, y, z))
    if (i < VERTEBRAE.length - 1) {
      const next = (y + VERTEBRAE[i + 1][0]) / 2
      discs.push(ball(v(0, next, spineAt(next)), wide * 0.95, [1, 0.3, 0.8]))
    }
    // The wings to both sides, and the spur we can feel along the back.
    const back = z - wide * 0.8
    const span = i < 5 ? 0.043 : i < 17 ? 0.031 : 0.024
    for (const s of [-1, 1]) bones.push(shaft(v(s * 0.008, y, back), v(s * span, y + 0.004, back - 0.006), 0.0042, 0.006, 0.0055))
    bones.push(shaft(v(0, y, back), v(0, y - (i < 5 ? 0.004 : 0.012), back - 0.016), 0.0045, 0.006, 0.005))
  })
  return { bones, discs }
}

/** Half the width of the chest at the widest point of each rib. */
const REACH = [0.052, 0.079, 0.098, 0.111, 0.119, 0.124, 0.127, 0.127, 0.125, 0.12, 0.111, 0.094]
/** How far each rib comes down on its way to the front, and how far forward its bony part ends. */
const DROP = [0.036, 0.046, 0.055, 0.062, 0.07, 0.078, 0.084, 0.086, 0.08, 0.07, 0.05, 0.03]
const FRONT = [0.042, 0.056, 0.067, 0.076, 0.083, 0.087, 0.088, 0.083, 0.073, 0.058]
/** Where the upper seven meet the breastbone. */
const STERNUM: [number, number][] = [[1.408, 0.05], [1.382, 0.061], [1.356, 0.069], [1.33, 0.076], [1.304, 0.082], [1.281, 0.086], [1.262, 0.088]]

function ribs() {
  const bones: THREE.BufferGeometry[] = []
  const cartilage: THREE.BufferGeometry[] = []
  const tips: Triple[] = []
  REACH.forEach((w, i) => {
    const y = 1.183 + (11 - i) * 0.0242
    const z = spineAt(y) - 0.012
    const d = DROP[i]
    const zBack = Math.max(z - 0.018, -0.083)
    const start: Triple[] = [[0.017, y, z], [w * 0.48, y - 0.001, zBack], [w * 0.88, y - d * 0.2, -0.045 - (i > 9 ? 0.012 : 0)]]
    if (i > 9) {
      start.push(...(i === 10 ? ([[w, y - d * 0.55, -0.005], [w * 0.98, y - d, 0.03]] as Triple[]) : ([[w * 1.02, y - d, -0.02]] as Triple[])))
      bones.push(strap(line(start), () => [0.0052, 0.0032], 28))
      return
    }
    const f = FRONT[i]
    const end: Triple = [w * (i < 7 ? 0.6 : 0.6 + (i - 6) * 0.075), y - d, f]
    bones.push(strap(line([...start, [w, y - d * 0.5, (f - 0.045) * 0.35], [w * 0.92, y - d * 0.8, f * 0.68], end]), () => [0.0062, 0.0035], 44))
    // The front ends are cartilage: straight to the breastbone, or up along the rib above.
    if (i < 7) {
      const [sy, sz] = STERNUM[i]
      cartilage.push(strap(line([end, [lerp(end[0], 0.016, 0.5), lerp(end[1], sy, i < 4 ? 0.5 : 0.25), lerp(f, sz, 0.6) + 0.002], [0.014, sy, sz]]), () => [0.0056, 0.0038], 24))
    } else {
      const above = tips[i - 1]
      const join: Triple = [above[0] * 0.72, above[1] + 0.012, above[2] + 0.002]
      cartilage.push(strap(line([end, [(end[0] + join[0]) / 2, (end[1] + join[1]) / 2 - 0.006, (end[2] + join[2]) / 2 + 0.002], join]), () => [0.005, 0.0036], 20))
    }
    tips[i] = end
  })
  return { bones: bones.flatMap((g) => [g, mirrored(g)]), cartilage: cartilage.flatMap((g) => [g, mirrored(g)]) }
}

/** The right half of the hip bone, seen from us: a curved wing, the socket, and the ring in front of and below it. */
function hipSolids(): Solid[] {
  const crest: Triple[] = [[0.034, 0.985, -0.074], [0.045, 1.016, -0.07], [0.068, 1.036, -0.05], [0.09, 1.045, -0.022], [0.11, 1.043, 0.006], [0.121, 1.026, 0.03], [0.119, 1.002, 0.045]]
  const rim = line(crest).getSpacedPoints(12)
  const socket = v(0.088, 0.945, -0.012)
  return [
    ...rim.map((p) => limb(socket, p, 0.0095, 0.0075)),
    ...rim.slice(1).map((p, i) => limb(rim[i], p, 0.0085, 0.0085)),
    egg([0.092, 0.935, -0.008], [0.03, 0.031, 0.028]),
    limb(v(0.078, 0.935, 0.012), v(0.014, 0.905, 0.046), 0.0115, 0.0105),
    limb(v(0.013, 0.908, 0.046), v(0.012, 0.886, 0.04), 0.0105, 0.009),
    limb(v(0.012, 0.886, 0.04), v(0.05, 0.858, -0.008), 0.008, 0.009),
    limb(v(0.085, 0.918, -0.026), v(0.054, 0.86, -0.018), 0.0155, 0.0135),
  ]
}
/** The bone we fly into. */
export const hipBone = blend(0.012, hipSolids())

function pelvis() {
  const hip = skinOf(hipSolids(), 0.012, [-0.004, 0.836, -0.096], [0.142, 1.064, 0.066], 0.004)
  const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3, 0, 0))
  const sacrum = [
    egg([0, 0.988, -0.056], [0.046, 0.022, 0.017], tilt),
    egg([0, 0.965, -0.067], [0.035, 0.026, 0.014], tilt),
    egg([0, 0.94, -0.075], [0.023, 0.024, 0.011], tilt),
    limb(v(0, 0.925, -0.079), v(0, 0.892, -0.068), 0.009, 0.004),
  ]
  return [hip, mirrored(hip), skinOf(sacrum, 0.014, [-0.056, 0.88, -0.098], [0.056, 1.018, -0.03], 0.004)]
}

function chestPlates() {
  const breastbone = [
    egg([0, 1.408, 0.05], [0.027, 0.023, 0.0075], new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.35, 0, 0))),
    limb(v(0, 1.385, 0.0605), v(0, 1.28, 0.0865), 0.0095, 0.0125),
    limb(v(-0.006, 1.36, 0.068), v(-0.008, 1.29, 0.085), 0.0085, 0.01),
    limb(v(0.006, 1.36, 0.068), v(0.008, 1.29, 0.085), 0.0085, 0.01),
    limb(v(0, 1.27, 0.088), v(0, 1.238, 0.089), 0.007, 0.0035),
  ]
  const [glenoid, top, tip] = [v(0.15, 1.392, -0.026), v(0.07, 1.425, -0.077), v(0.088, 1.296, -0.092)]
  const inner = [0, 0.25, 0.5, 0.75, 1].map((t) => top.clone().lerp(tip, t))
  const blade = [...inner.map((p) => limb(glenoid, p, 0.008, 0.0042)), limb(top, tip, 0.005, 0.0055)]
  const shoulder = skinOf(blade, 0.014, [0.055, 1.28, -0.105], [0.165, 1.44, -0.01], 0.0045)
  return [skinOf(breastbone, 0.01, [-0.036, 1.225, 0.032], [0.036, 1.44, 0.108], 0.0035), shoulder, mirrored(shoulder)]
}

/** Collarbone, arm, hand and thigh follow the joints of the figure around them. */
function limbs() {
  const j = (name: keyof typeof joints) => v(...(joints[name] as Triple))
  const [shoulder, elbow, wrist, knee] = [j('upperarm01 head'), j('lowerarm01 head'), j('wrist head'), j('lowerleg01 head')]
  const hipJoint = v(0.092, 0.932, -0.008)
  const neck = v(0.134, 0.898, -0.016)
  const parts = [
    strap(line([[0.02, 1.424, 0.043], [0.058, 1.432, 0.043], [0.098, 1.442, 0.022], [0.132, 1.442, 0.0], [0.165, 1.43, -0.008]]), () => [0.0062, 0.0062], 30),
    ball(shoulder.clone().add(v(-0.008, 0, 0)), 0.022),
    shaft(shoulder, elbow, 0.0105, 0.019, 0.017),
    shaft(elbow.clone().add(v(0.007, -0.012, 0.006)), wrist.clone().add(v(0.004, 0.008, 0.012)), 0.0062, 0.01, 0.0115),
    shaft(elbow.clone().add(v(-0.008, 0.004, -0.008)), wrist.clone().add(v(-0.002, 0.008, -0.01)), 0.006, 0.0125, 0.0075),
    ball(hipJoint, 0.0235),
    shaft(hipJoint, neck, 0.0145, 0.016, 0.019),
    ball(neck.clone().add(v(0.006, 0.014, -0.006)), 0.017, [0.9, 1.25, 1]),
    shaft(neck, knee, 0.0135, 0.02, 0.03),
  ]
  for (let f = 1; f <= 5; f++) {
    const palm = f === 1 ? j('finger1-1 head') : j(`metacarpal${f - 1} head` as keyof typeof joints)
    parts.push(shaft(palm, j(`finger${f}-1 ${f === 1 ? 'tail' : 'head'}` as keyof typeof joints), 0.003, 0.0045, 0.0045))
    for (let n = f === 1 ? 2 : 1; n <= 3; n++) {
      const from = j(`finger${f}-${n} head` as keyof typeof joints)
      // The last joint lies on the fingertip, and the bone stops short of it.
      const to = from.clone().lerp(j(`finger${f}-${n} tail` as keyof typeof joints), n === 3 ? 0.7 : 1)
      parts.push(shaft(from, to, 0.0026, 0.004, 0.0034))
    }
  }
  return parts.flatMap((g) => [g, mirrored(g)])
}

/** Everything that can be seen through the opening, or once the skin is gone: no skull and no lower legs. */
export function skeleton() {
  const [back, cage] = [spine(), ribs()]
  return {
    bone: mergeGeometries([...back.bones, ...cage.bones, ...pelvis(), ...chestPlates(), ...limbs()]),
    cartilage: mergeGeometries([...back.discs, ...cage.cartilage]),
  }
}
