import * as THREE from 'three'

export type Vec = [number, number, number]

/** Repeatable random numbers, so every visitor sees the same scene. */
export function random(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** One kind of thing that fades in and out together. Fade widths are view heights in metres. */
export type Layer = {
  object: THREE.Object3D
  opacity: { value: number }
  /** [starts to appear, fully there]; omitted = there from the start. */
  appear?: [number, number]
  /** [starts to go, gone]; omitted = stays. */
  vanish?: [number, number]
}

/** A scene keeps its own unit and sits at its true place in the body. */
export type Scene = { unit: number; position: THREE.Vector3; layers: Layer[] }

/**
 * Flat colour with plain light. Fading is a fine dissolve, so nothing needs depth sorting, and
 * whatever comes too close to the camera dissolves as well: that is how we fly through walls.
 */
function flat(opacity: { value: number }, side: THREE.Side = THREE.FrontSide) {
  const material = new THREE.MeshLambertMaterial({ color: 0xffffff, side })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uFade = opacity
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform float uFade;\nvoid main() {')
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        float keep = uFade * smoothstep(0.12, 0.42, vViewPosition.z);
        float grain = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
        if (keep <= grain * 0.998 + 0.001) discard;`,
      )
  }
  return material
}

const BALL_FINE = new THREE.IcosahedronGeometry(1, 12)
const BALL = new THREE.IcosahedronGeometry(1, 3)
const BALL_ROUGH = new THREE.IcosahedronGeometry(1, 2)
const TUBE = new THREE.CylinderGeometry(1, 1, 1, 14, 1)
const BOX = new THREE.BoxGeometry(1, 1, 1)
const UP = new THREE.Vector3(0, 1, 0)

type Item = { matrix: THREE.Matrix4; color: THREE.Color }
type Shape = 'ball' | 'fineBall' | 'roughBall' | 'tube' | 'box'
const SHAPES: Record<Shape, THREE.BufferGeometry> = {
  ball: BALL,
  fineBall: BALL_FINE,
  roughBall: BALL_ROUGH,
  tube: TUBE,
  box: BOX,
}

/** Collects balls, tubes and boxes and turns them into a few instanced meshes. */
export class Builder {
  readonly opacity = { value: 1 }
  private items = new Map<Shape, Item[]>()
  private extra: THREE.Object3D[] = []

  private add(shape: Shape, matrix: THREE.Matrix4, color: string) {
    const list = this.items.get(shape) ?? []
    list.push({ matrix, color: new THREE.Color(color) })
    this.items.set(shape, list)
  }

  ball(at: THREE.Vector3, radius: number | Vec, color: string, shape: Shape = 'ball', turn = new THREE.Quaternion()) {
    const scale = typeof radius === 'number' ? new THREE.Vector3().setScalar(radius) : new THREE.Vector3(...radius)
    this.add(shape, new THREE.Matrix4().compose(at, turn, scale), color)
    return this
  }

  tube(a: THREE.Vector3, b: THREE.Vector3, radius: number, color: string) {
    const along = b.clone().sub(a)
    const length = along.length()
    const turn = new THREE.Quaternion().setFromUnitVectors(UP, along.divideScalar(length))
    const middle = a.clone().add(b).multiplyScalar(0.5)
    this.add('tube', new THREE.Matrix4().compose(middle, turn, new THREE.Vector3(radius, length, radius)), color)
    return this
  }

  /** A tube that narrows, optionally flattened front to back. */
  taper(a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number, color: string, flatten = 1) {
    const along = b.clone().sub(a)
    const length = along.length()
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rb, ra, length, 36, 1), flat(this.opacity))
    mesh.material.color.set(color)
    mesh.quaternion.setFromUnitVectors(UP, along.divideScalar(length))
    mesh.position.copy(a).add(b).multiplyScalar(0.5)
    mesh.scale.z = flatten
    this.extra.push(mesh)
    return this
  }

  box(at: THREE.Vector3, size: Vec, color: string, turn = new THREE.Quaternion()) {
    this.add('box', new THREE.Matrix4().compose(at, turn, new THREE.Vector3(...size)), color)
    return this
  }

  /** A bent tube through many points. */
  path(points: THREE.Vector3[], radius: number, color: string, sides = 8, steps = points.length * 2) {
    const mesh = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), steps, radius, sides),
      flat(this.opacity),
    )
    mesh.material.color.set(color)
    this.extra.push(mesh)
    return this
  }

  layer(fade: Pick<Layer, 'appear' | 'vanish'> = {}): Layer {
    const object = new THREE.Group()
    for (const [shape, list] of this.items) {
      const mesh = new THREE.InstancedMesh(SHAPES[shape], flat(this.opacity), list.length)
      list.forEach((item, i) => {
        mesh.setMatrixAt(i, item.matrix)
        mesh.setColorAt(i, item.color)
      })
      object.add(mesh)
    }
    if (this.extra.length) object.add(...this.extra)
    // Positions change scale by nine orders of magnitude; the fades already hide what is not needed.
    object.traverse((o) => (o.frustumCulled = false))
    return { object, opacity: this.opacity, ...fade }
  }
}
