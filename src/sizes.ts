/** Every measured size used in the scenes, in metres. The scenes import from here and nowhere else. */
const mm = 1e-3
const um = 1e-6
const nm = 1e-9
const pm = 1e-12

/** ANSUR II, mean of 4,082 men. The figure is scaled to it; its proportions are those of the MakeHuman model. */
export const BODY = { stature: 1756 * mm }

export const MARROW = {
  /** The thickest and densest hip bone in a study of 100 people. The sponge is built to match both. */
  strutThickness: 162 * um,
  boneFraction: 0.23,
  fatCell: 57 * um,
  sinus: 40 * um,
  redCell: 7.5 * um,
  youngCells: [17.5 * um, 13.5 * um, 11 * um, 9 * um],
}

const cell = 13.5 * um
export const CELL = {
  diameter: cell,
  /** Nucleus : cytoplasm = 2 : 1 by area: it falls from 4 : 1 at this stage to 1 : 1 at the next. */
  nucleus: cell * Math.sqrt(2 / 3),
  pore: 105 * nm,
  mitochondrionWidth: 500 * nm,
  mitochondrionLength: [1000 * nm, 2000 * nm],
  /** In one slice through the whole cell. */
  mitochondriaPerSlice: 13,
}

export const DNA = {
  diameter: 2 * nm,
  rise: 0.34 * nm,
  basePairsPerTurn: 10.5,
  fibre: 24 * nm,
}

export const NUCLEOSOME = {
  basePairs: 147,
  linkerBasePairs: 183 - 147,
  /** Fitted to the DNA axis of crystal structure 1KX5. */
  superhelixRadius: 4.2 * nm,
  superhelixPitch: 2.58 * nm,
  turns: 1.82,
}

/** Covalent radii. */
export const ATOM_RADIUS = { C: 73 * pm, N: 71 * pm, O: 66 * pm, H: 31 * pm }
