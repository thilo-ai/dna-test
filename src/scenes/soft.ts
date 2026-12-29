import * as THREE from 'three'

/** Distance from a point to the surface of a solid; negative inside. */
export type Solid = (x: number, y: number, z: number) => number
type Point = [number, number, number]

export function egg(centre: Point, radii: Point, turn = new THREE.Quaternion()): Solid {
  const back = turn.clone().invert()
  const p = new THREE.Vector3()
  const [a, b, c] = radii
  return (x, y, z) => {
    p.set(x - centre[0], y - centre[1], z - centre[2]).applyQuaternion(back)
    const k = Math.hypot(p.x / a, p.y / b, p.z / c)
    if (k < 1e-6) return -Math.min(a, b, c)
    // Deep inside a flat egg the estimate overshoots; no point is further in than its thinnest half.
    return Math.max(-Math.min(a, b, c), (k * (k - 1)) / Math.hypot(p.x / (a * a), p.y / (b * b), p.z / (c * c)))
  }
}

/** A round limb from a to b that narrows evenly. */
export function limb(a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number): Solid {
  const along = b.clone().sub(a)
  const length = along.lengthSq()
  return (x, y, z) => {
    const [px, py, pz] = [x - a.x, y - a.y, z - a.z]
    const t = Math.min(1, Math.max(0, (px * along.x + py * along.y + pz * along.z) / length))
    return Math.hypot(px - along.x * t, py - along.y * t, pz - along.z * t) - (ra + (rb - ra) * t)
  }
}

/** Joins solids, with every seam rounded over the distance k. */
export const blend = (k: number, solids: Solid[]): Solid => (x, y, z) => {
  let d = Infinity
  for (const solid of solids) {
    const e = solid(x, y, z)
    const h = Math.max(k - Math.abs(d - e), 0) / k
    d = Math.min(d, e) - (h * h * k) / 4
  }
  return d
}

/**
 * Wraps one smooth skin around several solids, with every seam rounded over the distance k (surface nets
 * on a grid with the given step). Each block of the grid only measures the solids that can reach it.
 * With `hollow`, the solids are holes and the skin faces into them.
 */
export function skinOf(solids: Solid[], k: number, min: Point, max: Point, step: number, hollow = false) {
  const n = min.map((low, i) => Math.ceil((max[i] - low) / step) + 1)
  const id = (i: number, j: number, k: number) => i + n[0] * (j + n[1] * k)
  const known = new Float32Array(n[0] * n[1] * n[2]).fill(NaN)
  let solid = blend(k, solids)
  const at = (i: number, j: number, k: number) => {
    const c = id(i, j, k)
    if (Number.isNaN(known[c])) known[c] = solid(min[0] + i * step, min[1] + j * step, min[2] + k * step)
    return known[c]
  }
  const vertexOf = new Int32Array(known.length).fill(-1)
  const cells: Point[] = []
  const points: number[] = []
  const normals: number[] = []
  const e = step * 0.5
  const slope = new THREE.Vector3()
  const BLOCK = 4
  // A little more than from the middle of a block to its corner.
  const far = BLOCK * step * 1.25
  for (let K = 0; K < n[2] - 1; K += BLOCK)
    for (let J = 0; J < n[1] - 1; J += BLOCK)
      for (let I = 0; I < n[0] - 1; I += BLOCK) {
        const h = BLOCK / 2
        const middle = [min[0] + (I + h) * step, min[1] + (J + h) * step, min[2] + (K + h) * step] as const
        const reach = solids.map((s) => s(...middle))
        const nearest = Math.min(...reach)
        if (nearest > far + k / 2 || nearest < -far) continue
        solid = blend(k, solids.filter((_, i) => reach[i] < nearest + k + 2 * far))
        for (let k = K; k < Math.min(n[2] - 1, K + BLOCK); k++)
          for (let j = J; j < Math.min(n[1] - 1, J + BLOCK); j++)
            for (let i = I; i < Math.min(n[0] - 1, I + BLOCK); i++) {
              let inside = 0
              for (let c = 0; c < 8; c++) if (at(i + (c & 1), j + ((c >> 1) & 1), k + ((c >> 2) & 1)) < 0) inside++
              if (inside === 0 || inside === 8) continue
              const sum = [0, 0, 0]
              let crossings = 0
              for (let c = 0; c < 8; c++)
                for (let axis = 0; axis < 3; axis++) {
                  if (c & (1 << axis)) continue
                  const p = [c & 1, (c >> 1) & 1, (c >> 2) & 1]
                  const q = [...p]
                  q[axis] = 1
                  const a = at(i + p[0], j + p[1], k + p[2])
                  const b = at(i + q[0], j + q[1], k + q[2])
                  if (a < 0 === b < 0) continue
                  p[axis] = a / (a - b)
                  for (let s = 0; s < 3; s++) sum[s] += p[s]
                  crossings++
                }
              vertexOf[id(i, j, k)] = points.length / 3
              cells.push([i, j, k])
              const cell = [i, j, k]
              const [x, y, z] = cell.map((c, s) => min[s] + (c + sum[s] / crossings) * step)
              points.push(x, y, z)
              slope.set(
                solid(x + e, y, z) - solid(x - e, y, z),
                solid(x, y + e, z) - solid(x, y - e, z),
                solid(x, y, z + e) - solid(x, y, z - e),
              )
              slope.normalize().multiplyScalar(hollow ? -1 : 1)
              normals.push(slope.x, slope.y, slope.z)
            }
      }

  const index: number[] = []
  for (const cell of cells) {
    const here = at(...cell) < 0
    for (let axis = 0; axis < 3; axis++) {
      const next: Point = [...cell]
      next[axis]++
      if (at(...next) < 0 === here) continue
      const [u, v] = [(axis + 1) % 3, (axis + 2) % 3]
      const [a, b, c, d] = [[1, 1], [0, 1], [0, 0], [1, 0]].map(([du, dv]) => {
        const p: Point = [...cell]
        p[u] -= du
        p[v] -= dv
        return p[u] < 0 || p[v] < 0 ? -1 : vertexOf[id(...p)]
      })
      if (Math.min(a, b, c, d) < 0) continue
      index.push(...(here !== hollow ? [a, b, c, a, c, d] : [a, c, b, a, d, c]))
    }
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setIndex(index)
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  return geometry
}
