import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { ATOM_RADIUS, DNA } from '../sizes'
import { HISTONES, WRAPPED } from '../structures'
import { atomAt, isPurine, letterOf, type Residue } from '../structures/pdb'
import { BEADS, MIDDLE, TARGET, type Placed } from './dna'
import { Builder, type Scene } from './kit'
import { CHROMATIN_POSITION } from './nucleus'
import { skinOf, type Solid } from './soft'

const NM = 1e-9
/** H3, H4, H2A, H2B. */
const HISTONE_COLOR = ['#d98e4a', '#c9705a', '#d6b04f', '#b98a63']
export const LETTER_COLOR: Record<string, string> = { A: '#5cb86a', T: '#e2574c', G: '#efb63e', C: '#4c8be0' }
export const STRANDS = ['#e8e4da', '#8fb7c9']

/**
 * One smooth skin around measured atoms. Every atom adds a soft cloud to a grid, and the skin runs where the
 * clouds are as thick as at the given distance from a single atom.
 */
export function skinAround(atoms: THREE.Vector3[], radius: number, soft: number, step: number) {
  const reach = soft * 3.2
  const box = new THREE.Box3().setFromPoints(atoms).expandByScalar(reach + step * 2)
  const [low, size] = [box.min.toArray(), box.getSize(new THREE.Vector3()).toArray()]
  const n = size.map((l) => Math.ceil(l / step) + 2)
  const cloud = new Float32Array(n[0] * n[1] * n[2])
  for (const atom of atoms) {
    const at = atom.toArray().map((v, i) => (v - low[i]) / step)
    const [from, to] = [at.map((v) => Math.ceil(v - reach / step)), at.map((v) => Math.floor(v + reach / step))]
    for (let k = from[2]; k <= to[2]; k++)
      for (let j = from[1]; j <= to[1]; j++)
        for (let i = from[0]; i <= to[0]; i++) {
          const far = ((i - at[0]) ** 2 + (j - at[1]) ** 2 + (k - at[2]) ** 2) * step * step
          cloud[i + n[0] * (j + n[1] * k)] += Math.exp(-far / (2 * soft * soft))
        }
  }
  const edge = Math.exp((-radius * radius) / (2 * soft * soft))
  const solid: Solid = (x, y, z) => {
    const [u, v, w] = [(x - low[0]) / step, (y - low[1]) / step, (z - low[2]) / step]
    const [i, j, k] = [Math.floor(u), Math.floor(v), Math.floor(w)]
    if (i < 0 || j < 0 || k < 0 || i > n[0] - 2 || j > n[1] - 2 || k > n[2] - 2) return step
    const [a, b, c] = [u - i, v - j, w - k]
    const row = (at: number) => cloud[at] * (1 - a) + cloud[at + 1] * a
    const sheet = (at: number) => row(at) * (1 - b) + row(at + n[0]) * b
    const at = i + n[0] * (j + n[1] * k)
    // Not a true distance, so it is kept small: the skin must not skip any part of the grid.
    return THREE.MathUtils.clamp(edge - (sheet(at) * (1 - c) + sheet(at + n[0] * n[1]) * c), -1, 1) * step
  }
  return skinOf([solid], step, box.min.toArray(), box.max.toArray(), step)
}

/** The string of nucleosomes: one plain tube along the measured path of the DNA, around the measured cores. */
export function chromatin(): Scene {
  const thread = new Builder({ rim: 0.85, glow: 0.08, grain: 0.7 })
  const beads = new Builder({ rim: 0.75, glow: 0.05, grain: 0.9 })
  const line = BEADS.flatMap((b) => [...b.wrapped.filter((_, i) => i % 6 === 0), ...b.linker.filter((_, i) => i % 9 === 4)])
  thread.path(line.map((p) => p.pair.origin), DNA.diameter / NM / 2, '#8fb4cc', 14, line.length * 3)
  beads.repeat(skinAround(HISTONES.flat(2), 0.45, 0.3, 0.45), '#cf8445', BEADS.map((b) => b.move))
  return {
    unit: NM,
    position: CHROMATIN_POSITION,
    layers: [thread, beads].map((part) => part.layer({ appear: [1400e-9, 800e-9], vanish: [58e-9, 34e-9] })),
  }
}

/** How the DNA looks close up. The letters keep their plain, clear colours. */
export const DNA_LOOK = { rim: 0.6, glow: 0.07, grain: 9 }

