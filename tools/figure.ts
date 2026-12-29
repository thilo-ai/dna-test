/**
 * Makes src/scenes/figure.bin (the skin) and src/scenes/figure.json (its joints) from MakeHuman's base
 * model, which its authors released as CC0. It is not part of the build; run it only to change the figure:
 *
 *   npx vite build --ssr tools/figure.ts --outDir /tmp/figure
 *   node /tmp/figure/figure.js <folder with the MakeHuman files> src/scenes
 *
 * Files needed, from github.com/makehumancommunity/makehuman, folder makehuman/data: 3dobjs/base.obj,
 * rigs/default.mhskel, rigs/default_weights.mhw, targets/macrodetails/{african,asian,caucasian}-male-young.target
 * and targets/expression/units/caucasian/eye-{left,right}-closure.target
 */
import { readFileSync, writeFileSync } from 'node:fs'
import * as THREE from 'three'
import { BODY } from '../src/sizes'

const [, , from, to] = process.argv
const read = (name: string) => readFileSync(`${from}/${name}`, 'utf8')
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)

// The mesh, and the average of the three groups MakeHuman offers for a grown man, with closed eyes.
const points: THREE.Vector3[] = []
const faces: number[][] = []
let group = ''
for (const line of read('base.obj').split('\n')) {
  const [kind, ...rest] = line.trim().split(/\s+/)
  if (kind === 'v') points.push(V(...(rest.map(Number) as [number, number, number])))
  if (kind === 'g') group = rest[0]
  if (kind === 'f' && ['body', 'helper-l-eye', 'helper-r-eye'].includes(group)) faces.push(rest.map((r) => parseInt(r) - 1))
}
const change = (name: string, share: number) => {
  for (const line of read(`${name}.target`).split('\n')) {
    if (!/^\d/.test(line)) continue
    const [i, x, y, z] = line.trim().split(/\s+/).map(Number)
    points[i].addScaledVector(V(x, y, z), share)
  }
}
for (const group of ['african', 'asian', 'caucasian']) change(`${group}-male-young`, 1 / 3)
for (const side of ['left', 'right']) change(`eye-${side}-closure`, 1)

// The rig: joints are the middles of groups of vertices.
type Bone = { head: string; tail: string; parent: string | null }
const rig = JSON.parse(read('default.mhskel')) as { bones: Record<string, Bone>; joints: Record<string, number[]> }
const weights = (JSON.parse(read('default_weights.mhw')) as { weights: Record<string, [number, number][]> }).weights
const joint = (name: string) => rig.joints[name].reduce((sum, i) => sum.add(points[i]), V()).divideScalar(rig.joints[name].length)
const rest = Object.fromEntries(Object.entries(rig.bones).map(([n, b]) => [n, { head: joint(b.head), tail: joint(b.tail) }]))

