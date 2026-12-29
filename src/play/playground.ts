import * as THREE from 'three'
import { PHONE, prefersStill } from '../device'
import { Picture } from '../journey/picture'
import { Studio } from '../journey/studio'
import { skinAround } from '../scenes/chromatin'
import { air, Builder } from '../scenes/kit'
import { CELL, DNA } from '../sizes'
import { HISTONES } from '../structures'
import { BOTTOM, OPEN_MAX, PAIRS, pullableHelix, tip } from './helix'
import { tangle, wall } from './tangle'
import { wind, type Shape } from './thread'
import { Tube } from './tube'

const { clamp, lerp, smoothstep: smooth } = THREE.MathUtils
const FOV = 35
const HALF = Math.tan(THREE.MathUtils.degToRad(FOV / 2))
const UP = new THREE.Vector3(0, 1, 0)

/** The three places the slider names. */
export const LOOSE = 0
export const BEADED = 0.5
export const PACKED = 1
/** From here on the strands are closed again. */
export const PULLABLE = 0.02

/** How much we see at each place of the slider, in nanometres. */
const SPANS = [[0.02, 11.3], [0.13, 62], [0.3, 170], [BEADED - 0.02, 95], [BEADED + 0.02, 95], [0.57, 260], [0.67, 3000], [0.81, 27000], [0.95, 12900], [PACKED, 12900]]
function spanAt(pack: number) {
  const i = SPANS.findIndex(([p]) => p >= pack)
  if (i <= 0) return SPANS[0][1]
  const [[p0, a], [p1, b]] = [SPANS[i - 1], SPANS[i]]
  return a * (b / a) ** ((pack - p0) / (p1 - p0))
}
/** Without the corners of the list above. */
const softSpan = (pack: number) => Math.exp([-3, -2, -1, 0, 1, 2, 3].reduce((sum, n) => sum + Math.log(spanAt(clamp(pack + n * 0.008, 0, 1))), 0) / 7)

const TUBE_EVERY = PHONE ? 6 : 3
const REPEATS = PHONE ? 61 : 111
/** Where the string of beads gives way to the threads of the nucleus, in nanometres of view. */
const HANDOVER = PHONE ? [200, 330, 520] : [300, 520, 900]

export type Reading = {
  pixelsPerMetre: number
  /** All the DNA of one cell from end to end, and across, in metres. */
  length: number
  across: number
  openPairs: number
  /** Where the ends of the two strands are on screen, or nothing when they cannot be pulled. */
  ends: { x: number; y: number }[] | null
}

