import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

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

/** Fading is a fine dissolve, so nothing needs depth sorting, and whatever comes too close to the camera
 * dissolves as well: that is how we fly through walls. */
const DISSOLVE = `
  float keep = uFade * smoothstep(0.12, 0.42, vViewPosition.z);
  float grain = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
  if (keep <= grain * 0.998 + 0.001) discard;`

/** Shared by every studio surface; the flight sets these before each frame. */
export const air = {
  time: { value: 0 },
  /** Far things sink into this colour. */
  haze: { value: new THREE.Color() },
  hazeDensity: { value: 0 },
  /** How quickly the light falls off away from the middle of the view. */
  pool: { value: 0 },
  /** How much the cell breathes, 0 to 1. It must be still by the time we reach the chromatin. */
  breath: { value: 0 },
}

/** How a matte studio surface looks. Lengths are in the unit of its scene. */
export type Finish = {
  /** Soft light in the surface's own colour where it turns away from us. */
  rim?: number
  /** Light the surface gives off everywhere. */
  glow?: number
  /** Bumps per unit of length. */
  grain?: number
  /** Darkness of a blurred nucleus showing through, 0 to 1. */
  core?: number
  /** Slow drifting: distance, and waves per unit of length. */
  drift?: [distance: number, waves: number]
  /** Moves with the breathing of the cell. */
  breathes?: boolean
  /** A wedge taken out of it. What it cuts through is solid, and shows a flat face. */
  cut?: Wedge
  /** Colour of that face; without one, a lighter shade of the surface. */
  face?: string
  /** The uneven ball that is cut, so the face ends exactly at its surface. Not needed for strands. */
  solid?: UnevenBall
  /** Leaves the face open inside this ball. */
  hollow?: { centre: THREE.Vector3; radius: number }
  /** Of things inside each other, the one with the higher number shows on the face. */
  nest?: number
  /**
   * Radius of round strands, whose geometry needs an `along` attribute with their direction. They show a
   * face only where the cut really passes through them. Without it, the shape is one big ball: `solid`.
   */
  girth?: number
  /** What the face looks like: 1 for speckled, 2 for the folds inside a mitochondrion, 3 for a wall that is darker towards its inner side. */
  pattern?: 0 | 1 | 2 | 3
  /** Gets darker from one point towards another, down to a share of its colour. */
  shade?: { from: THREE.Vector3; to: THREE.Vector3; dark: number }
  /** Leaves out the front of the surface inside an oval. */
  opening?: Opening
}

/** An oval in x and y, squarer with a higher power. It opens everything in front of `behind`. */
export type Opening = { centre: [number, number]; half: [number, number]; power: number; behind: number }

/** A ball whose radius goes up and down a little, by `uneven` with this seed. */
export type UnevenBall = { centre: THREE.Vector3; radius: number; amount: number; seed: number }

/** The space between two half planes that meet in a line: along the axis, through the apex. */
export type Wedge = { apex: THREE.Vector3; axis: THREE.Vector3; sides: [THREE.Vector3, THREE.Vector3]; normals: [THREE.Vector3, THREE.Vector3] }

/** A wedge that opens towards a direction, by the same angle to both sides. */
export function wedge(apex: THREE.Vector3, open: THREE.Vector3, axis: THREE.Vector3, half: number): Wedge {
  const across = open.clone().cross(axis).normalize()
  const side = (s: number) => open.clone().multiplyScalar(Math.cos(half)).addScaledVector(across, s * Math.sin(half))
  const normal = (s: number) => open.clone().multiplyScalar(Math.sin(half)).addScaledVector(across, -s * Math.cos(half))
  return { apex, axis, sides: [side(1), side(-1)], normals: [normal(1), normal(-1)] }
}

/** Things near the middle of a scene keep still, because that is where the camera is going. */
const SWAY = `
  uniform float uTime, uBreath;
  uniform vec2 uDrift;
  uniform float uBreathes;
  vec3 sway(vec3 p) {
    vec3 q = p.yzx * uDrift.y;
    vec3 slow = vec3(sin(q.x + uTime * 0.31), sin(q.y + uTime * 0.27 + 2.0), sin(q.z + uTime * 0.23 + 4.0));
    vec3 wave = vec3(sin(p.y * 0.7 + uTime * 0.8), sin(p.z * 0.6 + uTime * 0.7 + 1.0), sin(p.x * 0.8 + uTime * 0.6 + 2.0));
    return slow * uDrift.x * smoothstep(0.02, 0.09, length(p)) + wave * 0.02 * uBreath * uBreathes;
  }`

