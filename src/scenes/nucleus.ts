import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { CELL, DNA } from '../sizes'
import { MARROW_SITE } from './body'
import { cutLine, deep, NUCLEUS_BALL, NUCLEUS_CENTRE, NUCLEUS_CUT as CUT, nucleusRadius, SITE, unevenBall } from './cell'
import { BEADS } from './dna'
import { Builder, random, type Scene } from './kit'

const UM = 1e-6
export const RADIUS = CELL.nucleus / UM / 2
const CHROMOSOMES = 46
/** Drawn far thicker than in life, or the cut would not show it. */
const WALL = 0.14
export const INSIDE = RADIUS - WALL

const UP = new THREE.Vector3(0, 1, 0)
const ORIGIN = new THREE.Vector3()

export const CHROMATIN_POSITION = MARROW_SITE.clone().add(NUCLEUS_CENTRE.clone().add(SITE).multiplyScalar(UM))

/** How far a point lies behind the nearer face of the cut; negative inside the wedge. */
const behindCut = (p: THREE.Vector3) => {
  const q = p.clone().sub(CUT.apex)
  return Math.max(-q.dot(CUT.normals[0]), -q.dot(CUT.normals[1]))
}

/** A stretch of rope with round ends. */
const ROPE = 0.15
function rope(points: THREE.Vector3[]) {
  const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), points.length * 3, ROPE, 8)
  const along = tube.tangents.flatMap((t) => Array.from({ length: 9 }, () => t.toArray()).flat())
  const ends = [points[0], points[points.length - 1]].map((end) => {
    const ball = new THREE.SphereGeometry(ROPE, 8, 6).translate(...end.toArray())
    return ball.setAttribute('along', new THREE.Float32BufferAttribute(ball.attributes.position.count * 3, 3))
  })
  return [tube.setAttribute('along', new THREE.Float32BufferAttribute(along, 3)), ...ends]
}

/**
 * Paths that fill the nucleus. Each one wanders over a crooked grid and never enters a place twice; each
 * chromosome keeps to its own region. `leaveOut` drops the places that are not needed.
 */
export function wander(grid: number, inside: number, leaveOut: (p: THREE.Vector3) => boolean) {
  const rand = random(31)
  const n = Math.ceil(RADIUS / grid)
  const homes = Array.from({ length: CHROMOSOMES }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / CHROMOSOMES
    const s = Math.sqrt(1 - y * y)
    return new THREE.Vector3(Math.cos(i * 2.399963) * s, y, Math.sin(i * 2.399963) * s).multiplyScalar(RADIUS * (0.4 + 0.5 * rand()))
  })
  const key = (x: number, y: number, z: number) => (x + n) * 10000 + (y + n) * 100 + (z + n)
  const free = new Map<number, { cell: [number, number, number]; at: THREE.Vector3; owner: number }>()
  for (let x = -n; x <= n; x++)
    for (let y = -n; y <= n; y++)
      for (let z = -n; z <= n; z++) {
        const jitter = () => (rand() - 0.5) * 0.2
        const at = new THREE.Vector3(x * grid + jitter(), y * grid + jitter(), z * grid + jitter())
        if (at.length() > inside || leaveOut(at)) continue
        let owner = 0
        homes.forEach((h, i) => {
          if (h.distanceToSquared(at) < homes[owner].distanceToSquared(at)) owner = i
        })
        free.set(key(x, y, z), { cell: [x, y, z], at, owner })
      }

  const paths: THREE.Vector3[][][] = Array.from({ length: CHROMOSOMES }, () => [])
  const STEPS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]
  while (free.size) {
    const [start, first] = free.entries().next().value!
    free.delete(start)
    const points = [first.at]
    for (let here = first; points.length < 60; ) {
      const ways = STEPS.map(([x, y, z]) => key(here.cell[0] + x, here.cell[1] + y, here.cell[2] + z)).filter(
        (k) => free.get(k)?.owner === first.owner,
      )
      if (!ways.length) break
      const next = ways[Math.floor(rand() * ways.length)]
      here = free.get(next)!
      free.delete(next)
      points.push(here.at)
    }
    if (points.length === 1) points.push(first.at.clone().add(new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).setLength(0.12)))
    paths[first.owner].push(points)
  }
  return paths
}

/** Chromatin packed into ropes. Only the part near the cut is built. */
function packed() {
  const DEEP = 1.5
  const paths = wander(0.34, INSIDE - 0.17, (p) => behindCut(p) < -0.12 || behindCut(p) > DEEP)
  return paths.filter((p) => p.length).map((p) => mergeGeometries(p.flatMap(rope)))
}

/** One shade for each chromosome. */
export const shadeOf = (i: number, light: number) => new THREE.Color().setHSL(0.6 + 0.24 * ((i * 0.618) % 1), 0.5, 0.26 + 0.18 * light)

