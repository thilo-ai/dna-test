/** Every measured size used in the scenes, in metres. The scenes import from here and nowhere else. */
const mm = 1e-3
const um = 1e-6
const nm = 1e-9
const pm = 1e-12
const round = (circumference: number) => circumference / (2 * Math.PI)

/** ANSUR II, means of 4,082 men. */
export const BODY = {
  stature: 1756 * mm,
  neckHeight: 1517 * mm,
  shoulderHeight: 1441 * mm,
  sternumHeight: 1439 * mm,
  iliacCrestHeight: 1062 * mm,
  crotchHeight: 846 * mm,
  kneeHeight: 488 * mm,
  ankleHeight: 73 * mm,
  shoulderBreadth: 416 * mm,
  hipBreadth: 346 * mm,
  chestBreadth: 289 * mm,
  chestDepth: 254 * mm,
  waistDepth: 238 * mm,
  headBreadth: 154 * mm,
  headLength: 200 * mm,
  upperArm: 335 * mm,
  forearm: 268 * mm,
  hand: 193 * mm,
  handBreadth: 88 * mm,
  footLength: 271 * mm,
  footBreadth: 102 * mm,
  neckRadius: round(398 * mm),
  thighRadius: round(625 * mm),
  calfRadius: round(392 * mm),
  ankleRadius: round(229 * mm),
  upperArmRadius: round(358 * mm),
  forearmRadius: round(310 * mm),
  wristRadius: round(176 * mm),
}

const strutThickness = 131.3 * um
const boneFraction = 0.11
export const MARROW = {
  strutThickness,
  /** Parfitt's plate model: thickness × (1 / bone fraction − 1). */
  strutGap: strutThickness * (1 / boneFraction - 1),
  fatCell: 57 * um,
  sinus: 40 * um,
  redCell: 7.5 * um,
  youngCells: [17.5 * um, 13.5 * um, 11 * um, 9 * um],
}

const cell = 13.5 * um
export const CELL = {
  diameter: cell,
  /** Nucleus : cytoplasm = 4 : 1 by area in a flat smear. */
  nucleus: cell * Math.sqrt(4 / 5),
  pore: 105 * nm,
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