const NOISE = `
  float hash(vec3 p) { return fract(sin(dot(mod(p, 289.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
  float noise(vec3 x) {
    vec3 i = floor(x), f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
      f.z);
  }`

const swayUniforms = (finish: Finish) => ({
  uTime: air.time,
  uBreath: air.breath,
  uDrift: { value: new THREE.Vector2(...(finish.drift ?? [0, 0])) },
  uBreathes: { value: finish.breathes ? 1 : 0 },
})

/** The same as `uneven` below. */
const UNEVEN = `
  float uneven(vec3 d, float seed) {
    return (sin(3.1 * d.x + seed) * sin(2.7 * d.y + seed * 1.7) + sin(4.3 * d.y + seed * 2.1) * sin(3.7 * d.z + seed * 0.6)
      + 0.5 * sin(7.9 * d.z + seed * 1.3) * sin(6.7 * d.x + seed * 2.9)) / 2.5;
  }`

/** Finds the point of the cut face that a pixel shows, and drops everything inside the wedge. */
const CUT_START = `
  vec3 seen = -vViewPosition;
  vec3 onFace = vPlace;
  vec3 faceNormal = vec3(0.0);
  float depth = gl_FragCoord.z;
  if (dot(seen - vApex, vCutA) > 0.0 && dot(seen - vApex, vCutB) > 0.0) discard;
  if (!gl_FrontFacing) {
    // We look into a solid through the wedge: the face is where the line of sight leaves the wedge.
    float ga = dot(seen, vCutA), gb = dot(seen, vCutB);
    float ta = ga < 0.0 ? dot(vApex, vCutA) / ga : 1e9, tb = gb < 0.0 ? dot(vApex, vCutB) / gb : 1e9;
    float t = min(ta, tb);
    faceNormal = ta < tb ? vCutA : vCutB;
    vec3 other = ta < tb ? vCutB : vCutA;
    if (t <= 0.0 || t > 1.0 || dot(seen * t - vApex, other) < 0.0) discard;
    onFace = mix(vEye, vPlace, t);
    if (distance(onFace, uHollow.xyz) < uHollow.w) discard;
    if (uSolid.w > 0.0) {
      vec3 out1 = onFace - uSolid.xyz;
      if (length(out1) > uSolid.w + uUneven.x * uneven(normalize(out1), uUneven.y)) discard;
    }
    if (uGirth > 0.0) {
      vec3 off = onFace - vMiddle;
      if (length(off) > 5.0 * uGirth || length(off - vAlong * dot(off, vAlong)) > uGirth) discard;
    }
    seen *= t;
    vec4 at = projectionMatrix * vec4(seen * (1.0 - uCut.x * 0.0003), 1.0);
    depth = 0.5 * at.z / at.w + 0.5;
  }
  gl_FragDepth = depth;`

const OPEN_START = `
  vec2 aside = pow(abs(vPlace.xy - uOpening.xy) / uOpening.zw, vec2(uOpeningEdge.x));
  if (vPlace.z > uOpeningEdge.y && aside.x + aside.y < 1.0) discard;`