// Pose: arms let down, elbows and fingers a little bent.
const turns: Record<string, THREE.Quaternion> = {}
const order: string[] = []
const visit = (name: string) => {
  if (order.includes(name)) return
  const parent = rig.bones[name].parent
  if (parent) visit(parent)
  order.push(name)
}
Object.keys(rig.bones).forEach(visit)
const pose = () => {
  const moves: Record<string, THREE.Matrix4> = {}
  for (const name of order) {
    const parent = rig.bones[name].parent
    const { head } = rest[name]
    const own = new THREE.Matrix4()
      .makeTranslation(head)
      .multiply(new THREE.Matrix4().makeRotationFromQuaternion(turns[name] ?? new THREE.Quaternion()))
      .multiply(new THREE.Matrix4().makeTranslation(head.clone().negate()))
    moves[name] = parent ? moves[parent].clone().multiply(own) : own
  }
  return moves
}
const place = (moves: Record<string, THREE.Matrix4>, bone: string, end: 'head' | 'tail') => rest[bone][end].clone().applyMatrix4(moves[bone])
/** Turns a bone, whatever its parents do, so that the line from its head to a point points in a direction. */
const aim = (bone: string, target: [string, 'head' | 'tail'], direction: THREE.Vector3, share = 1) => {
  const moves = pose()
  const now = place(moves, target[0], target[1]).sub(place(moves, bone, 'head')).normalize()
  const turn = new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(now, direction.normalize()), share)
  rotate(bone, turn, moves)
}
/** Adds a rotation given in world directions. */
const rotate = (bone: string, turn: THREE.Quaternion, moves = pose()) => {
  const parent = rig.bones[bone].parent
  const around = new THREE.Quaternion().setFromRotationMatrix(parent ? moves[parent] : new THREE.Matrix4())
  const local = around.clone().invert().multiply(turn).multiply(around)
  turns[bone] = local.multiply(turns[bone] ?? new THREE.Quaternion())
}
for (const [side, s] of [['L', 1], ['R', -1]] as const) {
  aim(`shoulder01.${side}`, [`lowerarm01.${side}`, 'head'], V(s * 0.17, -1, 0), 0.2)
  aim(`upperarm01.${side}`, [`lowerarm01.${side}`, 'head'], V(s * 0.17, -1, -0.03))
  aim(`lowerarm01.${side}`, [`wrist.${side}`, 'head'], V(s * 0.09, -1, 0.2))
  // Turn the forearm until the palm faces the thigh.
  const hand = () => {
    const moves = pose()
    const at = (f: number, n: number, end: 'head' | 'tail' = 'head') => place(moves, `finger${f}-${n}.${side}`, end)
    const along = at(3, 1).sub(place(moves, `wrist.${side}`, 'head')).normalize()
    const palm = at(2, 1).sub(at(5, 1)).cross(along).normalize()
    // The thumb lies on the palm's side of the hand.
    if (at(1, 3, 'tail').sub(at(2, 1)).dot(palm) < 0) palm.negate()
    return { along, palm }
  }
  const { along, palm } = hand()
  const wanted = V(-s, 0, -0.35).projectOnPlane(along).normalize()
  const angle = Math.atan2(palm.clone().cross(wanted).dot(along), palm.dot(wanted))
  for (const bone of ['lowerarm01', 'lowerarm02', 'wrist']) rotate(`${bone}.${side}`, new THREE.Quaternion().setFromAxisAngle(along, angle / 3))
  const curled = hand()
  const axis = curled.along.clone().cross(curled.palm).normalize()
  for (let f = 2; f <= 5; f++)
    for (let n = 1; n <= 3; n++) rotate(`finger${f}-${n}.${side}`, new THREE.Quaternion().setFromAxisAngle(axis, 0.04 + 0.015 * f))
  // Bring the legs under the hips, and set the feet flat again.
  aim(`upperleg01.${side}`, [`lowerleg01.${side}`, 'head'], V(s * 0.02, -1, 0.02))
  aim(`lowerleg01.${side}`, [`foot.${side}`, 'head'], V(s * 0.03, -1, -0.05))
  const leg = new THREE.Quaternion().setFromRotationMatrix(pose()[`foot.${side}`])
  rotate(`foot.${side}`, leg.invert())
}

const moves = pose()
const total = new Float32Array(points.length)
const posed = points.map(() => V())
for (const [bone, list] of Object.entries(weights))
  for (const [i, w] of list) {
    posed[i].addScaledVector(points[i].clone().applyMatrix4(moves[bone]), w)
    total[i] += w
  }
posed.forEach((p, i) => (total[i] > 0 ? p.divideScalar(total[i]) : p.copy(points[i])))

// Scale to the measured height, feet on the floor, hips in the middle.
const used = [...new Set(faces.flat())]
const low = Math.min(...used.map((i) => posed[i].y))
const high = Math.max(...used.map((i) => posed[i].y))
const scale = BODY.stature / (high - low)
const fit = (p: THREE.Vector3) => p.set(p.x * scale, (p.y - low) * scale, p.z * scale)
used.forEach((i) => fit(posed[i]))
const band = (y: number, half: number, wide = 1) => used.map((i) => posed[i]).filter((p) => Math.abs(p.y - y) < half && Math.abs(p.x) < wide)
const range = (list: THREE.Vector3[], axis: 'x' | 'z') => [Math.min(...list.map((p) => p[axis])), Math.max(...list.map((p) => p[axis]))]
const [back, front] = range(band(1, 0.02, 0.15), 'z')
const middle = (back + front) / 2
used.forEach((i) => (posed[i].z -= middle))
const joints: Record<string, number[]> = {}
for (const name of order) {
  if (/oculi|levator|oris|risorius|temporal|orbic|tongue|jaw|special|breast|\.R$/.test(name)) continue
  for (const end of ['head', 'tail'] as const) {
    const p = fit(place(moves, name, end))
    joints[`${name.replace('.L', '')} ${end}`] = [p.x, p.y, p.z - middle].map((n) => Math.round(n * 1e4) / 1e4)
  }
}

console.log('vertices', used.length, 'faces', faces.length)
if (to) {
  // Positions as 16-bit steps over a 2 m cube, then triangles.
  const seat = new Map(used.map((i, n) => [i, n]))
  const triangles = faces.flatMap((f) => (f.length === 4 ? [f[0], f[1], f[2], f[0], f[2], f[3]] : f)).map((i) => seat.get(i)!)
  const data = new Uint16Array(2 + used.length * 3 + triangles.length)
  data[0] = used.length
  data[1] = triangles.length / 3
  used.forEach((i, n) => posed[i].toArray().forEach((c, a) => (data[2 + n * 3 + a] = Math.round(((c + (a === 1 ? 0 : 1)) / 2) * 65535))))
  data.set(triangles, 2 + used.length * 3)
  writeFileSync(`${to}/figure.bin`, data)
  writeFileSync(`${to}/figure.json`, JSON.stringify(joints, null, 1) + '\n')
}
