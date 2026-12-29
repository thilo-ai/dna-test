import * as THREE from 'three'

/** A round tube through many points whose path can change at any time. */
export class Tube {
  readonly geometry = new THREE.BufferGeometry()
  private position: THREE.BufferAttribute
  private normal: THREE.BufferAttribute

  constructor(private rings: number, private sides: number) {
    const count = rings * (sides + 1)
    this.position = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage)
    this.normal = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage)
    this.geometry.setAttribute('position', this.position)
    this.geometry.setAttribute('normal', this.normal)
    this.geometry.setIndex(tubeIndex(rings, sides))
  }

  /** `open` leaves out the first and the last point, which then only give the direction of the ends. */
  set(points: THREE.Vector3[], radius: number, open = false) {
    const from = open ? 1 : 0
    const rings = Math.min(this.rings, points.length - 2 * from)
    layTube(points, from, rings, this.sides, (i, j, out) => {
      const at = i * (this.sides + 1) + j
      const p = points[i + from]
      this.position.setXYZ(at, p.x + out.x * radius, p.y + out.y * radius, p.z + out.z * radius)
      this.normal.setXYZ(at, out.x, out.y, out.z)
    })
    this.position.needsUpdate = true
    this.normal.needsUpdate = true
    this.geometry.setDrawRange(0, (rings - 1) * this.sides * 6)
  }
}

export function tubeIndex(rings: number, sides: number, first = 0) {
  const index: number[] = []
  for (let i = 0; i < rings - 1; i++)
    for (let j = 0; j < sides; j++) {
      const a = first + i * (sides + 1) + j
      const b = a + sides + 1
      index.push(a, a + 1, b, b, a + 1, b + 1)
    }
  return index
}

/** Goes along a path without twisting and gives the outward direction at every corner of every ring. */
export function layTube(points: THREE.Vector3[], from: number, rings: number, sides: number, put: (ring: number, side: number, out: THREE.Vector3) => void) {
  const [along, across, up, out] = Array.from({ length: 4 }, () => new THREE.Vector3())
  for (let i = 0; i < rings; i++) {
    const n = i + from
    along.copy(points[Math.min(points.length - 1, n + 1)]).sub(points[Math.max(0, n - 1)]).normalize()
    if (i === 0) across.set(Math.abs(along.y) < 0.9 ? 0 : 1, Math.abs(along.y) < 0.9 ? 1 : 0, 0)
    across.addScaledVector(along, -across.dot(along)).normalize()
    up.crossVectors(along, across)
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * 2 * Math.PI
      put(i, j, out.copy(across).multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)))
    }
  }
}