export function nucleus(): Scene {
  const matte = { rim: 0.8, grain: 9, breathes: true, cut: CUT }
  const hollow = { centre: ORIGIN, radius: INSIDE }
  const wall = new Builder({ ...matte, face: '#c3b6f2', solid: NUCLEUS_BALL, hollow, pattern: 3, shade: deep(CUT, 0, 2.6, 0.5) }).mesh(unevenBall(nucleusRadius), '#5f50ab')
  const pores = new Builder({ rim: 0.8, breathes: true })
  const innerPores = new Builder({ rim: 0.3, breathes: true, shade: deep(CUT, 4.5, 2.2, 0.34) })
  const poreRadius = CELL.pore / UM / 2
  const PORES = 900
  for (let i = 0; i < PORES; i++) {
    const y = 1 - (2 * (i + 0.5)) / PORES
    const s = Math.sqrt(1 - y * y)
    const out = new THREE.Vector3(Math.cos(i * 2.399963) * s, y, Math.sin(i * 2.399963) * s)
    // Too small to need a face of their own: the cut simply leaves out those in its way.
    const at = out.clone().multiplyScalar(nucleusRadius(out))
    if (behindCut(at) < 0.03) continue
    const turn = new THREE.Quaternion().setFromUnitVectors(UP, out)
    innerPores.ball(out.clone().multiplyScalar(INSIDE - 0.01), poreRadius, '#8f80cf', 'ring', turn)
    pores.ball(at, poreRadius, '#e4dcff', 'ring', turn).ball(at, [poreRadius * 0.6, poreRadius * 0.15, poreRadius * 0.6], '#1d1740', 'roughBall', turn)
  }
  // The inner side of the wall, seen past the ropes: lighter near the opening, almost black at the far end.
  const lining = new Builder({ rim: 0, grain: 5, breathes: true, shade: deep(CUT, 4.5, 2.2, 0.34) }).mesh(new THREE.SphereGeometry(INSIDE, 96, 64), '#463a86', THREE.BackSide)
  const edges = new Builder({ rim: 0.4, glow: 0.7 })
    .path(cutLine(CUT, ORIGIN, nucleusRadius), 0.014, '#dcd4ff', 6, 420, true)
    .path(cutLine(CUT, ORIGIN, () => INSIDE), 0.01, '#dcd4ff', 6, 420, true)

  const rand = random(23)
  const ropes = new Builder({ rim: 0.45, grain: 16, cut: CUT, nest: 1, girth: ROPE, shade: deep(CUT, 0.9, 2.2, 0.45) })
  packed().forEach((region, i) => {
    ropes.mesh(region, `#${shadeOf(i, rand()).getHexString()}`)
  })

  // A few single threads hang loose in the opening. Beside the ropes they show how thin one thread is.
  const loose = new Builder({ rim: 0.5, glow: 0.12 })
  const followedThread = new Builder({ rim: 0.5, glow: 0.45 })
  const thick = DNA.fibre / UM / 2
  const dir = () => new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize()
  const walk = (start: THREE.Vector3, heading: THREE.Vector3, reach: number, steps: number) => {
    const points: THREE.Vector3[] = []
    const p = start.clone()
    const h = heading.clone()
    for (let i = 0; i < steps; i++) {
      h.addScaledVector(dir(), 0.75)
      const back = SITE.clone().sub(p)
      if (back.length() > reach) h.addScaledVector(back.normalize(), 0.6)
      p.addScaledVector(h.normalize(), 0.16)
      points.push(p.clone())
    }
    return points
  }
  for (let t = 0; t < 7; t++) {
    const color = new THREE.Color().setHSL(0.6 + 0.2 * rand(), 0.34, 0.6 + 0.1 * rand())
    const start = SITE.clone().addScaledVector(dir(), 1.3)
    loose.path(walk(start, dir(), 1.5, 130), thick, `#${color.getHexString()}`, 5, 390)
  }
  // The thread we follow runs exactly along the string of nucleosomes of the next scene.
  const middle = BEADS.filter((_, i) => i % 6 === 0).map((b) => b.centre.clone().multiplyScalar(1e-3).add(SITE))
  const first = middle[0].clone().sub(middle[1]).normalize()
  const last = middle[middle.length - 1].clone().sub(middle[middle.length - 2]).normalize()
  const followed = [...walk(middle[0], first, 1.3, 110).reverse(), ...middle, ...walk(middle[middle.length - 1], last, 1.3, 110)]
  followedThread.path(followed, thick, '#ffd166', 8, 1300)

  return {
    unit: UM,
    position: MARROW_SITE.clone().addScaledVector(NUCLEUS_CENTRE, UM),
    layers: [
      ...[wall, pores, innerPores, lining, edges].map((part) => part.layer({ appear: [100e-6, 70e-6], vanish: [3e-6, 1.2e-6] })),
      ropes.layer({ appear: [100e-6, 70e-6], vanish: [1.7e-6, 0.8e-6] }),
      ...[loose, followedThread].map((part) => part.layer({ appear: [40e-6, 26e-6], vanish: [520e-9, 290e-9] })),
    ],
  }
}
