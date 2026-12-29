import * as THREE from 'three'
import { PHONE } from '../device'
import { CELL, MARROW as M } from '../sizes'
import { MARROW_SITE } from './body'
import { Builder, random, roundLump, type Scene } from './kit'
import { BOTTOM, inHole, spongeTile, TILE, TOP } from './sponge'

const MM = 1e-3
const mm = (metres: number) => metres / MM
const BONE = '#d9cbab'
const FAT = '#a89f8c'
const YOUNG = ['#8f78d6', '#b577c4', '#d98cab', '#7f97dc', '#a9a4e0']

/** Spongy bone, with the marrow near our path filled in and cut open flat towards us. */
export function marrow(): Scene {
  const rand = random(7)
  const spread = () => rand() * 2 - 1
  // The tile we fly into is finer than the ones around it, which never come close.
  const bone = new Builder({ rim: 0.55, grain: 45 })
  const tiles: THREE.Vector3[] = []
  // A phone held upright sees fewer of them to the sides.
  const SIDE = PHONE ? 3 : 6
  for (let x = -SIDE; x <= SIDE; x++) for (let y = -4; y <= 4; y++) if (x || y) tiles.push(new THREE.Vector3(x * TILE, y * TILE, 0))
  bone.repeat(spongeTile(PHONE ? 54 : 80), BONE, [new THREE.Vector3()]).repeat(spongeTile(PHONE ? 32 : 50), BONE, tiles)
  // Further off, plain red stands in for the marrow that fills the holes.
  const floor = new Builder({ rim: 0, grain: 60 })
  floor.mesh(new THREE.PlaneGeometry(13 * TILE, 9 * TILE).translate(0, 0, BOTTOM + 0.12), '#571f26')

  // Two blood sinuses pass close to the cell we are heading for.
  const drift: [number, number] = [0.0016, 14]
  const blood = new Builder({ rim: 0.8, grain: 260, drift })
  const fat = new Builder({ rim: 0.35, grain: 200, drift })
  const young = new Builder({ rim: 0.95, glow: 0.1, grain: 700, core: 0.7, drift })
  const anyTurn = () => new THREE.Quaternion().setFromEuler(new THREE.Euler(spread() * 3, spread() * 3, spread() * 3))
  const sinusRadius = mm(M.sinus) / 2
  const sinuses = [
    [[-0.75, 0.3, -0.06], [-0.35, 0.12, -0.03], [-0.05, 0.05, -0.028], [0.25, 0.14, -0.03], [0.7, 0.05, -0.08]],
    [[-0.2, -0.75, -0.08], [-0.08, -0.35, -0.03], [-0.07, -0.08, -0.03], [-0.05, 0.05, -0.028]],
  ].map((points) => new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z))))
  for (const curve of sinuses) {
    blood.path(curve.getPoints(80), sinusRadius, '#8a343a', 48, 240)
  }
  const sinusPoints = sinuses.flatMap((c) => c.getSpacedPoints(120))
  const nearSinus = (p: THREE.Vector3, r: number) =>
    sinusPoints.some((s) => s.distanceToSquared(p) < (sinusRadius + r) ** 2)
  // Red blood cells squeezing out of the sinus wall into the stream.
  for (const p of sinusPoints.filter((_, i) => i % 3 === 0)) {
    if (inHole(p.x, p.y, p.z) > -sinusRadius) continue
    const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(spread(), spread(), spread()))
    const r = mm(M.redCell) / 2
    const at = p.clone().add(new THREE.Vector3(spread() * 0.4, spread() * 0.4, 0.95).multiplyScalar(sinusRadius))
    blood.ball(at, r, '#d2483f', 'disc', turn)
  }

  // Pack cells into the holes without overlap, using a grid to find neighbours. Only the outermost
  // layers under the cut face can be seen, so only those are filled.
  const CELLS = 0.07
  const grid = new Map<string, { p: THREE.Vector3; r: number }[]>()
  const pack = (into: Builder, tries: number, region: number, inner: number, deep: number, size: () => number, paint: () => string) => {
    for (let t = 0; t < tries; t++) {
      const p = new THREE.Vector3(spread() * region, spread() * region, -rand() * deep)
      const r = size() / 2
      const d = p.length()
      if (d > region || d < inner + r) continue
      // The nearest neighbours sit further back, so none of them crowds the cell we visit.
      if (d < 0.05 && p.z > -r - 0.005) continue
      const [gx, gy, gz] = [p.x, p.y, p.z].map((n) => Math.floor(n / CELLS))
      let free = true
      for (let x = -1; x <= 1 && free; x++)
        for (let y = -1; y <= 1 && free; y++)
          for (let z = -1; z <= 1 && free; z++)
            free = !grid.get(`${gx + x},${gy + y},${gz + z}`)?.some((o) => o.p.distanceTo(p) < (o.r + r) * 0.96)
      if (!free || nearSinus(p, r * 0.9) || inHole(p.x, p.y, p.z) > -r * 0.8) continue
      const k = `${gx},${gy},${gz}`
      grid.set(k, [...(grid.get(k) ?? []), { p, r }])
      into.ball(p, r, paint(), roundLump(r, d), anyTurn())
    }
  }
  const own = mm(CELL.diameter) / 2 + 0.001
  pack(fat, PHONE ? 3500 : 14000, PHONE ? 0.8 : 0.95, 0.2, 0.16, () => mm(M.fatCell) * (0.85 + rand() * 0.3), () => FAT)
  // Young cells crowd around ours, and fill the gaps between the fat cells further out.
  const youngSize = () => mm(M.youngCells[Math.floor(rand() * M.youngCells.length)])
  const youngColor = () => YOUNG[Math.floor(rand() * YOUNG.length)]
  pack(young, PHONE ? 9000 : 30000, 0.22, own, 0.06, youngSize, youngColor)
  pack(young, PHONE ? 5000 : 40000, PHONE ? 0.45 : 0.6, 0.2, 0.05, youngSize, youngColor)

  // Loose cells between us and the cut face, at depths from 0.05 to 3 mm. Each keeps clear of the line
  // of flight by a share of its own depth, so near and far ones stream past at different speeds.
  const LOOSE = PHONE ? 130 : 340
  for (let i = 0; i < LOOSE; i++) {
    const depth = 0.05 * 60 ** Math.sqrt((i + rand()) / LOOSE)
    const around = rand() * 2 * Math.PI
    const kind = rand()
    const r = kind < 0.3 ? mm(M.redCell) / 2 : kind < 0.92 ? mm(M.youngCells[i % M.youngCells.length]) / 2 : mm(M.fatCell) / 2
    const aside = depth * (0.24 + 0.75 * rand()) + r
    const p = new THREE.Vector3(Math.cos(around) * aside, Math.sin(around) * aside, depth)
    if (depth < TOP + r && inHole(p.x, p.y, p.z) > -r) continue
    // These pass close to the camera.
    const shape = roundLump(r, depth / 3.6)
    if (kind < 0.3) blood.ball(p, r, '#d2483f', 'disc', anyTurn())
    else if (kind < 0.92) young.ball(p, r, YOUNG[Math.floor(rand() * YOUNG.length)], shape, anyTurn())
    else fat.ball(p, r, FAT, shape, anyTurn())
  }

  return {
    unit: MM,
    position: MARROW_SITE.clone(),
    layers: [
      ...[bone, floor].map((part) => part.layer({ appear: [0.07, 0.045], vanish: [60e-6, 40e-6] })),
      ...[blood, fat, young].map((cells) => cells.layer({ appear: [0.03, 0.012], vanish: [17e-6, 14.5e-6] })),
    ],
  }
}
