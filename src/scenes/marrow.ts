import * as THREE from 'three'
import { MARROW as M } from '../sizes'
import { MARROW_SITE } from './body'
import { Builder, random, type Scene } from './kit'

const MM = 1e-3
const mm = (metres: number) => metres / MM
const YOUNG = ['#7f72c4', '#a07ab8', '#c9a3b4', '#8f9cc6', '#b9bfd2']

/** Struts of spongy bone, with the marrow near our path filled in and cut open flat towards us. */
export function marrow(): Scene {
  const rand = random(7)
  const spread = () => rand() * 2 - 1
  const step = mm(M.strutThickness + M.strutGap)

  const bone = new Builder()
  const [nx, ny, nz] = [48, 30, 4]
  const node = (i: number, j: number, k: number) => {
    const r = random(i * 7919 + j * 104729 + k * 1299709 + 11)
    const at = (n: number, count: number) => (n - count / 2 + 0.5 + (r() - 0.5) * 0.5) * step
    return new THREE.Vector3(at(i, nx), at(j, ny), at(k, nz))
  }
  const radius = mm(M.strutThickness) / 2
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < ny; j++)
      for (let k = 0; k < nz; k++) {
        const a = node(i, j, k)
        bone.ball(a, radius * 1.15, '#e6d9b8', 'roughBall')
        if (i + 1 < nx) bone.tube(a, node(i + 1, j, k), radius, '#e6d9b8')
        if (j + 1 < ny) bone.tube(a, node(i, j + 1, k), radius, '#e6d9b8')
        if (k + 1 < nz) bone.tube(a, node(i, j, k + 1), radius, '#e6d9b8')
      }

  // Two blood sinuses pass close to the cell we are heading for.
  const cells = new Builder()
  const sinusRadius = mm(M.sinus) / 2
  const sinuses = [
    [[-0.75, 0.3, -0.06], [-0.35, 0.12, -0.03], [-0.05, 0.05, -0.028], [0.25, 0.14, -0.03], [0.7, 0.05, -0.08]],
    [[-0.2, -0.75, -0.08], [-0.08, -0.35, -0.03], [-0.07, -0.08, -0.03], [-0.05, 0.05, -0.028]],
  ].map((points) => new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z))))
  for (const curve of sinuses) {
    cells.path(curve.getPoints(40), sinusRadius, '#8e2f36', 16)
  }
  const sinusPoints = sinuses.flatMap((c) => c.getSpacedPoints(120))
  const nearSinus = (p: THREE.Vector3, r: number) =>
    sinusPoints.some((s) => s.distanceToSquared(p) < (sinusRadius + r) ** 2)
  // Red blood cells squeezing out of the sinus wall into the stream.
  for (const p of sinusPoints.filter((_, i) => i % 3 === 0)) {
    const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(spread(), spread(), spread()))
    const r = mm(M.redCell) / 2
    const at = p.clone().add(new THREE.Vector3(spread() * 0.4, spread() * 0.4, 0.95).multiplyScalar(sinusRadius))
    cells.ball(at, [r, r * 0.35, r], '#e0483f', 'roughBall', turn)
  }

  // Pack balls without overlap, using a grid to find neighbours.
  const pack = (tries: number, region: number, inner: number, size: () => number, keep: number, paint: () => string) => {
    const cellSize = 0.06
    const grid = new Map<string, { p: THREE.Vector3; r: number }[]>()
    const key = (x: number, y: number, z: number) => `${x},${y},${z}`
    for (let t = 0; t < tries; t++) {
      const p = new THREE.Vector3(spread(), spread(), -rand()).multiplyScalar(region)
      const r = size() / 2
      const d = p.length()
      if (d > region || d < inner + r) continue
      const [gx, gy, gz] = [p.x, p.y, p.z].map((n) => Math.floor(n / cellSize))
      let free = true
      for (let x = -1; x <= 1 && free; x++)
        for (let y = -1; y <= 1 && free; y++)
          for (let z = -1; z <= 1 && free; z++)
            free = !grid.get(key(gx + x, gy + y, gz + z))?.some((o) => o.p.distanceTo(p) < (o.r + r) * keep)
      if (!free || nearSinus(p, r * 0.9)) continue
      const k = key(gx, gy, gz)
      grid.set(k, [...(grid.get(k) ?? []), { p, r }])
      cells.ball(p, r, paint(), d < 0.045 ? 'fineBall' : 'roughBall')
    }
  }
  const island = 0.19
  pack(60000, 0.72, island, () => mm(M.fatCell) * (0.85 + rand() * 0.3), 0.96, () => '#e3bb52')
  pack(
    70000,
    island + 0.015,
    mm(M.youngCells[1]) / 2,
    () => mm(M.youngCells[Math.floor(rand() * M.youngCells.length)]),
    0.97,
    () => YOUNG[Math.floor(rand() * YOUNG.length)],
  )

  return {
    unit: MM,
    position: MARROW_SITE.clone(),
    layers: [
      bone.layer({ appear: [0.07, 0.045], vanish: [60e-6, 40e-6] }),
      cells.layer({ appear: [0.03, 0.012], vanish: [17e-6, 14.5e-6] }),
    ],
  }
}
