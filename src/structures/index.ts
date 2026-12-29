import * as THREE from 'three'
import nucleosomeFile from './1AOI.pdb?raw'
import helixFile from './1BNA.pdb?raw'
import { atomAt, averageStep, readPdb, rungs, type Residue } from './pdb'

/** Axes that move with the end of a sugar, where the phosphate hangs. */
function sugarEnd(r: Residue) {
  const [o, c, d] = ["O5'", "C5'", "C4'"].map((name) => atomAt(r, name))
  const x = c.clone().sub(o).normalize()
  const z = x.clone().cross(d.clone().sub(c)).normalize()
  return new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z).setPosition(o)
}

/**
 * One strand of DNA. The first nucleotide of a crystallised strand has no phosphate. In a longer helix it
 * has one, so it gets a copy of its neighbour's, hung on its own sugar in the same way.
 */
function strand(chains: Map<string, Residue[]>, name: string) {
  const residues = chains.get(name) ?? []
  const [first, second] = residues
  const move = sugarEnd(first).multiply(sugarEnd(second).invert())
  for (const atom of ['P', 'OP1', 'OP2'].map((n) => second.atoms.get(n)))
    if (atom && !first.atoms.has(atom.name)) first.atoms.set(atom.name, { ...atom, at: atom.at.clone().applyMatrix4(move) })
  return residues
}

const nucleosome = readPdb(nucleosomeFile)
/** 1AOI: the 146 base pairs around one nucleosome. */
export const WRAPPED = rungs(strand(nucleosome, 'I'), strand(nucleosome, 'J'))
/** 1AOI: the atoms of its eight histone proteins, two each of H3, H4, H2A and H2B. */
export const HISTONES = ['AE', 'BF', 'CG', 'DH'].map((pair) =>
  [...pair].map((chain) => (nucleosome.get(chain) ?? []).flatMap((r) => [...r.atoms.values()].map((a) => a.at))),
)

const helix = readPdb(helixFile)
/** 1BNA: twelve base pairs of plain double helix. */
export const DODECAMER = rungs(strand(helix, 'A'), strand(helix, 'B'))
/** From one base pair to the next: used wherever one measured piece is joined to another. */
export const STEP = averageStep(DODECAMER.map((r) => r.pair))
