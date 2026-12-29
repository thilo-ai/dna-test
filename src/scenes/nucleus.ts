import * as THREE from 'three'
import { CELL, DNA } from '../sizes'
import { MARROW_SITE } from './body'
import { CUT_DIRECTION, NUCLEUS_CENTRE, openBall } from './cell'
import { BEADS } from './dna'
import { Builder, random, type Scene } from './kit'

const UM = 1e-6
const RADIUS = CELL.nucleus / UM / 2
const CUT = 1.15
const THREADS = 46

/** The place on the chromatin where we go in, in micrometres from the middle of the nucleus. */
const SITE = new THREE.Vector3(0.6, 0.4, 1.1)
export const CHROMATIN_POSITION = MARROW_SITE.clone().add(NUCLEUS_CENTRE.clone().add(SITE).multiplyScalar(UM))

export function nucleus(): Scene {
  const pores = (builder: Builder, onlyBehindCut: boolean) => {
    const r = CELL.pore / UM / 2
    const count = 900
    for (let i = 0; i < count; i++) {
      const y = 1 - (2 * (i + 0.5)) / count
      const a = i * 2.399963
      const s = Math.sqrt(1 - y * y)
      const out = new THREE.Vector3(Math.cos(a) * s, y, Math.sin(a) * s)
      if (onlyBehindCut && out.angleTo(CUT_DIRECTION) < CUT + 0.02) continue
      builder.tube(out.clone().multiplyScalar(RADIUS - 0.03), out.clone().multiplyScalar(RADIUS + 0.03), r, '#d9d2ff')
    }
    return builder
  }
  const whole = pores(new Builder(), false).ball(new THREE.Vector3(), RADIUS, '#6a5bc4', 'fineBall')
  const open = openBall(pores(new Builder(), true), new THREE.Vector3(), RADIUS * 0.995, CUT, '#6a5bc4', '#2f2a63')

  const threads = new Builder()
  const thick = DNA.fibre / UM / 2
  const rand = random(23)
  const dir = () => new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize()
  const walk = (start: THREE.Vector3, heading: THREE.Vector3, home: THREE.Vector3, reach: number, steps: number) => {
    const points: THREE.Vector3[] = []
    const p = start.clone()
    const h = heading.clone()
    for (let i = 0; i < steps; i++) {
      h.addScaledVector(dir(), 0.75)
      const back = home.clone().sub(p)
      if (back.length() > reach) h.addScaledVector(back.normalize(), 0.6)
      if (p.length() > RADIUS * 0.9) h.addScaledVector(p.clone().normalize(), -1.2)
      h.normalize()
      p.addScaledVector(h, 0.16)
      points.push(p.clone())
    }
    return points
  }
  for (let t = 1; t < THREADS; t++) {
    const y = 1 - (2 * t) / THREADS
    const a = t * 2.399963
    const s = Math.sqrt(1 - y * y)
    const home = new THREE.Vector3(Math.cos(a) * s, y, Math.sin(a) * s).multiplyScalar(RADIUS * (0.35 + 0.4 * rand()))
    const color = new THREE.Color().setHSL(0.55 + 0.2 * rand(), 0.55, 0.6 + 0.14 * rand())
    threads.path(walk(home, dir(), home, 1.2, 420), thick, `#${color.getHexString()}`, 5, 840)
  }
  // The thread we follow runs exactly along the string of nucleosomes of the next scene.
  const middle = BEADS.filter((_, i) => i % 6 === 0).map((b) => b.centre.clone().multiplyScalar(1e-3).add(SITE))
  const first = middle[0].clone().sub(middle[1]).normalize()
  const last = middle[middle.length - 1].clone().sub(middle[middle.length - 2]).normalize()
  const followed = [
    ...walk(middle[0], first, SITE, 1.4, 150).reverse(),
    ...middle,
    ...walk(middle[middle.length - 1], last, SITE, 1.4, 150),
  ]
  threads.path(followed, thick, '#ffd166', 8, 1600)

  const position = MARROW_SITE.clone().addScaledVector(NUCLEUS_CENTRE, UM)
  return {
    unit: UM,
    position,
    layers: [
      whole.layer({ appear: [90e-6, 60e-6], vanish: [20.5e-6, 16.5e-6] }),
      { ...open, appear: [40e-6, 26e-6], vanish: [3e-6, 1.2e-6] },
      threads.layer({ appear: [40e-6, 26e-6], vanish: [520e-9, 290e-9] }),
    ],
  }
}
