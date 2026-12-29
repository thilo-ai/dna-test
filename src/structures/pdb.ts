import * as THREE from 'three'

/** One measured atom, in nanometres. */
export type Atom = { name: string; element: string; at: THREE.Vector3 }
/** One link of a chain: a nucleotide or an amino acid. */
export type Residue = { name: string; number: number; atoms: Map<string, Atom> }
export type Structure = Map<string, Residue[]>

/** Place of one base pair: z runs along the helix, y towards the first strand, x to the major groove. */
export type Pair = { origin: THREE.Vector3; x: THREE.Vector3; y: THREE.Vector3; z: THREE.Vector3 }
/** Two nucleotides that face each other, and their place. */
export type Rung = { strands: [Residue, Residue]; pair: Pair }

/** Reads the atoms of every chain from a file of the Protein Data Bank. Water and metal ions are left out. */
export function readPdb(text: string): Structure {
  const chains: Structure = new Map()
  for (const line of text.split('\n')) {
    if (!line.startsWith('ATOM')) continue
    const chain = line[21]
    const number = Number(line.slice(22, 26))
    const residues = chains.get(chain) ?? []
    chains.set(chain, residues)
    let residue = residues[residues.length - 1]
    if (residue?.number !== number) residues.push((residue = { name: line.slice(17, 20).trim(), number, atoms: new Map() }))
    const name = line.slice(12, 16).trim()
    // The file counts in ångström.
    const [x, y, z] = [30, 38, 46].map((from) => Number(line.slice(from, from + 8)) / 10)
    residue.atoms.set(name, { name, element: line.slice(76, 78).trim(), at: new THREE.Vector3(x, y, z) })
  }
  return chains
}

/** The letter of a nucleotide: DA → A. */
export const letterOf = (r: Residue) => r.name[r.name.length - 1]
export const isPurine = (r: Residue) => 'AG'.includes(letterOf(r))
export const atomAt = (r: Residue, name: string) => {
  const atom = r.atoms.get(name)
  if (!atom) throw new Error(`${r.name} ${r.number} has no atom ${name}`)
  return atom.at
}

const HEXAGON = ['N1', 'C2', 'N3', 'C4', 'C5', 'C6']
/** The direction a base faces, from the six-ring that every base has. */
export function facing(r: Residue) {
  const ring = HEXAGON.map((name) => atomAt(r, name))
  const normal = new THREE.Vector3()
  ring.forEach((p, i) => normal.add(p.clone().cross(ring[(i + 1) % 6])))
  return normal.normalize()
}

/** Finds the place of every base pair of two strands that run in opposite directions. */
export function rungs(first: Residue[], second: Residue[]): Rung[] {
  const list = first.map((a, i): Rung => {
    const b = second[second.length - 1 - i]
    // The line between these two atoms crosses the axis of an ideal helix.
    const [p, q] = [a, b].map((r) => atomAt(r, isPurine(r) ? 'C8' : 'C6'))
    const y = p.clone().sub(q).normalize()
    const z = facing(a)
    const other = facing(b)
    z.addScaledVector(other, Math.sign(other.dot(z)))
    z.addScaledVector(y, -z.dot(y)).normalize()
    return { strands: [a, b], pair: { origin: p.clone().add(q).multiplyScalar(0.5), x: y.clone().cross(z), y, z } }
  })
  // The face of a ring has no sense of direction, so each pair takes it from its neighbours.
  list.forEach(({ pair }, i) => {
    const [before, after] = [list[Math.max(0, i - 1)], list[Math.min(list.length - 1, i + 1)]]
    if (after.pair.origin.clone().sub(before.pair.origin).dot(pair.z) > 0) return
    pair.z.negate()
    pair.x.negate()
  })
  return list
}

export const matrixOf = (p: Pair) => new THREE.Matrix4().makeBasis(p.x, p.y, p.z).setPosition(p.origin)

/** The average step from one base pair to the next, as seen from the first. */
export function averageStep(pairs: Pair[]) {
  const move = new THREE.Vector3()
  const turn = new THREE.Vector4(0, 0, 0, 0)
  for (let i = 1; i < pairs.length; i++) {
    const step = matrixOf(pairs[i - 1]).invert().multiply(matrixOf(pairs[i]))
    move.add(new THREE.Vector3().setFromMatrixPosition(step))
    const q = new THREE.Quaternion().setFromRotationMatrix(step)
    turn.add(new THREE.Vector4(q.x, q.y, q.z, q.w).multiplyScalar(Math.sign(q.w)))
  }
  turn.normalize()
  move.divideScalar(pairs.length - 1)
  return new THREE.Matrix4().compose(move, new THREE.Quaternion(turn.x, turn.y, turn.z, turn.w), new THREE.Vector3(1, 1, 1))
}
