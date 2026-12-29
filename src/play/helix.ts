import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { PHONE } from '../device'
import { DNA_LOOK, plate, STRANDS } from '../scenes/chromatin'
import { Builder } from '../scenes/kit'
import { DODECAMER } from '../structures'
import { atomAt, isPurine, matrixOf } from '../structures/pdb'
import { RISE, TWIST, UPRIGHT } from './thread'
import { Tube } from './tube'

/** Base pairs in the piece the visitor can pull apart: two copies of 1BNA. */
export const PAIRS = 24
const HALF = PAIRS / 2
/** A little more than all pairs, so that even the last ones let go. */
export const OPEN_MAX = PAIRS + 4
/** Pairs drawn above and below the middle once the thread runs on. */
const REACH = 100

const smooth = THREE.MathUtils.smoothstep

/** The path of a freed strand, from the fork outwards: how far aside, how far up, and how much it leans. */
const ARM = (() => {
  const list = [{ x: 0, y: 0, lean: 0 }]
  const step = 0.25
  for (let d = step; d <= OPEN_MAX + 2; d += step) {
    const last = list[list.length - 1]
    const lean = 0.58 * smooth(d, 0, 6)
    // Without the twist the backbone would be squeezed, so a freed strand gets longer.
    const rise = THREE.MathUtils.lerp(RISE, 0.5, smooth(d, 0, 5)) * step
    list.push({ x: last.x + Math.sin(lean) * rise, y: last.y + Math.cos(lean) * rise, lean })
  }
  return (d: number) => {
    const at = Math.min(list.length - 1.001, Math.max(0, d / step))
    const [a, b, t] = [list[Math.floor(at)], list[Math.floor(at) + 1], at % 1]
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, lean: a.lean + (b.lean - a.lean) * t }
  }
})()

/** The top end of a strand when so many pairs are open. */
export function tip(open: number) {
  const fork = HALF - open
  const d = HALF - 1 - fork
  const arm = ARM(d)
  return { x: arm.x, y: (d > 0 ? fork : HALF - 1) * RISE + arm.y }
}
export const BOTTOM = -HALF * RISE

/** Each nucleotide of the measured helix, seen from the foot of the upright helix. */
const NUCLEOTIDES = DODECAMER.map(({ strands, pair }) => {
  const local = UPRIGHT.clone().multiply(matrixOf(pair).invert())
  return strands.map((r, strand) => {
    const [p, c4, c1, n] = ['P', "C4'", "C1'", isPurine(r) ? 'N9' : 'N1'].map((name) => atomAt(r, name).clone().applyMatrix4(local))
    const { r: red, g, b } = new THREE.Color(STRANDS[strand])
    const sticks = [[c4, c1], [c1, n]].map(([from, to]) => {
      const stick = new THREE.TubeGeometry(new THREE.LineCurve3(from, to), 1, 0.05, PHONE ? 5 : 8).toNonIndexed()
      stick.deleteAttribute('uv')
      return stick.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: stick.attributes.position.count }, () => [red, g, b]).flat(), 3))
    })
    return { base: mergeGeometries([plate(r, local), ...sticks]), line: strand === 0 ? [p, c4] : [c4, p] }
  })
})
/** Turn that brings the first strand to the right-hand side at the fork. */
const FACING = Math.atan2(NUCLEOTIDES[0][0].line[1].z, NUCLEOTIDES[0][0].line[1].x)

/** A smooth line through points, with one more between every two. */
function between(points: THREE.Vector3[]) {
  const out: THREE.Vector3[] = []
  points.forEach((p, i) => {
    out.push(p)
    const next = points[i + 1]
    if (!next) return
    const [before, after] = [points[i - 1] ?? p, points[i + 2] ?? next]
    out.push(p.clone().add(next).multiplyScalar(0.5625).addScaledVector(before, -0.0625).addScaledVector(after, -0.0625))
  })
  return out
}

/** The double helix, made of loose nucleotides so that its strands can part from the top. */
export function pullableHelix() {
  const builder = new Builder(DNA_LOOK)
  const copies = Math.ceil((2 * REACH) / DODECAMER.length) + 1
  const spots = Array.from({ length: copies }, () => new THREE.Matrix4())
  for (const pair of NUCLEOTIDES) for (const { base } of pair) builder.repeat(base, '#ffffff', spots)
  const tubes = STRANDS.map((color) => {
    const tube = new Tube(8 * REACH, PHONE ? 7 : 12)
    builder.mesh(tube.geometry, color)
    return tube
  })
  const layer = builder.layer()
  const bases = layer.object.children.filter((o): o is THREE.InstancedMesh => o instanceof THREE.InstancedMesh)

  const [move, turn] = [new THREE.Matrix4(), new THREE.Matrix4()]
  /** `more` goes from 0, the short piece, to 1, a thread that runs on past the edges of the view. */
  const set = (open: number, more: number) => {
    const half = Math.round(HALF + (REACH - HALF) * more)
    const fork = HALF - open
    const lines: THREE.Vector3[][] = [[], []]
    const counts = bases.map(() => 0)
    for (let i = -half; i < half; i++) {
      const d = i - fork
      const kind = ((i % DODECAMER.length) + DODECAMER.length) % DODECAMER.length
      // Parting the strands takes out their twist, so the closed part below has to spin.
      const angle = FACING + TWIST * (d < 0 ? d : 1.6 * (1 - Math.exp(-d / 1.6)))
      const arm = ARM(d)
      for (const strand of [0, 1]) {
        const side = strand === 0 ? 1 : -1
        move.makeRotationZ(-side * arm.lean).multiply(turn.makeRotationY(angle)).setPosition(side * arm.x, (d > 0 ? fork : i) * RISE + arm.y, 0)
        const mesh = kind * 2 + strand
        bases[mesh].setMatrixAt(counts[mesh]++, move)
        for (const p of NUCLEOTIDES[kind][strand].line) lines[strand].push(p.clone().applyMatrix4(move))
      }
    }
    bases.forEach((mesh, i) => {
      mesh.count = counts[i]
      mesh.instanceMatrix.needsUpdate = true
    })
    tubes.forEach((tube, i) => tube.set(between(lines[i]), 0.1))
  }
  return { layer, set }
}
