import * as THREE from 'three'
import { air } from '../scenes/kit'

type Mood = {
  /** The soft light behind the subject; far things sink into it too. */
  back: string
  key: number
  sky: number
  fill: number
  rim: number
  room: number
  haze: number
  pool: number
  shading: number
  glow: number
}

const MATTE = { key: 1.7, sky: 0.35, fill: 0.55, rim: 1.5, room: 0.55, shading: 0.85, glow: 0.32 }
/** One mood per stop, blended on the way from one to the next. */
const MOODS: Mood[] = [
  { ...MATTE, back: '#4a3630', haze: 0, pool: 0 },
  { ...MATTE, back: '#3d1d22', key: 1.05, room: 0.35, haze: 2.2, pool: 7 },
  { ...MATTE, back: '#451d2a', key: 1.5, room: 0.45, haze: 6, pool: 4 },
  { ...MATTE, back: '#2f2a58', key: 1.4, room: 0.45, haze: 1, pool: 3 },
  // From here on everything is DNA: a cool glow, and less haze, so the colours of the letters stay clear.
  { ...MATTE, back: '#1d2f56', key: 1.6, haze: 1.6, pool: 1.2 },
  { ...MATTE, back: '#2b2c56', haze: 1.1, pool: 0.7 },
  { ...MATTE, back: '#173a4c', haze: 0.9, pool: 0.5 },
  { ...MATTE, back: '#1e2f52', haze: 0, pool: 0.25 },
]
const GROUND = new THREE.Color('#0b0d10')

/** A dark room with soft panels of light. Only the surfaces ever see it. */
function room(renderer: THREE.WebGLRenderer) {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#15171c')
  const panel = (width: number, height: number, at: [number, number, number], color: string, power: number) => {
    const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide })
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material)
    mesh.position.set(...at)
    mesh.lookAt(0, 0, 0)
    scene.add(mesh)
  }
  panel(14, 6, [-2, 8, 3], '#fff1e2', 5)
  panel(6, 9, [9, 2, 4], '#cfe0ff', 1.8)
  panel(5, 10, [-9, 1, -5], '#ffd9c2', 3)
  panel(5, 10, [9, 1, -6], '#c9d2ff', 3)
  const generator = new THREE.PMREMGenerator(renderer)
  const target = generator.fromScene(scene, 0.05)
  generator.dispose()
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    o.geometry.dispose()
    o.material.dispose()
  })
  return target
}

/** The lights, which travel with the camera, and the glow behind everything. */
export class Studio {
  private lights = {
    key: new THREE.DirectionalLight('#fff3e6'),
    fill: new THREE.DirectionalLight('#cfdcff'),
    rim: new THREE.DirectionalLight('#ffe2d0'),
  }
  private sky = new THREE.HemisphereLight('#ffffff', '#59606e')
  private environment: THREE.WebGLRenderTarget
  private backdrop: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>

  constructor(renderer: THREE.WebGLRenderer, private world: THREE.Scene) {
    this.environment = room(renderer)
    world.environment = this.environment.texture
    this.backdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        uniforms: {
          uGround: { value: GROUND },
          uBack: { value: new THREE.Color() },
          uCentre: { value: new THREE.Vector2() },
          uAspect: { value: 1 },
        },
        vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }',
        fragmentShader: `
          varying vec2 vAt;
          uniform vec3 uGround, uBack;
          uniform vec2 uCentre;
          uniform float uAspect;
          void main() {
            vec2 d = (vAt - uCentre) * vec2(uAspect, 1.0);
            float light = 0.75 * exp(-dot(d, d) * 0.9) + 0.25 * exp(-dot(d, d) * 0.22);
            gl_FragColor = vec4(mix(uGround, uBack, light), 1.0);
          }`,
      }),
    )
    this.backdrop.frustumCulled = false
    this.backdrop.renderOrder = -1000
    world.add(this.backdrop, this.sky, ...Object.values(this.lights), ...Object.values(this.lights).map((l) => l.target))
  }

  /** Centre is where the subject sits on screen, from -1 to 1. */
  set(place: number, turn: THREE.Quaternion, centre: [number, number], aspect: number) {
    const i = Math.min(Math.floor(place), MOODS.length - 2)
    const t = place - i
    const [a, b] = [MOODS[i], MOODS[i + 1]]
    const mix = (key: Exclude<keyof Mood, 'back'>) => a[key] + (b[key] - a[key]) * t
    const { key, fill, rim } = this.lights
    key.intensity = mix('key')
    fill.intensity = mix('fill')
    rim.intensity = mix('rim')
    this.sky.intensity = mix('sky')
    this.world.environmentIntensity = mix('room')
    key.position.set(-0.5, 0.8, 1).applyQuaternion(turn)
    fill.position.set(1, 0.1, 0.6).applyQuaternion(turn)
    rim.position.set(0.7, 0.6, -1).applyQuaternion(turn)

    const { uBack, uCentre, uAspect } = this.backdrop.material.uniforms
    uBack.value.set(a.back).lerp(new THREE.Color(b.back), t)
    uCentre.value.set(...centre)
    uAspect.value = aspect
    air.haze.value.copy(GROUND).lerp(uBack.value, 0.7)
    air.hazeDensity.value = mix('haze')
    air.pool.value = mix('pool')
    return { shading: mix('shading'), glow: mix('glow') }
  }

  dispose() {
    this.environment.dispose()
    this.backdrop.material.dispose()
  }
}
