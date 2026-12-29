import * as THREE from 'three'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { PHONE } from '../device'

const vertexShader = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }'
const pass = (uniforms: Record<string, THREE.IUniform>, fragmentShader: string) =>
  new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader: `varying vec2 vUv;\n${fragmentShader}`, depthTest: false, depthWrite: false })

/** Contact shading: how much of the space around each point is filled by its neighbours. */
const SHADE = `
  uniform sampler2D tDepth;
  uniform mat4 uProjection, uUnproject;
  uniform vec2 uPixel;
  const float R = 0.05;
  vec3 at(vec2 uv) {
    vec4 p = uUnproject * vec4(vec3(uv, texture2D(tDepth, uv).r) * 2.0 - 1.0, 1.0);
    return p.xyz / p.w;
  }
  void main() {
    if (texture2D(tDepth, vUv).r >= 1.0) { gl_FragColor = vec4(1.0, 100.0, 0.0, 1.0); return; }
    vec3 p = at(vUv);
    vec3 l = p - at(vUv - vec2(uPixel.x, 0.0)), r = at(vUv + vec2(uPixel.x, 0.0)) - p;
    vec3 d = p - at(vUv - vec2(0.0, uPixel.y)), u = at(vUv + vec2(0.0, uPixel.y)) - p;
    vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(d.z) < abs(u.z) ? d : u));
    vec2 reach = min(vec2(0.12), 0.5 * R * vec2(uProjection[0][0], uProjection[1][1]) / -p.z);
    float turn = 6.2832 * fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
    float sum = 0.0;
    for (int i = 0; i < 14; i++) {
      float far = (float(i) + 0.5) / 14.0, a = turn + float(i) * 2.39996;
      vec3 v = at(vUv + vec2(cos(a), sin(a)) * reach * far) - p;
      float vv = dot(v, v), f = max(0.0, 1.0 - vv / (R * R));
      sum += f * f * f * max(0.0, dot(v, n) - 0.0012) / (vv + 1e-5) * R;
    }
    gl_FragColor = vec4(max(0.0, 1.0 - sum * 1.5 / 14.0), -p.z, 0.0, 1.0);
  }`

const SMOOTH = `
  uniform sampler2D tShade;
  uniform vec2 uStep;
  void main() {
    vec2 here = texture2D(tShade, vUv).rg;
    float sum = here.r, weight = 1.0;
    for (int i = -4; i <= 4; i++) {
      if (i == 0) continue;
      vec2 s = texture2D(tShade, vUv + uStep * float(i)).rg;
      float w = exp(-float(i * i) * 0.09) * max(0.0, 1.0 - abs(s.g - here.g) * 40.0);
      sum += s.r * w;
      weight += w;
    }
    gl_FragColor = vec4(sum / weight, here.g, 0.0, 1.0);
  }`

const COMBINE = `
  uniform sampler2D tScene, tShade;
  uniform float uShade;
  void main() {
    gl_FragColor = vec4(texture2D(tScene, vUv).rgb * mix(1.0, texture2D(tShade, vUv).r, uShade), 1.0);
  }`

/** Film-like roll-off of the bright parts, and a trace of noise so the dark glow shows no bands. */
const DEVELOP = `
  uniform sampler2D tScene;
  void main() {
    gl_FragColor = vec4(texture2D(tScene, vUv).rgb, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
  }`

/** Turns the scene into the final picture: contact shading, glow around bright edges, film-like colour. */
export class Picture {
  private scene: THREE.WebGLRenderTarget
  private lit = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false })
  private shadeA = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false })
  private shadeB = this.shadeA.clone()
  private bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0, 0.7, 0.62)
  private quad = new FullScreenQuad()
  private shade
  private smooth
  private combine
  private develop

  constructor(private renderer: THREE.WebGLRenderer) {
    this.scene = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      samples: 4,
      depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType),
    })
    this.shade = pass(
      {
        tDepth: { value: this.scene.depthTexture },
        uProjection: { value: new THREE.Matrix4() },
        uUnproject: { value: new THREE.Matrix4() },
        uPixel: { value: new THREE.Vector2() },
      },
      SHADE,
    )
    this.smooth = pass({ tShade: { value: null }, uStep: { value: new THREE.Vector2() } }, SMOOTH)
    this.combine = pass({ tScene: { value: this.scene.texture }, tShade: { value: this.shadeA.texture }, uShade: { value: 0 } }, COMBINE)
    this.develop = pass({ tScene: { value: this.lit.texture } }, DEVELOP)
    // Neutral, so the four DNA letters keep the colours the text names.
    renderer.toneMapping = THREE.NeutralToneMapping
  }

  /** Size in real pixels. */
  resize(width: number, height: number) {
    const [w, h] = [Math.max(1, Math.round(width)), Math.max(1, Math.round(height))]
    this.scene.setSize(w, h)
    this.lit.setSize(w, h)
    this.bloom.setSize(w, h)
    const [hw, hh] = [Math.ceil(w / 2), Math.ceil(h / 2)]
    this.shadeA.setSize(hw, hh)
    this.shadeB.setSize(hw, hh)
    this.shade.uniforms.uPixel.value.set(1 / w, 1 / h)
  }

  private run(material: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) {
    this.quad.material = material
    this.renderer.setRenderTarget(target)
    this.quad.render(this.renderer)
  }

  draw(world: THREE.Scene, camera: THREE.PerspectiveCamera, shading: number, glow: number) {
    this.renderer.setRenderTarget(this.scene)
    this.renderer.render(world, camera)
    if (PHONE) {
      // Straight from the scene to the screen: no contact shading and no glow.
      this.develop.uniforms.tScene.value = this.scene.texture
      this.run(this.develop, null)
      return
    }
    if (shading > 0.01) {
      this.shade.uniforms.uProjection.value.copy(camera.projectionMatrix)
      this.shade.uniforms.uUnproject.value.copy(camera.projectionMatrixInverse)
      this.run(this.shade, this.shadeA)
      const { tShade, uStep } = this.smooth.uniforms
      tShade.value = this.shadeA.texture
      uStep.value.set(1 / this.shadeA.width, 0)
      this.run(this.smooth, this.shadeB)
      tShade.value = this.shadeB.texture
      uStep.value.set(0, 1 / this.shadeA.height)
      this.run(this.smooth, this.shadeA)
    }
    this.combine.uniforms.uShade.value = shading > 0.01 ? shading : 0
    this.run(this.combine, this.lit)
    if (glow > 0.01) {
      this.bloom.strength = glow
      this.bloom.render(this.renderer, this.lit, this.lit, 0, false)
    }
    this.run(this.develop, null)
  }

  dispose() {
    this.scene.depthTexture?.dispose()
    for (const target of [this.scene, this.lit, this.shadeA, this.shadeB]) target.dispose()
    for (const material of [this.shade, this.smooth, this.combine, this.develop]) material.dispose()
    this.bloom.dispose()
    this.quad.dispose()
  }
}
