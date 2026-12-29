import * as THREE from 'three'
import { random } from './kit'
import { blend, skinOf, type Solid } from './soft'

/**
 * Spongy bone, in millimetres: what is left between round holes that run into each other. One tile
 * repeats sideways. The spacing and size of the holes were tuned until the struts were 0.162 mm thick
 * and bone filled 23% of the space, as in `MARROW`; `strutThickness` and `boneFraction` there say why.
 */
export const TILE = 5
export const TOP = 0.15
export const BOTTOM = -0.65
const SPACING = 0.5
const HOLE = 0.345
const SEAM = 0.1

/** Holes no closer together than the spacing, the first one around the cell we are heading for. */
function findHoles(low: number, high: number) {
  const rand = random(41)
  const found = [new THREE.Vector4(0, 0, 0, HOLE * 1.12)]
  const wrap = (d: number) => d - TILE * Math.round(d / TILE)
  for (let tries = 0; tries < 30000; tries++) {
    const [x, y, z] = [(rand() - 0.5) * TILE, (rand() - 0.5) * TILE, low + rand() * (high - low)]
    if (found.some((o) => Math.hypot(wrap(o.x - x), wrap(o.y - y), o.z - z) < SPACING * (o.w / HOLE))) continue
    found.push(new THREE.Vector4(x, y, z, HOLE * (0.9 + 0.2 * rand())))
  }
  return found
}

const LOW = BOTTOM - 0.4
const HIGH = TOP + 0.4
const HOLES = findHoles(LOW, HIGH)

const ball = (x0: number, y0: number, z0: number, r: number): Solid => (x, y, z) => Math.hypot(x - x0, y - y0, z - z0) - r

/** The holes of one tile and those of its neighbours that reach into it. */
function holeSolids(reach = TILE / 2 + 0.6) {
  const solids: Solid[] = []
  for (const h of HOLES)
    for (const dx of [-TILE, 0, TILE])
      for (const dy of [-TILE, 0, TILE])
        if (Math.max(Math.abs(h.x + dx), Math.abs(h.y + dy)) < reach) solids.push(ball(h.x + dx, h.y + dy, h.z, h.w))
  return solids
}

/** One tile, cut off flat at the top with rounded edges. */
export function spongeTile(steps: number) {
  const step = TILE / steps
  const half = TILE / 2
  const above: Solid = (_x, _y, z) => TOP - z
  return skinOf([...holeSolids(), above], SEAM, [-half - step, -half - step, BOTTOM], [half - 1e-6, half - 1e-6, TOP + 2 * step], step, true)
}

/** How far a point near the middle is inside a hole: negative in the marrow, positive in bone. */
export const inHole = blend(SEAM, holeSolids(1.6))
