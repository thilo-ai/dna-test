import * as THREE from 'three'
import { basePair } from '../scenes/basePair'
import { body, MARROW_SITE } from '../scenes/body'
import { cell, NUCLEUS_CENTRE } from '../scenes/cell'
import { chromatin, helix, nucleosome } from '../scenes/chromatin'
import { BEADS, HELIX_SIDE, MIDDLE, TARGET } from '../scenes/dna'
import type { Scene } from '../scenes/kit'
import { marrow } from '../scenes/marrow'
import { CHROMATIN_POSITION, nucleus } from '../scenes/nucleus'
import { STOPS } from './stops'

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
  const target = CHROMATIN_POSITION.clone().addScaledVector(TARGET.origin, 1e-9)

  const face = middle.axis.clone().multiplyScalar(Math.sign(middle.axis.dot(HELIX_SIDE)) || 1)
  const beadSide = face.multiplyScalar(1.1).add(HELIX_SIDE).normalize()
  const along = TARGET.z.clone().multiplyScalar(TARGET.z.y < 0 ? -1 : 1)
  const helixUp = along.clone().applyAxisAngle(HELIX_SIDE, -0.45)
  // For the last stop, look straight down the helix, from the side that needs the smaller turn.
  const down = TARGET.z.clone().multiplyScalar(TARGET.z.dot(helixUp) < 0 ? -1 : 1)

  return [
    { at: new THREE.Vector3(0, 0.9, 0), turn: front },
    { at: MARROW_SITE, turn: front },
    { at: MARROW_SITE, turn: front },
    { at: MARROW_SITE.clone().addScaledVector(NUCLEUS_CENTRE, 1e-6), turn: front },
    { at: CHROMATIN_POSITION, turn: front },
    { at: CHROMATIN_POSITION, turn: facing(beadSide, helixUp) },
    { at: target, turn: facing(HELIX_SIDE, helixUp) },
    { at: target, turn: facing(down, TARGET.x) },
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
  private light = new THREE.DirectionalLight('#ffffff', 2.5)
  private scenes: Scene[]
  private stops = cameraStops()
  private width = 1
  private height = 1

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
    this.renderer.setClearColor('#0b0d10')
    this.scenes = [body(), marrow(), cell(), nucleus(), chromatin(), nucleosome(), helix(), basePair()]
    for (const scene of this.scenes) for (const layer of scene.layers) this.world.add(layer.object)
    this.world.add(new THREE.HemisphereLight('#ffffff', '#59606e', 1.7), this.light, this.light.target)
  }

  resize(width: number, height: number) {
    this.width = width
    this.height = height
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.setSize(width, height, false)
  }

  draw(place: number): View {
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
    const standBack = narrow ? 1 + (Math.max(1, 0.95 / aspect) - 1) * smooth(0, 1, place) + 0.3 : 1
    const viewHeight = nominal * standBack
    const distance = viewHeight / (2 * HALF)

    for (const scene of this.scenes) {
      for (const { object, opacity, appear, vanish } of scene.layers) {
        opacity.value = (appear ? 1 - smooth(appear[1], appear[0], nominal) : 1) * (vanish ? smooth(vanish[1], vanish[0], nominal) : 1)
        object.visible = opacity.value > 0.002
        if (!object.visible) continue
        object.position.copy(scene.position).sub(target).divideScalar(distance)
        object.scale.setScalar(scene.unit / distance)
      }
    }

    const { camera } = this
    camera.quaternion.slerpQuaternions(a.turn, b.turn, t)
    camera.position.set(0, 0, 1).applyQuaternion(camera.quaternion)
    this.light.position.set(-0.5, 0.8, 1).applyQuaternion(camera.quaternion)
    camera.aspect = aspect
    // The text sits on the left (or below on a phone), so the subject moves the other way.
    const shiftX = narrow ? 0 : -this.width * 0.17
    const shiftY = narrow ? this.height * 0.15 : 0
    camera.setViewOffset(this.width, this.height, shiftX, shiftY, this.width, this.height)
    this.renderer.render(this.world, camera)
    return { viewHeight, pixelsPerMetre: this.height / viewHeight, centreX: this.width / 2 - shiftX }
  }

  dispose() {
    this.world.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose()
      if (o instanceof THREE.InstancedMesh) o.dispose()
    })
    this.renderer.dispose()
  }
}
