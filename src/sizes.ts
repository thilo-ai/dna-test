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
  /** Only for the plain thread seen from afar. Close up, the shapes come from the atoms in src/structures. */
  diameter: 2 * nm,
  fibre: 24 * nm,
  /** All 46 chromosomes of one cell of a man, laid end to end: 6.27 billion base pairs. */
  perCell: 2.05,
}

export const NUCLEOSOME = {
  /** One nucleosome every 183 base pairs, 146 of them wrapped as in crystal structure 1AOI. */
  linkerBasePairs: 183 - 146,
  /** Bend at each of four seams in a linker, in radians. Chosen by eye, within what heat alone does to DNA. */
  linkerBend: (12 * Math.PI) / 180,
}

/** Covalent radii. */
export const ATOM_RADIUS = { C: 73 * pm, N: 71 * pm, O: 66 * pm, P: 107 * pm, H: 31 * pm }
