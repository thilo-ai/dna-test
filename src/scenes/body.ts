import * as THREE from 'three'
import { BODY as B } from '../sizes'
import { Builder, type Scene } from './kit'

const SKIN = '#c4866a'
const BONE = '#e6d9b8'
const v = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z)

/** Where the journey enters the hip bone, in metres from the floor between the feet. */
export const MARROW_SITE = v(0.1, 1.0, 0.0)

export function body(): Scene {
  const skin = new Builder()
  const headHalf = (B.stature - B.neckHeight) / 2 + 0.005
  skin.ball(v(0, B.stature - headHalf, 0.015), [B.headBreadth / 2, headHalf, B.headLength / 2], SKIN, 'fineBall')
  skin.taper(v(0, B.shoulderHeight - 0.01), v(0, B.neckHeight + 0.06, 0.005), B.neckRadius, B.neckRadius * 0.92, SKIN)

  const chest = v(0, 1.29)
  const waist = v(0, B.iliacCrestHeight + 0.02)
  const hip = v(0, B.crotchHeight + 0.04)
  const chestHalf = B.chestBreadth / 2
  skin.taper(chest, v(0, B.sternumHeight), chestHalf, B.shoulderBreadth * 0.36, SKIN, 0.8)
  skin.taper(waist, chest, chestHalf * 1.02, chestHalf, SKIN, B.chestDepth / B.chestBreadth)
  skin.taper(hip, waist, B.hipBreadth / 2, chestHalf * 1.02, SKIN, B.waistDepth / B.hipBreadth)
  skin.ball(hip, [B.hipBreadth / 2, 0.07, B.waistDepth / 2], SKIN, 'fineBall')
  skin.ball(v(0, B.sternumHeight), [B.shoulderBreadth * 0.36, 0.035, 0.11], SKIN, 'fineBall')

  for (const s of [-1, 1]) {
    const shoulder = v(s * (B.shoulderBreadth / 2 - 0.01), B.shoulderHeight - B.upperArmRadius)
    const elbow = shoulder.clone().add(v(s * 0.2, -1, 0).setLength(B.upperArm - B.upperArmRadius))
    const wrist = elbow.clone().add(v(s * 0.12, -1, 0.12).setLength(B.forearm))
    const handMiddle = wrist.clone().add(v(s * 0.06, -1, 0.1).setLength(B.hand / 2))
    skin.ball(shoulder, B.upperArmRadius * 1.08, SKIN, 'fineBall')
    skin.taper(shoulder, elbow, B.upperArmRadius, B.forearmRadius * 0.92, SKIN)
    skin.ball(elbow, B.forearmRadius * 0.94, SKIN, 'fineBall')
    skin.taper(elbow, wrist, B.forearmRadius * 0.94, B.wristRadius, SKIN)
    skin.ball(handMiddle, [0.018, B.hand / 2, B.handBreadth / 2], SKIN, 'fineBall')

    const thigh = v(s * 0.088, B.crotchHeight + 0.03)
    const knee = v(s * 0.1, B.kneeHeight)
    const ankle = v(s * 0.105, B.ankleHeight)
    const calf = v(s * 0.102, B.kneeHeight - 0.13, -0.008)
    skin.taper(knee, thigh, B.calfRadius * 0.96, B.thighRadius * 0.94, SKIN)
    skin.ball(knee, B.calfRadius * 0.96, SKIN, 'fineBall')
    skin.taper(calf, knee, B.calfRadius, B.calfRadius * 0.94, SKIN)
    skin.taper(ankle, calf, B.ankleRadius, B.calfRadius, SKIN)
    skin.ball(v(s * 0.115, 0.036, 0.055), [B.footBreadth / 2, 0.036, B.footLength / 2], SKIN, 'fineBall')
  }

  const bones = new Builder()
  const wing = (s: number) => new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.12, s * 0.35, s * -0.3))
  for (const s of [-1, 1]) {
    bones.box(v(s * MARROW_SITE.x, 0.995, 0), [0.075, 0.13, 0.024], BONE, wing(s))
    bones.tube(v(s * 0.095, 0.94, 0.005), v(s * 0.05, 0.875, 0.035), 0.013, BONE)
    bones.tube(v(s * 0.05, 0.875, 0.035), v(s * 0.004, 0.9, 0.05), 0.011, BONE)
    bones.ball(v(s * 0.095, 0.925, 0), 0.025, BONE)
    bones.tube(v(s * 0.095, 0.925, 0), v(s * 0.1, B.kneeHeight + 0.02, 0), 0.014, BONE)
  }
  bones.box(v(0, 0.985, -0.045), [0.1, 0.1, 0.035], BONE)
  for (let i = 0; i < 12; i++) bones.box(v(0, 1.06 + i * 0.034, -0.045), [0.044, 0.026, 0.034], BONE)

  return {
    unit: 1,
    position: v(0, 0),
    layers: [skin.layer({ vanish: [0.95, 0.4] }), bones.layer({ vanish: [0.036, 0.016] })],
  }
}
