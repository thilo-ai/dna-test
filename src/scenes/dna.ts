import * as THREE from 'three'
import { NUCLEOSOME as N } from '../sizes'
import { DODECAMER, STEP, WRAPPED } from '../structures'
import { matrixOf, type Pair, type Rung } from '../structures/pdb'

/** Everything here is in nanometres. */

/** A measured base pair and the move that brings it from its file to its place in the string. */
export type Placed = { rung: Rung; move: THREE.Matrix4; pair: Pair }
export type Bead = { centre: THREE.Vector3; axis: THREE.Vector3; move: THREE.Matrix4; wrapped: Placed[]; linker: Placed[] }

const movePair = (p: Pair, m: THREE.Matrix4): Pair => ({
  origin: p.origin.clone().applyMatrix4(m),
  x: p.x.clone().transformDirection(m),
  y: p.y.clone().transformDirection(m),
  z: p.z.clone().transformDirection(m),
})
const place = (rung: Rung, move: THREE.Matrix4): Placed => ({ rung, move, pair: movePair(rung.pair, move) })

const FIRST_INVERSE = matrixOf(WRAPPED[0].pair).invert()
const LAST = matrixOf(WRAPPED[WRAPPED.length - 1].pair)
const LOCAL_CENTRE = WRAPPED.reduce((sum, r) => sum.add(r.pair.origin), new THREE.Vector3()).divideScalar(WRAPPED.length)
/** The axis the DNA winds around: across it, neighbouring points of the path sweep the largest area. */
const LOCAL_AXIS = WRAPPED.slice(1)
  .reduce((sum, r, i) => {
    const before = WRAPPED[i].pair.origin.clone().sub(LOCAL_CENTRE)
    return sum.add(before.cross(r.pair.origin.clone().sub(LOCAL_CENTRE)))
  }, new THREE.Vector3())
  .normalize()

/**
 * A linker, starting at its first base pair; `end` is where the next nucleosome starts. The measured helix has
 * only twelve base pairs, so copies of it follow each other, each one step after the last. At four of the seams
 * the linker bends a little: twice one way, then twice back, like a flat S.
 */
function linkerOf(towards: number) {
  const axis = new THREE.Vector3(Math.cos(towards), Math.sin(towards), 0)
  const bent = (m: THREE.Matrix4, angle: number) => {
    const at = new THREE.Vector3().setFromMatrixPosition(m)
    return m.setPosition(0, 0, 0).premultiply(new THREE.Matrix4().makeRotationAxis(axis, angle)).setPosition(at)
  }
  const bends = [N.linkerBend, N.linkerBend, -N.linkerBend, 0]
  const firstInverse = matrixOf(DODECAMER[0].pair).invert()
  const pairs: Placed[] = []
  let start = new THREE.Matrix4()
  for (const bend of bends) {
    const move = bent(start, bend).multiply(firstInverse)
    pairs.push(...DODECAMER.slice(0, N.linkerBasePairs - pairs.length).map((r) => place(r, move)))
    start = matrixOf(pairs[pairs.length - 1].pair).multiply(STEP)
  }
  return { pairs, end: bent(start, -N.linkerBend) }
}
/**
 * In 1AOI the DNA leaves almost the way it came, so straight linkers would fold the string into a tight coil.
 * Of all ways to bend two linkers in turn, these open it widest: a zigzag in which no two nucleosomes touch.
 */
const LINKERS = [300, 270].map((degrees) => linkerOf(THREE.MathUtils.degToRad(degrees)))

/** A string of nucleosomes joined by linkers. The twist of the helix fixes how each one is turned against the last. */
function stringOfBeads(count: number): Bead[] {
  let entry = new THREE.Matrix4()
  return Array.from({ length: count }, (_, i) => {
    const move = entry.clone().multiply(FIRST_INVERSE)
    const start = move.clone().multiply(LAST).multiply(STEP)
    const { pairs, end } = LINKERS[i % LINKERS.length]
    entry = start.clone().multiply(end)
    return {
      centre: LOCAL_CENTRE.clone().applyMatrix4(move),
      axis: LOCAL_AXIS.clone().transformDirection(move),
      move,
      wrapped: WRAPPED.map((r) => place(r, move)),
      linker: pairs.map((p) => place(p.rung, start.clone().multiply(p.move))),
    }
  })
}

export const BEADS = stringOfBeads(181)
export const MIDDLE = 90
/** The base pair we end at: adenine 6 and thymine 19 in the middle copy of 1BNA. */
export const TARGET_INDEX = DODECAMER.length + 5

/** Turn the string so that it runs across the screen and centre it on the middle nucleosome. */
const run = BEADS[BEADS.length - 1].centre.clone().sub(BEADS[0].centre).normalize()
/** Square to both the string and the target helix: from here nothing stands in the way; from the opposite side, a nucleosome does. */
const camFromHelix = BEADS[MIDDLE].linker[TARGET_INDEX].pair.z.clone().cross(run).normalize()
{
  const from = new THREE.Matrix4().makeBasis(run, camFromHelix.clone().cross(run), camFromHelix)
  const turn = new THREE.Matrix4().makeRotationZ(0.3).multiply(from.transpose())
  const all = turn.clone().multiply(new THREE.Matrix4().makeTranslation(BEADS[MIDDLE].centre.clone().negate()))
  const put = (p: Placed) => {
    p.move.premultiply(all)
    p.pair = movePair(p.rung.pair, p.move)
  }
  for (const b of BEADS) {
    b.centre.applyMatrix4(all)
    b.axis.transformDirection(turn)
    b.move.premultiply(all)
    // The wrapped pairs share the move of their nucleosome.
    b.wrapped = b.wrapped.map((p) => place(p.rung, b.move))
    b.linker.forEach(put)
  }
  camFromHelix.transformDirection(turn)
}

export const TARGET = BEADS[MIDDLE].linker[TARGET_INDEX]
/** Direction from the target base pair to a camera that sees the helix with nothing in front. */
export const HELIX_SIDE = camFromHelix
