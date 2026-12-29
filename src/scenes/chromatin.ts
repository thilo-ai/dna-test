import * as THREE from 'three'
import { DNA, NUCLEOSOME } from '../sizes'
import { BEADS, inPair, LINKER_LETTERS, MIDDLE, type Pair } from './dna'
import { Builder, random, type Scene } from './kit'
import { CHROMATIN_POSITION } from './nucleus'

const NM = 1e-9
const HISTONES = ['#d98e4a', '#c9705a', '#d6b04f', '#b98a63']
export const LETTER_COLOR: Record<string, string> = { A: '#5cb86a', T: '#e2574c', G: '#efb63e', C: '#4c8be0' }
const PARTNER: Record<string, string> = { A: 'T', T: 'A', G: 'C', C: 'G' }
const STRANDS = ['#e8e4da', '#8fb7c9']

const dnaRadius = DNA.diameter / NM / 2
const coreRadius = NUCLEOSOME.superhelixRadius / NM - dnaRadius

/** The string of nucleosomes: one plain tube of DNA around short cylinders. */
export function chromatin(): Scene {
  const thread = new Builder({ rim: 0.85, glow: 0.08, grain: 0.7 })
  const beads = new Builder({ rim: 0.75, glow: 0.05, grain: 0.9 })
  const line = BEADS.flatMap((b) => [...b.wrapped.filter((_, i) => i % 6 === 0), ...b.linker.filter((_, i) => i % 9 === 4)])
  thread.path(line.map((p) => p.origin), dnaRadius, '#8fb4cc', 14, line.length * 3)
  for (const b of BEADS) {
    const half = b.axis.clone().multiplyScalar(2.6)
    beads.tube(b.centre.clone().sub(half), b.centre.clone().add(half), coreRadius, '#cf8445', 'coin')
  }
  return {
    unit: NM,
    position: CHROMATIN_POSITION,
    layers: [thread, beads].map((part) => part.layer({ appear: [1400e-9, 800e-9], vanish: [58e-9, 34e-9] })),
  }
}

/** How the DNA looks close up. The letters keep their plain, clear colours. */
const DNA_LOOK = { rim: 0.6, glow: 0.07, grain: 9 }

/** Two backbones and one flat box per base. Box outlines follow the real outlines of the bases. */
function ladder(builder: Builder, pairs: Pair[], letters: string) {
  for (const [strand, side] of [[0, 1], [1, -1]] as const) {
    // The sugar joins at C1′ (−0.248, ±0.535 nm); the backbone runs outside it, 0.9 nm from the axis.
    const angle = Math.atan2(0.535, -0.248)
    const [x, y] = [0.9 * Math.cos(angle), 0.9 * Math.sin(angle) * side]
    builder.path(pairs.map((p) => inPair(p, x, y)), 0.1, STRANDS[strand], 18, pairs.length * 6)
    pairs.forEach((p, i) => {
      const letter = strand === 0 ? letters[i] : PARTNER[letters[i]]
      const purine = letter === 'A' || letter === 'G'
      const [near, far] = purine ? [0.05, 0.5] : [0.23, 0.5]
      const turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(p.x, p.y, p.z))
      const middle = inPair(p, -0.03, (side * (near + far)) / 2)
      builder.box(middle, [0.4, far - near, 0.2], LETTER_COLOR[letter], turn)
      builder.tube(inPair(p, -0.129, side * 0.45), inPair(p, x, y), 0.05, STRANDS[strand])
    })
  }
}

/** One nucleosome close up, with its neighbours: eight histone balls inside the DNA. */
export function nucleosome(): Scene {
  const dna = new Builder(DNA_LOOK)
  const histones = new Builder({ rim: 0.8, glow: 0.05, grain: 3.2 })
  const rand = random(3)
  const anyLetters = (n: number) => Array.from({ length: n }, () => 'ACGT'[Math.floor(rand() * 4)]).join('')
  const near = BEADS.slice(MIDDLE - 2, MIDDLE + 3)
  near.forEach((b, n) => {
    const side = b.wrapped[0].origin.clone().sub(b.centre)
    side.addScaledVector(b.axis, -side.dot(b.axis)).normalize()
    for (let h = 0; h < 8; h++) {
      const a = ((h % 4) / 4) * 2 * Math.PI + (h > 3 ? Math.PI / 4 : 0)
      const at = b.centre
        .clone()
        .addScaledVector(b.axis, h > 3 ? 1.15 : -1.15)
        .add(side.clone().applyAxisAngle(b.axis, a).multiplyScalar(1.55))
      const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(h * 1.7 + n, h * 2.3, h * 0.9 + n))
      histones.ball(at, 1.6, HISTONES[h % 4], 'fineLump', turn)
    }
    ladder(dna, b.wrapped, anyLetters(b.wrapped.length))
    if (n !== 2) ladder(dna, b.linker, anyLetters(b.linker.length))
  })
  return {
    unit: NM,
    position: CHROMATIN_POSITION,
    layers: [dna, histones].map((part) => part.layer({ appear: [110e-9, 70e-9], vanish: [3.4e-9, 2.2e-9] })),
  }
}

/** The straight stretch of double helix between two nucleosomes. */
export function helix(): Scene {
  const { wrapped, linker } = BEADS[MIDDLE]
  const next = BEADS[MIDDLE + 1].wrapped[0]
  const builder = new Builder(DNA_LOOK)
  ladder(builder, [wrapped[wrapped.length - 1], ...linker, next], `A${LINKER_LETTERS}C`)
  return {
    unit: NM,
    position: CHROMATIN_POSITION,
    layers: [builder.layer({ appear: [110e-9, 70e-9], vanish: [3.2e-9, 2.1e-9] })],
  }
}
