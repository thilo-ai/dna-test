import { ATOM_RADIUS } from '../sizes'
import { inPair, TARGET } from './dna'
import { Builder, type Scene } from './kit'
import { CHROMATIN_POSITION } from './nucleus'

const NM = 1e-9
export const ELEMENT_COLOR = { C: '#98a0a8', N: '#4a79e8', O: '#e5553f', H: '#f2f2ee' }
type Element = keyof typeof ELEMENT_COLOR
type Atoms = Record<string, [number, number]>

/** Flat coordinates in ångström, in the standard base-pair frame (Olson et al. 2001). */
const ADENINE: Atoms = {
  'C1′': [-2.479, 5.346], N9: [-1.291, 4.498], C8: [0.024, 4.897], N7: [0.877, 3.902], C5: [0.071, 2.771],
  C6: [0.369, 1.398], N6: [1.611, 0.909], N1: [-0.668, 0.532], C2: [-1.912, 1.023], N3: [-2.32, 2.29], C4: [-1.267, 3.124],
}
const THYMINE: Atoms = {
  'C1′': [-2.481, 5.354], N1: [-1.284, 4.5], C2: [-1.462, 3.135], O2: [-2.562, 2.608], N3: [-0.298, 2.407],
  C4: [0.994, 2.897], O4: [1.944, 2.119], C5: [1.106, 4.338], C7: [2.466, 4.961], C6: [-0.024, 5.057],
}

/** The coordinates list no hydrogens, so they are added along the free bonds, two covalent radii away. */
const CH = (ATOM_RADIUS.C + ATOM_RADIUS.H) * 1e10
const NH = (ATOM_RADIUS.N + ATOM_RADIUS.H) * 1e10
function hydrogens(atoms: Atoms, list: [atom: string, neighbours: string[], length: number][]) {
  return list.map(([atom, neighbours, length]) => {
    const [x, y] = atoms[atom]
    let [dx, dy] = [0, 0]
    for (const n of neighbours) {
      const [ex, ey] = [atoms[n][0] - x, atoms[n][1] - y]
      const l = Math.hypot(ex, ey)
      dx -= ex / l
      dy -= ey / l
    }
    const l = Math.hypot(dx, dy)
    return [x + (dx / l) * length, y + (dy / l) * length] as [number, number]
  })
}
/** The two hydrogens of an NH₂ group, 120° either side of the bond that holds it. */
function amino([x, y]: [number, number], [cx, cy]: [number, number]) {
  const back = Math.atan2(cy - y, cx - x)
  return [1, -1].map((s) => {
    const a = back + (s * 2 * Math.PI) / 3
    return [x + Math.cos(a) * NH, y + Math.sin(a) * NH] as [number, number]
  })
}

export function basePair(): Scene {
  const builder = new Builder({ rim: 0.55, glow: 0.05 })
  const bonds = new Builder({ rim: 0.6, glow: 1.1 })
  const put = (element: Element, [x, y]: [number, number], side: number, z = 0) =>
    builder.ball(inPair(TARGET, x / 10, (side * y) / 10, z / 10), ATOM_RADIUS[element] / NM, ELEMENT_COLOR[element], 'fineBall')

  for (const [atoms, side] of [[ADENINE, 1], [THYMINE, -1]] as const) {
    for (const [name, at] of Object.entries(atoms)) put(name[0] as Element, at, side)
  }
  for (const h of hydrogens(ADENINE, [['C8', ['N9', 'N7'], CH], ['C2', ['N1', 'N3'], CH]])) put('H', h, 1)
  for (const h of amino(ADENINE.N6, ADENINE.C6)) put('H', h, 1)
  for (const h of hydrogens(THYMINE, [['N3', ['C2', 'C4'], NH], ['C6', ['N1', 'C5'], CH]])) put('H', h, -1)
  // Three hydrogens on the methyl group: one in the plane, two above and below it.
  const [mx, my] = THYMINE.C7
  const out = Math.atan2(my - THYMINE.C5[1], mx - THYMINE.C5[0])
  const lean = CH / 3
  const wide = CH * Math.sqrt(8 / 9)
  for (const a of [0, 1, 2].map((n) => (n * 2 * Math.PI) / 3)) {
    const across = wide * Math.cos(a)
    const x = mx + Math.cos(out) * lean + Math.sin(out) * across
    const y = my + Math.sin(out) * lean - Math.cos(out) * across
    put('H', [x, y], -1, wide * Math.sin(a))
  }

  // The two hydrogen bonds, as rows of dots between the atoms that share a hydrogen.
  const bond = (a: [number, number], b: [number, number]) => {
    const p = inPair(TARGET, a[0] / 10, a[1] / 10)
    const q = inPair(TARGET, b[0] / 10, -b[1] / 10)
    for (let i = 0; i < 4; i++) bonds.ball(p.clone().lerp(q, 0.46 + i * 0.09), 0.009, '#ffd166')
  }
  bond(ADENINE.N6, THYMINE.O4)
  bond(THYMINE.N3.map((n, i) => (i ? -n : n)) as [number, number], ADENINE.N1.map((n, i) => (i ? -n : n)) as [number, number])

  return {
    unit: NM,
    position: CHROMATIN_POSITION,
    layers: [builder, bonds].map((part) => part.layer({ appear: [6e-9, 4.4e-9] })),
  }
}