/** A matte surface in studio light: fine grain, a soft glow along its edges, and haze in the distance. */
function matte(opacity: { value: number }, finish: Finish, side: THREE.Side) {
  const { cut, solid, hollow, shade, opening } = finish
  const shadeWay = shade ? shade.to.clone().sub(shade.from) : new THREE.Vector3()
  if (shade) shadeWay.divideScalar(shadeWay.lengthSq())
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, metalness: 0, side: cut ? THREE.DoubleSide : side })
  material.customProgramCacheKey = () => (cut ? 'matte cut' : opening ? 'matte open' : 'matte')
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, swayUniforms(finish), {
      uFade: opacity,
      uHaze: air.haze,
      uHazeDensity: air.hazeDensity,
      uPool: air.pool,
      uLook: { value: new THREE.Vector4(finish.rim ?? 0.5, finish.glow ?? 0, finish.grain ?? 0, finish.core ?? 0) },
      uShadeWay: { value: new THREE.Vector4(...shadeWay.toArray(), shade ? -shadeWay.dot(shade.from) : 1) },
      uShadeDark: { value: shade?.dark ?? 1 },
    })
    if (opening)
      Object.assign(shader.uniforms, {
        uOpening: { value: new THREE.Vector4(...opening.centre, ...opening.half) },
        uOpeningEdge: { value: new THREE.Vector2(opening.power, opening.behind) },
      })
    if (cut)
      Object.assign(shader.uniforms, {
        uApex: { value: cut.apex },
        uCutA: { value: cut.normals[0] },
        uCutB: { value: cut.normals[1] },
        uAxis: { value: cut.axis },
        uHollow: { value: new THREE.Vector4(...(hollow?.centre.toArray() ?? [0, 0, 0]), hollow?.radius ?? 0) },
        uSolid: { value: new THREE.Vector4(...(solid?.centre.toArray() ?? [0, 0, 0]), solid?.radius ?? 0) },
        uUneven: { value: new THREE.Vector2(solid?.amount ?? 0, solid?.seed ?? 0) },
        uCut: { value: new THREE.Vector3(finish.nest ?? 0, finish.pattern ?? 0, finish.face ? 1 : 0) },
        uGirth: { value: finish.girth ?? 0 },
        uFace: { value: new THREE.Color(finish.face ?? '#ffffff') },
      })
    const shared = cut ? 'varying vec3 vPlace, vApex, vCutA, vCutB, vEye, vMiddle, vAlong;\nuniform float uGirth;' : 'varying vec3 vPlace;'
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', `${shared}\n${cut ? 'attribute vec3 along;\nuniform vec3 uApex, uCutA, uCutB;' : ''}\n${SWAY}\nvoid main() {`)
      .replace(
        '#include <project_vertex>',
        `vec4 mvPosition = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
        #endif
        vPlace = mvPosition.xyz;
        mvPosition.xyz += sway(vPlace);
        mvPosition = modelViewMatrix * mvPosition;
        ${
          cut
            ? `mat3 turn = mat3(modelViewMatrix);
        vMiddle = position - normal * uGirth;
        vAlong = along;
        vApex = (modelViewMatrix * vec4(uApex, 1.0)).xyz;
        vCutA = normalize(turn * uCutA);
        vCutB = normalize(turn * uCutB);
        vEye = -(transpose(turn) * modelViewMatrix[3].xyz) / dot(turn[0], turn[0]);`
            : ''
        }
        gl_Position = projectionMatrix * mvPosition;`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        'void main() {',
        `${shared}
        uniform float uFade, uHazeDensity, uPool;
        uniform vec3 uHaze;
        uniform vec4 uLook, uShadeWay;
        uniform float uShadeDark;
        ${opening ? 'uniform vec4 uOpening;\nuniform vec2 uOpeningEdge;' : ''}
        ${cut ? 'uniform mat4 projectionMatrix;\nuniform vec3 uCut, uFace, uAxis;\nuniform vec4 uHollow, uSolid;\nuniform vec2 uUneven;' : ''}
        ${cut ? UNEVEN : ''}
        ${NOISE}
        void main() {
        ${cut ? CUT_START : 'vec3 seen = -vViewPosition, onFace = vPlace;'}
        ${opening ? OPEN_START : ''}`,
      )
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${DISSOLVE.replace('vViewPosition.z', '-seen.z')}`)
      .replace(
        '#include <emissivemap_fragment>',
        `bool isFace = ${cut ? '!gl_FrontFacing' : 'false'};
        vec3 smoothNormal = nonPerturbedNormal;
        ${
          cut
            ? `if (isFace) {
          normal = smoothNormal = faceNormal;
          diffuseColor.rgb = uCut.z > 0.5 ? uFace : min(vec3(1.0), diffuseColor.rgb * 1.15 + 0.02);
          if (uCut.y > 2.5) {
            diffuseColor.rgb *= mix(0.4, 1.0, smoothstep(1.0, 1.0 + 0.14 / uHollow.w, distance(onFace, uHollow.xyz) / uHollow.w));
          } else if (uCut.y > 1.5) {
            // Folds stand across a mitochondrion, which lies along the wall of the cell.
            float bearing = atan(dot(onFace, uAxis), length(onFace - uAxis * dot(onFace, uAxis)));
            float fold = sin(bearing * 240.0 + 2.5 * noise(onFace * 5.0));
            diffuseColor.rgb *= mix(0.42, 1.0, smoothstep(-0.45, 0.25, fold));
          } else if (uCut.y > 0.5) {
            diffuseColor.rgb *= 0.72 + 0.34 * noise(onFace * 2.2) + 0.3 * noise(onFace * 11.0);
          }
        }`
            : ''
        }
        diffuseColor.rgb *= mix(uShadeDark, 1.0, smoothstep(0.0, 1.0, dot(onFace, uShadeWay.xyz) + uShadeWay.w));
        vec3 q = vPlace * uLook.z;
        vec3 qx = dFdx(q), qy = dFdy(q);
        // Grain finer than a pixel would only flicker.
        float fine = 1.0 - smoothstep(0.25, 0.8, max(length(qx), length(qy)));
        if (uLook.z > 0.0 && fine > 0.0 && !isFace) {
          vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
          float size = (length(px) + length(py)) / max(1e-9, length(qx) + length(qy));
          float height = (noise(q) + 0.5 * noise(q * 2.1 + 7.0)) * 0.16 * size * fine;
          vec3 r1 = cross(py, normal), r2 = cross(normal, px);
          float area = dot(px, r1) * faceDirection;
          vec3 slope = sign(area) * (dFdx(height) * r1 + dFdy(height) * r2);
          normal = normalize(max(abs(area), 1e-20) * normal - slope);
        }
        float facing = saturate(dot(smoothNormal, normalize(-seen)));
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.4, 0.3, 0.62), uLook.w * smoothstep(0.6, 0.86, facing));
        float edge = isFace ? 0.0 : pow(1.0 - facing, 2.6);
        totalEmissiveRadiance += (diffuseColor.rgb + 0.06) * (uLook.x * edge + uLook.y);`,
      )
      .replace(
        '#include <opaque_fragment>',
        `outgoingLight = mix(uHaze, outgoingLight, exp(-uHazeDensity * max(0.0, -seen.z - 1.0) - uPool * dot(seen.xy, seen.xy)));
        #include <opaque_fragment>`,
      )
  }
  return material
}

