import * as THREE from 'three'
import { CELL } from '../sizes'
import { MARROW_SITE } from './body'
import { Builder, type Scene } from './kit'

const UM = 1e-6
const um = (metres: number) => metres / UM
const RADIUS = um(CELL.diameter) / 2

/** The nucleus sits off-centre, as it does in this kind of cell. */
export const NUCLEUS_CENTRE = new THREE.Vector3(0.35, -0.2, -0.3)

/** The side cut away points a little up and to the right of the visitor. */
export const CUT_DIRECTION = new THREE.Vector3(0.28, 0.32, 1).normalize()

/** A hollow ball with its front cap removed. */
export function openBall(builder: Builder, centre: THREE.Vector3, radius: number, cut: number, outside: string, inside: string) {
  const layer = builder.layer()
  const geometry = new THREE.SphereGeometry(radius, 96, 64, 0, Math.PI * 2, cut, Math.PI - cut)
  const source = new Builder().ball(centre, 1, outside).layer().object.children[0] as THREE.Mesh
  for (const [side, color] of [[THREE.FrontSide, outside], [THREE.BackSide, inside]] as const) {
    const material = (source.material as THREE.MeshLambertMaterial).clone()
    const compile = (source.material as THREE.MeshLambertMaterial).onBeforeCompile
    material.onBeforeCompile = (shader, renderer) => {
      compile.call(material, shader, renderer)
      shader.uniforms.uFade = layer.opacity
    }
    material.side = side
    material.color.set(color)
    const mesh = new THREE.Mesh(geometry, material)
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), CUT_DIRECTION)
    mesh.position.copy(centre)
    mesh.frustumCulled = false
    layer.object.add(mesh)
  }
  return layer
}

/** A young red blood cell (polychromatic erythroblast): first whole, then cut open. */
export function cell(): Scene {
  const whole = new Builder().ball(new THREE.Vector3(), RADIUS, '#e8433f', 'fineBall')
  const open = openBall(new Builder(), new THREE.Vector3(), RADIUS * 0.995, 1.12, '#e8433f', '#7d2630')
  return {
    unit: UM,
    position: MARROW_SITE.clone(),
    layers: [
      whole.layer({ appear: [0.03, 0.012], vanish: [60e-6, 34e-6] }),
      { ...open, appear: [100e-6, 70e-6], vanish: [6e-6, 3e-6] },
    ],
  }
}