/** One piece of DNA to turn, to pull apart and to pack. */
export class Playground {
  private renderer: THREE.WebGLRenderer
  private world = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(FOV, 1, 0.02, 80)
  private studio: Studio
  private picture: Picture
  private pivot = new THREE.Group()
  private helix = pullableHelix()
  private thread
  private tangle = tangle()
  private wall = wall()
  private shape: Shape = wind(0, TUBE_EVERY)
  private wound = -1
  private laid = ''
  private width = 1
  private height = 1
  private last = 0
  /** What is shown, and what it is on its way to. */
  private now = { pack: 0, open: 0, yaw: 0.5, pitch: 0.12 }
  private aim = { pack: 0, open: 0, yaw: 0.5, pitch: 0.12 }
  private spin = 0
  private held = false
  private grab: { strand: number; x: number } | null = null
  private nmPerPixel = 1

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas })
    const string = new Builder({ rim: 0.85, glow: 0.08, grain: 0.7 })
    const cores = new Builder({ rim: 0.75, glow: 0.05, grain: 0.9 })
    const tube = new Tube(this.shape.points.length - 2, PHONE ? 7 : 10)
    const spots = (n: number) => Array.from({ length: n }, () => new THREE.Matrix4())
    string.repeat(tube.geometry, '#8fb4cc', spots(REPEATS))
    const step = PHONE ? 0.7 : 0.5
    cores.repeat(skinAround(HISTONES.flat(2), 0.45, 0.3, step), '#cf8445', spots(REPEATS * 2))
    const layers = [string.layer(), cores.layer()]
    this.thread = { tube, layers, meshes: layers.map((l) => l.object.children[0] as THREE.InstancedMesh) }
    this.pivot.add(...[this.helix.layer, ...layers, this.tangle.layer, ...this.wall].map((l) => l.object))
    this.world.add(this.pivot)
    this.studio = new Studio(this.renderer, this.world)
    this.picture = new Picture(this.renderer)
    this.camera.position.set(0, 0, 1)
  }

  resize(width: number, height: number) {
    this.width = Math.max(1, width)
    this.height = Math.max(1, height)
    const ratio = Math.min(window.devicePixelRatio, PHONE ? 1.5 : 2)
    this.renderer.setPixelRatio(ratio)
    this.renderer.setSize(this.width, this.height, false)
    this.picture.resize(this.width * ratio, this.height * ratio)
  }

  pack(to: number) {
    this.aim.pack = clamp(to, 0, 1)
    if (this.aim.pack > PULLABLE) this.aim.open = 0
  }

  /** A drag across the model, in pixels. */
  turn(dx: number, dy: number, seconds = 0) {
    const yaw = dx * 0.011
    this.aim.yaw += yaw
    this.now.yaw = this.aim.yaw
    this.aim.pitch = this.now.pitch = clamp(this.now.pitch + dy * 0.007, -1.2, 1.2)
    this.held = true
    if (seconds > 0) this.spin = lerp(this.spin, yaw / seconds, 0.4)
  }
  /** Let go: it runs on for a moment, unless the finger had already stopped. */
  letGo(idle: number) {
    this.held = false
    if (idle > 80 || prefersStill()) this.spin = 0
  }

  /** Takes the end of a strand. The helix turns so that both strands lie flat in front of us. */
  hold(strand: number, x: number) {
    this.spin = 0
    this.aim.yaw = Math.round(this.now.yaw / Math.PI) * Math.PI
    this.grab = { strand, x }
  }
  /** The end of the strand is now this far to the right of the middle, in pixels. */
  pull(x: number) {
    if (this.grab) this.grab.x = x
  }
  release() {
    this.grab = null
  }
  openPairs(to: number) {
    this.aim.yaw = Math.round(this.now.yaw / Math.PI) * Math.PI
    this.aim.open = clamp(to, 0, OPEN_MAX)
  }
  get open() {
    return this.aim.open
  }

  /** Moves everything a little further; true while there is more to come. */
  step(time: number) {
    const passed = Math.min(0.05, Math.max(0, (time - this.last) / 1000))
    this.last = time
    const { now, aim, grab } = this
    if (grab) {
      const right = Math.cos(aim.yaw) * (grab.strand === 0 ? 1 : -1)
      const wanted = Math.max(0, grab.x * right * this.nmPerPixel - END_ASIDE)
      let [low, high] = [0, OPEN_MAX]
      for (let i = 0; i < 14; i++) {
        const middle = (low + high) / 2
        if (tip(middle).x < wanted) low = middle
        else high = middle
      }
      aim.open = low < 0.01 ? 0 : low
    }
    if (!this.held && Math.abs(this.spin) > 0.02) {
      now.yaw = aim.yaw += this.spin * passed
      this.spin *= Math.exp(-2.6 * passed)
    } else if (!this.held) this.spin = 0
    const still = prefersStill()
    let moving = this.spin !== 0 && !this.held
    for (const [key, speed, near] of [['pack', 7, 2e-4], ['open', 14, 4e-3], ['yaw', 9, 1e-3]] as const) {
      const left = aim[key] - now[key]
      if (still || Math.abs(left) < near) now[key] = aim[key]
      else {
        now[key] += left * (1 - Math.exp(-speed * passed))
        moving = true
      }
    }
    return moving
  }

  private lay() {
    const { pack, open } = this.now
    const wound = clamp((pack - 0.12) / (BEADED - 0.05 - 0.12), 0, 1)
    if (wound !== this.wound) {
      this.wound = wound
      this.shape = wind(wound, TUBE_EVERY)
      this.thread.tube.set(this.shape.points, (DNA.diameter * 1e9) / 2, true)
    }
    const laid = `${open} ${Math.min(pack, 0.09)}`
    if (laid !== this.laid && pack < 0.2) {
      this.laid = laid
      this.helix.set(open, smooth(pack, 0, 0.08))
    }
  }

  private repeat(viewed: number) {
    const { pitch, angle, cores } = this.shape
    const [string, beads] = this.thread.meshes
    const each = Math.min((REPEATS - 1) / 2, Math.ceil((viewed * 0.75) / pitch) + 1)
    const [go, both] = [new THREE.Matrix4(), new THREE.Matrix4()]
    for (let k = -each, n = 0; k <= each; k++, n++) {
      go.makeRotationY(k * angle).setPosition(0, k * pitch, 0)
      string.setMatrixAt(n, go)
      cores.forEach((core, c) => beads.setMatrixAt(2 * n + c, both.multiplyMatrices(go, core)))
    }
    string.count = 2 * each + 1
    beads.count = 2 * string.count
    string.instanceMatrix.needsUpdate = beads.instanceMatrix.needsUpdate = true
  }

  draw(): Reading {
    this.lay()
    const { pack, open, yaw, pitch } = this.now
    const aspect = this.width / this.height
    const end = tip(open)
    const [top, zoomed] = [end.y + RISE_ABOVE, smooth(pack, 0, 0.06)]
    const piece = Math.max(top - BOTTOM + 2.6, (2 * (end.x + END_ASIDE) + 1.8) / aspect)
    const span = softSpan(pack)
    const viewed = Math.exp(lerp(Math.log(piece), Math.log(span * Math.max(1, 1 / aspect)), zoomed))
    const distance = viewed / (2 * HALF)
    this.nmPerPixel = viewed / this.height

    // From the string of beads to the middle of the nucleus, in step with the zoom.
    const middle = this.tangle.site.clone().multiplyScalar(-1000)
    const target = middle.clone().multiplyScalar(smooth(Math.log(span), Math.log(700), Math.log(16000)) * (pack > BEADED ? 1 : 0))
    target.y += ((top + BOTTOM) / 2) * (1 - zoomed)

    const show = (layer: { object: THREE.Object3D; opacity: { value: number } }, opacity: number, at: THREE.Vector3, unit: number) => {
      layer.opacity.value = opacity
      layer.object.visible = opacity > 0.002
      layer.object.position.copy(at).sub(target).divideScalar(distance)
      layer.object.scale.setScalar(unit / distance)
    }
    const origin = new THREE.Vector3()
    const early = pack < BEADED
    const [appears, full, gone] = HANDOVER
    show(this.helix.layer, early ? 1 - smooth(span, 46, 60) : 0, origin, 1)
    const threads = early ? smooth(span, 30, 46) : 1 - smooth(span, full, gone)
    for (const layer of this.thread.layers) show(layer, threads, origin, 1)
    if (threads > 0.002) this.repeat(viewed * Math.max(1, aspect))
    show(this.tangle.layer, early ? 0 : smooth(span, appears, full), middle, 1000)
    this.tangle.set(1 - smooth(pack, 0.76, 0.94), 1 - smooth(pack, 0.62, 0.93))
    for (const layer of this.wall) show(layer, smooth(pack, 0.9, 0.985), middle, 1000)

    const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), pitch)
    this.pivot.quaternion.setFromAxisAngle(UP, yaw).premultiply(tilt)
    const { camera } = this
    camera.aspect = aspect
    camera.updateProjectionMatrix()
    air.breath.value = 0
    const mood = early ? lerp(6, 4, pack / BEADED) : lerp(4, 3, (pack - BEADED) / (1 - BEADED))
    const { shading, glow } = this.studio.set(mood, camera.quaternion, [0, 0], aspect)
    this.picture.draw(this.world, camera, shading, glow)

    const ends = [1, -1].map((side) => {
      const p = new THREE.Vector3(side * (end.x + END_ASIDE), end.y + RISE_ABOVE / 2, 0).sub(target).divideScalar(distance)
      p.applyQuaternion(this.pivot.quaternion).project(camera)
      return { x: ((p.x + 1) / 2) * this.width, y: ((1 - p.y) / 2) * this.height }
    })
    const folded = smooth(pack, BEADED + 0.03, 0.96)
    const across = this.shape.width * 1e-9
    const length = DNA.perCell * this.shape.share
    return {
      pixelsPerMetre: this.height / (viewed * 1e-9),
      length: length * (CELL.nucleus / length) ** folded,
      across: across * (CELL.nucleus / across) ** folded,
      openPairs: Math.min(PAIRS, Math.round(open)),
      ends: pack <= PULLABLE ? ends : null,
    }
  }

  dispose() {
    this.world.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose()
      if (o instanceof THREE.InstancedMesh) o.dispose()
    })
    this.studio.dispose()
    this.picture.dispose()
    this.renderer.dispose()
  }
}

/** The handles sit a little outside the ends of the strands, in nanometres. */
const END_ASIDE = 1.75
const RISE_ABOVE = 0.6