/** Moves the surface of a unit ball in or out, by direction, and works out the matching normals. */
export function shapeBall(geometry: THREE.BufferGeometry, radiusAt: (direction: THREE.Vector3) => number) {
  const { position, normal } = geometry.attributes
  const [d, a, b, pa, pb] = Array.from({ length: 5 }, () => new THREE.Vector3())
  const step = 0.01
  for (let i = 0; i < position.count; i++) {
    d.fromBufferAttribute(position, i).normalize()
    a.set(Math.abs(d.y) < 0.9 ? 0 : 1, Math.abs(d.y) < 0.9 ? 1 : 0, 0).cross(d).normalize()
    b.crossVectors(d, a)
    const here = radiusAt(d)
    pa.copy(d).addScaledVector(a, step).normalize()
    pa.multiplyScalar(radiusAt(pa)).addScaledVector(d, -here)
    pb.copy(d).addScaledVector(b, step).normalize()
    pb.multiplyScalar(radiusAt(pb)).addScaledVector(d, -here)
    pa.cross(pb).normalize()
    if (pa.dot(d) < 0) pa.negate()
    normal.setXYZ(i, pa.x, pa.y, pa.z)
    position.setXYZ(i, d.x * here, d.y * here, d.z * here)
  }
  return geometry
}

/** Gentle, repeatable unevenness between about -1 and 1. */
export const uneven = (d: THREE.Vector3, seed: number) =>
  (Math.sin(3.1 * d.x + seed) * Math.sin(2.7 * d.y + seed * 1.7) +
    Math.sin(4.3 * d.y + seed * 2.1) * Math.sin(3.7 * d.z + seed * 0.6) +
    0.5 * Math.sin(7.9 * d.z + seed * 1.3) * Math.sin(6.7 * d.x + seed * 2.9)) /
  2.5

const BALL_FINE = new THREE.IcosahedronGeometry(1, 12)
const BALL = new THREE.IcosahedronGeometry(1, 5)
const BALL_ROUGH = new THREE.IcosahedronGeometry(1, 2)
const TUBE = new THREE.CylinderGeometry(1, 1, 1, 24, 1)
const BOX = new RoundedBoxGeometry(1, 1, 1, 3, 0.14)
/** A thick coin with soft edges, one unit high like the tube. */
const COIN = new THREE.LatheGeometry(
  [
    new THREE.Vector2(0, -0.5),
    ...Array.from({ length: 7 }, (_, i) => (i / 6) * (Math.PI / 2)).map((a) => new THREE.Vector2(0.72 + 0.28 * Math.sin(a), -0.24 - 0.26 * Math.cos(a))),
    ...Array.from({ length: 7 }, (_, i) => (i / 6) * (Math.PI / 2)).map((a) => new THREE.Vector2(0.72 + 0.28 * Math.cos(a), 0.24 + 0.26 * Math.sin(a))),
    new THREE.Vector2(0, 0.5),
  ],
  40,
)
const lump = (detail: number, seed: number) => shapeBall(new THREE.IcosahedronGeometry(1, detail), (d) => 1 + 0.07 * uneven(d, seed))
const LUMP_FINE = lump(16, 2.4)
const LUMP = lump(9, 2.4)
const LUMP_ROUGH = lump(5, 5.1)
/** The lump that still looks round where it appears largest: a radius seen from a distance. */
export const roundLump = (radius: number, distance: number): Shape =>
  radius > 0.25 * distance ? 'fineLump' : radius > 0.08 * distance ? 'lump' : 'roughLump'
