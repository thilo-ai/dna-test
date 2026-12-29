import * as THREE from 'three'
import { PHONE } from '../device'
import { basePair } from '../scenes/basePair'
import { body, MARROW_SITE } from '../scenes/body'
import { cell, NUCLEUS_CENTRE } from '../scenes/cell'
import { chromatin, helix, nucleosome } from '../scenes/chromatin'
import { BEADS, HELIX_SIDE, MIDDLE, TARGET } from '../scenes/dna'
import { air, type Scene } from '../scenes/kit'
import { marrow } from '../scenes/marrow'
import { CHROMATIN_POSITION, nucleus } from '../scenes/nucleus'
import { Picture } from './picture'
import { STOPS } from './stops'
import { Studio } from './studio'

const FOV = 35
const HALF = Math.tan(THREE.MathUtils.degToRad(FOV / 2))
const smooth = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

const facing = (towardsCamera: THREE.Vector3, up: THREE.Vector3) =>
  new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(towardsCamera, new THREE.Vector3(), up))

/** Where the camera looks at each stop (metres, from the floor between the feet) and from which side. */
function cameraStops() {
  const front = facing(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0))
  const middle = BEADS[MIDDLE]
  const target = CHROMATIN_POSITION.clone().addScaledVector(TARGET.pair.origin, 1e-9)

  const face = middle.axis.clone().multiplyScalar(Math.sign(middle.axis.dot(HELIX_SIDE)) || 1)
  const beadSide = face.multiplyScalar(1.1).add(HELIX_SIDE).normalize()
  const { x, z } = TARGET.pair
  const along = z.clone().multiplyScalar(z.y < 0 ? -1 : 1)
  const helixUp = along.clone().applyAxisAngle(HELIX_SIDE, -0.45)
  // For the last stop, look straight down the helix, from the side that needs the smaller turn.
  const down = z.clone().multiplyScalar(z.dot(helixUp) < 0 ? -1 : 1)

  return [
    { at: new THREE.Vector3(0, 0.9, 0), turn: front },
    { at: MARROW_SITE, turn: front },
    { at: MARROW_SITE, turn: front },
    { at: MARROW_SITE.clone().addScaledVector(NUCLEUS_CENTRE, 1e-6), turn: front },
    { at: CHROMATIN_POSITION, turn: front },
    { at: CHROMATIN_POSITION, turn: facing(beadSide, helixUp) },
    { at: target, turn: facing(HELIX_SIDE, helixUp) },
    { at: target, turn: facing(down, x) },
  ]
}

export type View = { viewHeight: number; pixelsPerMetre: number; centreX: number }

/**
 * All scenes share one space, measured in metres with double precision. Before drawing, everything is
 * moved so that the point we look at is the origin and scaled so that the camera is one unit away.
 * That keeps the numbers the graphics card sees small, from two metres down to a tenth of a nanometre.
 */
export class Flight {
  private renderer: THREE.WebGLRenderer
  private world = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(FOV, 1, 0.02, 80)
  private studio: Studio
  private picture: Picture
  private scenes: Scene[]
  private stops = cameraStops()
  private width = 1
  private height = 1
  /** Share of full sharpness; drops on graphics cards that cannot keep up. */
  private sharpness = 1
  private lastFrame = 0
  private slowFrames = 0

  /** On a narrow screen the text takes the lower part; this much is left for the model, in pixels. */
  private free = 1

  constructor(readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas })
    this.scenes = [body(), marrow(), cell(), nucleus(), chromatin(), nucleosome(), helix(), basePair()]
    for (const scene of this.scenes) for (const layer of scene.layers) this.world.add(layer.object)
    this.studio = new Studio(this.renderer, this.world)
    this.picture = new Picture(this.renderer)
  }

  resize(width: number, height: number, free = height) {
    this.width = width
    this.height = height
    this.free = free
    const ratio = Math.min(window.devicePixelRatio, PHONE ? 1.5 : 2) * this.sharpness
    this.renderer.setPixelRatio(ratio)
    this.renderer.setSize(width, height, false)
    this.picture.resize(width * ratio, height * ratio)
  }

  /** Whether anything moves by itself here: the marrow, the cell and its nucleus. */
  alive(place: number) {
    return place > 0.4 && place < 3.9
  }

  /** Call for every frame of a running animation, with the time in milliseconds. */
  tick(now: number) {
    const took = now - this.lastFrame
    this.lastFrame = now
    // A long gap means the page was hidden or at rest.
    if (took > 400) return
    air.time.value += took / 1000
    this.slowFrames = took > 30 ? this.slowFrames + 1 : Math.max(0, this.slowFrames - 1)
    if (this.slowFrames < 30 || this.sharpness < 0.5) return
    this.slowFrames = 0
    this.sharpness *= 0.8
    this.resize(this.width, this.height, this.free)
  }

  /** With `alone`, there is no text beside the model and it sits in the middle. */
  draw(place: number, alone = false): View {
    const i = Math.min(Math.floor(place), this.stops.length - 2)
    const t = place - i
    const [a, b] = [this.stops[i], this.stops[i + 1]]
    const [viewA, viewB] = [STOPS[i].view, STOPS[i + 1].view]
    const nominal = viewA * (viewB / viewA) ** t

    // Drift towards the next target in step with the zoom, so it stays put on screen while we approach.
    const left = (nominal - viewB) / (viewA - viewB)
    const target = b.at.clone().lerp(a.at, left)
    // On a narrow screen, stand further back so the same things fit across.
    const aspect = this.width / this.height
    const narrow = aspect < 1.15
    const across = 1.3 + (Math.max(1, 0.95 / aspect) - 1) * smooth(0, 1, place)
    const standBack = narrow ? Math.max(across, (1.04 * this.height) / this.free) : 1
    const viewHeight = nominal * standBack
    const distance = viewHeight / (2 * HALF)

    let dissolving = 0
    for (const scene of this.scenes) {
      for (const { object, opacity, appear, vanish } of scene.layers) {
        opacity.value = (appear ? 1 - smooth(appear[1], appear[0], nominal) : 1) * (vanish ? smooth(vanish[1], vanish[0], nominal) : 1)
        object.visible = opacity.value > 0.002
        if (!object.visible) continue
        dissolving = Math.max(dissolving, 4 * opacity.value * (1 - opacity.value))
        object.position.copy(scene.position).sub(target).divideScalar(distance)
        object.scale.setScalar(scene.unit / distance)
      }
    }

    const { camera } = this
    camera.quaternion.slerpQuaternions(a.turn, b.turn, t)
    camera.position.set(0, 0, 1).applyQuaternion(camera.quaternion)
    camera.aspect = aspect
    // The text sits on the left (or below on a phone), so the subject moves the other way.
    const shiftX = narrow || alone ? 0 : -this.width * 0.17
    const shiftY = narrow ? (this.height - this.free) / 2 : 0
    camera.setViewOffset(this.width, this.height, shiftX, shiftY, this.width, this.height)
    air.breath.value = smooth(4e-6, 12e-6, nominal)
    const centre: [number, number] = [(-2 * shiftX) / this.width, (2 * shiftY) / this.height]
    const { shading, glow } = this.studio.set(place, camera.quaternion, centre, aspect)
    // Half-dissolved things are full of holes, which contact shading would take for creases.
    this.picture.draw(this.world, camera, shading * (1 - 0.6 * dissolving), glow)
    return { viewHeight: (viewHeight * (narrow ? this.free : this.height)) / this.height, pixelsPerMetre: this.height / viewHeight, centreX: this.width / 2 - shiftX }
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