const HEXAGON = ['N1', 'C2', 'N3', 'C4', 'C5', 'C6']
const PURINE_OUTLINE = ['N1', 'C2', 'N3', 'C4', 'N9', 'C8', 'N7', 'C5', 'C6']
/** A flat plate whose corners are the atoms in the rings of one base, a little enlarged. */
export function plate(r: Residue, move: THREE.Matrix4) {
  const names = isPurine(r) ? PURINE_OUTLINE : HEXAGON
  const ring = names.map((n) => atomAt(r, n).clone().applyMatrix4(move))
  const middle = ring.reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(ring.length)
  const normal = new THREE.Vector3()
  ring.forEach((p, i) => normal.add(p.clone().sub(middle).cross(ring[(i + 1) % ring.length].clone().sub(middle))))
  normal.setLength(0.07)
  const corner = (i: number, side: number) =>
    ring[i % ring.length].clone().sub(middle).multiplyScalar(1.14).add(middle).addScaledVector(normal, side)
  const points: THREE.Vector3[] = []
  ring.forEach((_, i) => {
    points.push(middle.clone().add(normal), corner(i, 1), corner(i + 1, 1))
    points.push(middle.clone().sub(normal), corner(i + 1, -1), corner(i, -1))
    points.push(corner(i, 1), corner(i, -1), corner(i + 1, -1), corner(i, 1), corner(i + 1, -1), corner(i + 1, 1))
  })
  const geometry = new THREE.BufferGeometry().setFromPoints(points)
  geometry.computeVertexNormals()
  const { r: red, g, b } = new THREE.Color(LETTER_COLOR[letterOf(r)])
  return geometry.setAttribute('color', new THREE.Float32BufferAttribute(points.flatMap(() => [red, g, b]), 3))
}

type Rungs = Pick<Placed, 'rung' | 'move'>[]
/** Two backbones and one plate per base, all of them through the measured atoms; the same piece at several places. */
function ladder(builder: Builder, list: Rungs, places = [new THREE.Matrix4()]) {
  for (const strand of [0, 1]) {
    const line: THREE.Vector3[] = []
    const sticks: THREE.BufferGeometry[] = []
    for (const { rung, move } of list) {
      const r = rung.strands[strand]
      const [p, c4, c1, n] = ['P', "C4'", "C1'", isPurine(r) ? 'N9' : 'N1'].map((name) => atomAt(r, name).clone().applyMatrix4(move))
      // The second strand runs the other way, so its phosphate comes after the sugar.
      line.push(...(strand === 0 ? [p, c4] : [c4, p]))
      for (const [a, b] of [[c4, c1], [c1, n]]) sticks.push(new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 1, 0.05, 8))
    }
    const backbone = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), line.length * 4, 0.1, 12)
    builder.repeat(mergeGeometries([backbone, ...sticks]), STRANDS[strand], places)
  }
  const plates = list.flatMap(({ rung, move }) => rung.strands.map((r) => plate(r, move)))
  builder.repeat(mergeGeometries(plates), '#ffffff', places)
}

/** A linker with the last base pair before it and the first one after it. */
const linkerWithEnds = (n: number) => {
  const { wrapped, linker } = BEADS[n]
  return [wrapped[wrapped.length - 1], ...linker, BEADS[n + 1].wrapped[0]]
}

/** One nucleosome close up, with its neighbours: the eight histones inside the DNA, as measured in 1AOI. */
export function nucleosome(): Scene {
  const dna = new Builder(DNA_LOOK)
  const histones = new Builder({ rim: 0.8, glow: 0.05, grain: 3.2 })
  const near = [-2, -1, 0, 1, 2].map((n) => MIDDLE + n)
  const places = near.map((n) => BEADS[n].move)
  HISTONES.forEach((copies, kind) => {
    for (const atoms of copies) histones.repeat(skinAround(atoms, 0.2, 0.13, 0.12), HISTONE_COLOR[kind], places)
  })
  ladder(dna, WRAPPED.map((rung) => ({ rung, move: new THREE.Matrix4() })), places)
  for (const n of near) if (n !== MIDDLE) ladder(dna, linkerWithEnds(n))
  return {
    unit: NM,
    position: CHROMATIN_POSITION,
    layers: [dna, histones].map((part) => part.layer({ appear: [110e-9, 70e-9], vanish: [3.6e-9, 2.6e-9] })),
  }
}

/** Every measured atom of one base pair, in the colours of its strands and letters. */
function atoms(builder: Builder, { rung, move }: Placed) {
  rung.strands.forEach((r, strand) => {
    for (const { name, element, at } of r.atoms.values()) {
      const base = !name.includes("'") && !name.includes('P')
      const radius = ATOM_RADIUS[element as keyof typeof ATOM_RADIUS] / NM
      builder.ball(at.clone().applyMatrix4(move), radius, base ? LETTER_COLOR[letterOf(r)] : STRANDS[strand])
    }
  })
}

/** The stretch of double helix between two nucleosomes: copies of 1BNA, which turn from ribbons into atoms. */
export function helix(): Scene {
  const ribbons = new Builder(DNA_LOOK)
  const balls = new Builder(DNA_LOOK)
  const target = new Builder(DNA_LOOK)
  ladder(ribbons, linkerWithEnds(MIDDLE))
  for (const p of BEADS[MIDDLE].linker) atoms(p === TARGET ? target : balls, p)
  const appear: [number, number] = [11.5e-9, 8e-9]
  return {
    unit: NM,
    position: CHROMATIN_POSITION,
    layers: [
      ribbons.layer({ appear: [110e-9, 70e-9], vanish: appear }),
      balls.layer({ appear, vanish: [3.6e-9, 2.6e-9] }),
      // The pair we end at stays, and changes to the colours of its elements.
      target.layer({ appear, vanish: [4.4e-9, 3e-9] }),
    ],
  }
}