/** A red blood cell: a disc of radius 1 with a dimple on both sides. */
const DISC = new THREE.LatheGeometry(
  Array.from({ length: 25 }, (_, i) => {
    const a = (i / 24 - 0.5) * Math.PI
    const r = Math.cos(a)
    return new THREE.Vector2(r, Math.sign(a) * Math.sqrt(Math.max(0, 1 - r * r)) * (0.13 + 1.05 * r * r - 0.8 * r ** 4))
  }),
  44,
)
/** A ring lying across the y axis, with an outer radius of 1. */
const RING = new THREE.TorusGeometry(0.76, 0.24, 8, 22).rotateX(Math.PI / 2)
const UP = new THREE.Vector3(0, 1, 0)

type Item = { matrix: THREE.Matrix4; color: THREE.Color }
type Shape = 'ball' | 'fineBall' | 'roughBall' | 'tube' | 'coin' | 'box' | 'fineLump' | 'lump' | 'roughLump' | 'disc' | 'ring'
const SHAPES: Record<Shape, THREE.BufferGeometry> = {
  ball: BALL,
  fineBall: BALL_FINE,
  roughBall: BALL_ROUGH,
  tube: TUBE,
  coin: COIN,
  box: BOX,
  fineLump: LUMP_FINE,
  lump: LUMP,
  roughLump: LUMP_ROUGH,
  disc: DISC,
  ring: RING,
}

/** Collects shapes and turns them into a few instanced meshes: matte surfaces in studio light. */
export class Builder {
  readonly opacity = { value: 1 }
  private items = new Map<Shape, Item[]>()
  private extra: THREE.Object3D[] = []

  constructor(private finish: Finish) {}

  private material(color = '#ffffff', side: THREE.Side = THREE.FrontSide) {
    const material = matte(this.opacity, this.finish, side)
    material.color.set(color)
    return material
  }

  /** A shape of its own, already in the scene's coordinates. */
  mesh(geometry: THREE.BufferGeometry, color: string, side?: THREE.Side) {
    const material = this.material(color, side)
    // A shape may bring its own colours.
    if (geometry.hasAttribute('color')) {
      material.vertexColors = true
      material.color.set('#ffffff')
    }
    this.extra.push(new THREE.Mesh(geometry, material))
    return this
  }

  /** The same shape at several places. */
  repeat(geometry: THREE.BufferGeometry, color: string, places: THREE.Vector3[]) {
    const mesh = new THREE.InstancedMesh(geometry, this.material(color), places.length)
    places.forEach((p, i) => mesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p)))
    this.extra.push(mesh)
    return this
  }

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

  tube(a: THREE.Vector3, b: THREE.Vector3, radius: number, color: string, shape: 'tube' | 'coin' = 'tube') {
    const along = b.clone().sub(a)
    const length = along.length()
    const turn = new THREE.Quaternion().setFromUnitVectors(UP, along.divideScalar(length))
    const middle = a.clone().add(b).multiplyScalar(0.5)
    this.add(shape, new THREE.Matrix4().compose(middle, turn, new THREE.Vector3(radius, length, radius)), color)
    return this
  }

  box(at: THREE.Vector3, size: Vec, color: string, turn = new THREE.Quaternion()) {
    this.add('box', new THREE.Matrix4().compose(at, turn, new THREE.Vector3(...size)), color)
    return this
  }

  /** A bent tube through many points. */
  path(points: THREE.Vector3[], radius: number, color: string, sides = 8, steps = points.length * 2, closed = false) {
    return this.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, closed), steps, radius, sides, closed), color)
  }

  layer(fade: Pick<Layer, 'appear' | 'vanish'> = {}): Layer {
    const object = new THREE.Group()
    for (const [shape, list] of this.items) {
      const mesh = new THREE.InstancedMesh(SHAPES[shape], this.material(), list.length)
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
