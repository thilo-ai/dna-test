import * as THREE from 'three'
import { ATOM_RADIUS } from '../sizes'
import { atomAt, facing, letterOf, type Residue } from '../structures/pdb'
import { TARGET } from './dna'
import { Builder, type Scene } from './kit'
import { CHROMATIN_POSITION } from './nucleus'

const NM = 1e-9
const ELEMENT_COLOR = { C: '#98a0a8', N: '#4a79e8', O: '#e5553f', P: '#f0a030', H: '#f2f2ee' }
type Element = keyof typeof ELEMENT_COLOR

/** How many hydrogens each atom carries. */
const SUGAR = { "C1'": 1, "C2'": 2, "C3'": 1, "C4'": 1, "C5'": 2 }
const HYDROGENS: Record<string, Record<string, number>> = {
  A: { ...SUGAR, C2: 1, C8: 1, N6: 2 },
  T: { ...SUGAR, N3: 1, C6: 1, C7: 3 },
}

/** X-rays hardly see hydrogen, so 1BNA lists none. They are added along the free bonds, two covalent radii away. */
function hydrogens(r: Residue) {
  const flat = facing(r)
  return Object.entries(HYDROGENS[letterOf(r)]).flatMap(([name, count]) => {
    const at = atomAt(r, name)
    const bonds = [...r.atoms.values()]
      .filter((a) => a.name !== name && a.at.distanceTo(at) < 0.18)
      .map((a) => a.at.clone().sub(at).normalize())
    const away = bonds.reduce((sum, b) => sum.sub(b), new THREE.Vector3()).normalize()
    const ways: THREE.Vector3[] = []
    if (count === 1) ways.push(away)
    else if (bonds.length === 2) {
      // Two hydrogens above and below the plane of the two other bonds.
      const across = bonds[0].clone().cross(bonds[1]).normalize()
      for (const s of [1, -1]) ways.push(away.clone().multiplyScalar(Math.sqrt(1 / 3)).addScaledVector(across, s * Math.sqrt(2 / 3)))
    } else if (count === 2) {
      // NH₂ lies flat, 120° either side of the bond that holds it.
      for (const s of [1, -1]) ways.push(bonds[0].clone().applyAxisAngle(flat, (s * 2 * Math.PI) / 3))
    } else {
      const first = away.clone().cross(flat).normalize().multiplyScalar(Math.sqrt(8 / 9)).addScaledVector(away, 1 / 3)
      for (const n of [0, 1, 2]) ways.push(first.clone().applyAxisAngle(away, (n * 2 * Math.PI) / 3))
    }
    const length = (ATOM_RADIUS[name[0] as Element] + ATOM_RADIUS.H) / NM
    return ways.map((way) => at.clone().addScaledVector(way, length))
  })
}

/** Adenine 6 and thymine 19 of 1BNA, each with its sugar and phosphate, atom by atom. */
export function basePair(): Scene {
  const builder = new Builder({ rim: 0.55, glow: 0.05 })
  const bonds = new Builder({ rim: 0.6, glow: 1.1 })
  const { rung, move } = TARGET
  const put = (element: Element, at: THREE.Vector3) =>
    builder.ball(at.clone().applyMatrix4(move), ATOM_RADIUS[element] / NM, ELEMENT_COLOR[element], 'fineBall')
  for (const r of rung.strands) {
    for (const { element, at } of r.atoms.values()) put(element as Element, at)
    for (const at of hydrogens(r)) put('H', at)
  }

  // The two hydrogen bonds, as rows of dots from the atom that brings the hydrogen to the one that shares it.
  const [adenine, thymine] = rung.strands
  const bond = (from: THREE.Vector3, to: THREE.Vector3) => {
    const [p, q] = [from, to].map((v) => v.clone().applyMatrix4(move))
    for (let i = 0; i < 4; i++) bonds.ball(p.clone().lerp(q, 0.46 + i * 0.09), 0.009, '#ffd166')
  }
  bond(atomAt(adenine, 'N6'), atomAt(thymine, 'O4'))
  bond(atomAt(thymine, 'N3'), atomAt(adenine, 'N1'))

  return {
    unit: NM,
    position: CHROMATIN_POSITION,
    layers: [builder, bonds].map((part) => part.layer({ appear: [4.4e-9, 3e-9] })),
  }
}
