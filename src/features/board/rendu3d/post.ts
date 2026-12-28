import * as THREE from 'three';
import type { Look } from './look.ts';

/**
 * LES PASSES D'APRÈS LE RENDU (ADR 0052) : halo des lumières fortes, rais de
 * lumière dans l'eau, puis tonnage et étalonnage.
 *
 * Écrites ici plutôt que prises aux exemples de three.js (`EffectComposer`,
 * `UnrealBloomPass`…) : celles-là pesaient à elles seules ce qu'il restait au
 * budget de l'application, et la vue 3D est chargée sur des téléphones.
 *
 * 1. La scène est rendue en flottants (HDR), multiéchantillonnée, avec sa
 *    profondeur.
 * 2. HALO : ce qui dépasse un seuil (reflets du soleil, plafonniers,
 *    caustiques) descend une chaîne d'images divisées par deux, puis remonte
 *    en s'additionnant — un flou large pour presque rien.
 * 3. LUMIÈRE VOLUMÉTRIQUE, à demi-résolution : pour chaque pixel, on marche
 *    le long du rayon de vue DANS le volume d'eau, et chaque pas recueille la
 *    lumière qui lui arrive de la surface, modulée par le même genre de motif
 *    que les caustiques. Les points alignés sur un rayon de soleil partagent
 *    leur point d'entrée : ce sont les rais.
 * 4. COMPOSITION à l'écran : scène + halo + rais, tonnage ACES (le même que
 *    sans effets), étalonnage (`look.ts`), sRGB, et un tramage contre les
 *    paliers du dégradé sous l'eau.
 */

const FULLSCREEN_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const PREFILTER = /* glsl */ `
  uniform sampler2D tInput;
  uniform vec2 uTexel;
  uniform float uThreshold;
  varying vec2 vUv;
  void main() {
    vec3 c = texture2D(tInput, vUv + uTexel * vec2(-0.5, -0.5)).rgb
      + texture2D(tInput, vUv + uTexel * vec2(0.5, -0.5)).rgb
      + texture2D(tInput, vUv + uTexel * vec2(-0.5, 0.5)).rgb
      + texture2D(tInput, vUv + uTexel * vec2(0.5, 0.5)).rgb;
    c *= 0.25;
    float bright = max(c.r, max(c.g, c.b));
    float knee = uThreshold * 0.5;
    float soft = clamp(bright - uThreshold + knee, 0.0, 2.0 * knee);
    soft = soft * soft / (4.0 * knee + 1e-4);
    float keep = max(soft, bright - uThreshold) / max(bright, 1e-4);
    gl_FragColor = vec4(min(c * keep, vec3(32.0)), 1.0);
  }
`;

/** Kawase double, descente : le centre et ses quatre diagonales. */
const DOWN = /* glsl */ `
  uniform sampler2D tInput;
  uniform vec2 uTexel;
  varying vec2 vUv;
  void main() {
    vec3 c = texture2D(tInput, vUv).rgb * 4.0;
    c += texture2D(tInput, vUv + uTexel * vec2(-1.0, -1.0)).rgb;
    c += texture2D(tInput, vUv + uTexel * vec2(1.0, -1.0)).rgb;
    c += texture2D(tInput, vUv + uTexel * vec2(-1.0, 1.0)).rgb;
    c += texture2D(tInput, vUv + uTexel * vec2(1.0, 1.0)).rgb;
    gl_FragColor = vec4(c / 8.0, 1.0);
  }
`;

/** Kawase double, remontée : huit lectures en couronne. */
const UP = /* glsl */ `
  uniform sampler2D tInput;
  uniform vec2 uTexel;
  varying vec2 vUv;
  void main() {
    vec2 o = uTexel;
    vec3 c = texture2D(tInput, vUv + vec2(-2.0 * o.x, 0.0)).rgb;
    c += texture2D(tInput, vUv + vec2(2.0 * o.x, 0.0)).rgb;
    c += texture2D(tInput, vUv + vec2(0.0, -2.0 * o.y)).rgb;
    c += texture2D(tInput, vUv + vec2(0.0, 2.0 * o.y)).rgb;
    c += texture2D(tInput, vUv + vec2(-o.x, -o.y)).rgb * 2.0;
    c += texture2D(tInput, vUv + vec2(o.x, -o.y)).rgb * 2.0;
    c += texture2D(tInput, vUv + vec2(-o.x, o.y)).rgb * 2.0;
    c += texture2D(tInput, vUv + vec2(o.x, o.y)).rgb * 2.0;
    gl_FragColor = vec4(c / 12.0, 1.0);
  }
`;

const VOLUMETRIC = /* glsl */ `
  uniform sampler2D tDepth;
  uniform mat4 uProjectionInverse;
  uniform mat4 uCameraWorld;
  uniform vec3 uCameraPosition;
  uniform float uSurface;
  uniform vec2 uHalf;
  uniform vec3 uLight;
  uniform float uTime;
  uniform float uIntensity;
  uniform vec3 uColor;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }
  // Le motif de la houle vu d'en dessous : des taches claires qui dérivent.
  float shafts(vec2 p) {
    float n = noise(p * 0.9 + vec2(uTime * 0.11, uTime * 0.05)) * 0.6
      + noise(p * 2.1 - vec2(uTime * 0.07, uTime * 0.13)) * 0.4;
    float s = smoothstep(0.5, 0.95, n);
    return s * s;
  }

  void main() {
    float depth = texture2D(tDepth, vUv).x;
    vec4 view = uProjectionInverse * vec4(vUv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
    view /= view.w;
    vec3 hit = (uCameraWorld * view).xyz;
    vec3 ro = uCameraPosition;
    vec3 rd = hit - ro;
    float far = length(rd);
    rd /= far;
    rd += vec3(1e-5);

    // Le volume d'eau : une boîte du fond à la surface, aux bords du bassin.
    vec3 lo = vec3(-uHalf.x, 0.0, -uHalf.y);
    vec3 hi = vec3(uHalf.x, uSurface, uHalf.y);
    vec3 t0 = (lo - ro) / rd;
    vec3 t1 = (hi - ro) / rd;
    vec3 tmin = min(t0, t1);
    vec3 tmax = max(t0, t1);
    float enter = max(max(tmin.x, tmin.y), max(tmin.z, 0.0));
    float leave = min(min(tmax.x, tmax.y), min(tmax.z, far));
    if (leave <= enter) {
      gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
      return;
    }

    const int STEPS = 20;
    float stepLength = (leave - enter) / float(STEPS);
    float jitter = hash(gl_FragCoord.xy + fract(uTime * 7.0));
    // Henyey-Greenstein : l'eau diffuse surtout vers l'avant — les rais
    // s'allument quand on regarde vers la lumière.
    float g = 0.55;
    float cosTheta = dot(uLight, -rd);
    float phase = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * cosTheta, 1.5);
    float light = 0.0;
    for (int i = 0; i < STEPS; i++) {
      float t = enter + (float(i) + jitter) * stepLength;
      vec3 x = ro + rd * t;
      float travelled = (uSurface - x.y) / max(-uLight.y, 0.2);
      vec2 entry = x.xz - uLight.xz * travelled;
      light += shafts(entry) * exp(-0.14 * travelled) * exp(-0.06 * t);
    }
    light *= stepLength * phase * 0.08 * uIntensity;
    gl_FragColor = vec4(uColor * light, 1.0);
  }
`;

const COMPOSITE = /* glsl */ `
  uniform sampler2D tScene;
  uniform sampler2D tBloom;
  uniform sampler2D tVolume;
  uniform vec2 uVolumeTexel;
  uniform float uBloom;
  uniform vec3 uTint;
  uniform vec3 uLift;
  uniform float uGamma;
  uniform float uGain;
  uniform float uSaturation;
  uniform float uContrast;
  uniform float uVignette;
  varying vec2 vUv;

  // Le tonnage ACES de three.js, celui de la vue sans effets.
  vec3 rrtOdt(vec3 v) {
    vec3 a = v * (v + 0.0245786) - 0.000090537;
    vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;
    return a / b;
  }
  vec3 aces(vec3 color) {
    const mat3 inputMat = mat3(
      vec3(0.59719, 0.07600, 0.02840),
      vec3(0.35458, 0.90834, 0.13383),
      vec3(0.04823, 0.01566, 0.83777)
    );
    const mat3 outputMat = mat3(
      vec3(1.60475, -0.10208, -0.00327),
      vec3(-0.53108, 1.10813, -0.07276),
      vec3(-0.07367, -0.00605, 1.07602)
    );
    color *= 1.0 / 0.6;
    color = outputMat * rrtOdt(inputMat * color);
    return clamp(color, 0.0, 1.0);
  }
  vec3 toDisplay(vec3 c) {
    return mix(
      c * 12.92,
      1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055,
      step(vec3(0.0031308), c)
    );
  }

  void main() {
    vec3 hdr = texture2D(tScene, vUv).rgb;
    hdr += texture2D(tBloom, vUv).rgb * uBloom;
    vec2 o = uVolumeTexel * 0.75;
    hdr += 0.25 * (
      texture2D(tVolume, vUv + vec2(-o.x, -o.y)).rgb
      + texture2D(tVolume, vUv + vec2(o.x, -o.y)).rgb
      + texture2D(tVolume, vUv + vec2(-o.x, o.y)).rgb
      + texture2D(tVolume, vUv + vec2(o.x, o.y)).rgb
    );

    vec3 c = aces(hdr) * uTint;
    c = c * uGain + uLift * (1.0 - c);
    c = pow(max(c, 0.0), vec3(1.0 / uGamma));
    float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = mix(vec3(luma), c, uSaturation);
    c = (c - 0.5) * uContrast + 0.5;
    vec2 d = vUv - 0.5;
    c *= 1.0 - uVignette * dot(d, d) * 1.6;
    c = toDisplay(clamp(c, 0.0, 1.0));
    float dither = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
    gl_FragColor = vec4(c + (dither - 0.5) / 255.0, 1.0);
  }
`;

const BLOOM_LEVELS = 5;

/** L'indice de l'eau : la lumière y entre plus verticale qu'elle n'arrive. */
const WATER_INDEX = 1.33;

/**
 * LA DIRECTION DE LA LUMIÈRE DANS L'EAU, réfractée à la surface (Snell) :
 * `toSun` va de la scène vers le soleil. Les rais sont toujours plus
 * verticaux que le soleil n'est haut — un soleil rasant donne des rais à
 * 48,6° au plus de la verticale.
 */
export function lightInWater(toSun: THREE.Vector3): THREE.Vector3 {
  const d = toSun.clone().normalize().negate();
  const eta = 1 / WATER_INDEX;
  const cosI = -d.y;
  const k = 1 - eta * eta * (1 - cosI * cosI);
  return d
    .multiplyScalar(eta)
    .add(new THREE.Vector3(0, 1, 0).multiplyScalar(eta * cosI - Math.sqrt(k)))
    .normalize();
}

/** Ce que la scène dit à chaque trame. */
export interface PostFrame {
  look: Look;
  surfaceY: number;
  /** Demi-longueur et demi-largeur du bassin. */
  half: THREE.Vector2;
  /** La direction où va la lumière DANS l'eau (vers le bas), normée. */
  light: THREE.Vector3;
  time: number;
}

function pass(
  fragmentShader: string,
  uniforms: Record<string, THREE.IUniform>
) {
  return new THREE.ShaderMaterial({
    vertexShader: FULLSCREEN_VERTEX,
    fragmentShader,
    uniforms,
    depthTest: false,
    depthWrite: false,
  });
}

function target(samples = 0, depth = false) {
  const t = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    samples,
    depthBuffer: depth,
  });
  if (depth) t.depthTexture = new THREE.DepthTexture(1, 1);
  return t;
}

export class PostEffects {
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly triangle: THREE.Mesh;
  private readonly scene = target(4, true);
  private readonly mips = Array.from({ length: BLOOM_LEVELS }, () => target());
  private readonly volume = target();
  private readonly prefilter = pass(PREFILTER, {
    tInput: { value: null },
    uTexel: { value: new THREE.Vector2() },
    uThreshold: { value: 1.1 },
  });
  private readonly down = pass(DOWN, {
    tInput: { value: null },
    uTexel: { value: new THREE.Vector2() },
  });
  private readonly up = pass(UP, {
    tInput: { value: null },
    uTexel: { value: new THREE.Vector2() },
  });
  private readonly volumetric = pass(VOLUMETRIC, {
    tDepth: { value: null },
    uProjectionInverse: { value: new THREE.Matrix4() },
    uCameraWorld: { value: new THREE.Matrix4() },
    uCameraPosition: { value: new THREE.Vector3() },
    uSurface: { value: 2 },
    uHalf: { value: new THREE.Vector2() },
    uLight: { value: new THREE.Vector3(0, -1, 0) },
    uTime: { value: 0 },
    uIntensity: { value: 1 },
    uColor: { value: new THREE.Color() },
  });
  private readonly composite = pass(COMPOSITE, {
    tScene: { value: null },
    tBloom: { value: null },
    tVolume: { value: null },
    uVolumeTexel: { value: new THREE.Vector2() },
    uBloom: { value: 0.3 },
    uTint: { value: new THREE.Vector3(1, 1, 1) },
    uLift: { value: new THREE.Vector3() },
    uGamma: { value: 1 },
    uGain: { value: 1 },
    uSaturation: { value: 1 },
    uContrast: { value: 1 },
    uVignette: { value: 0 },
  });

  /** `shafts` : la couleur des rais, un jeton du design. */
  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    shafts: string
  ) {
    (this.volumetric.uniforms.uColor!.value as THREE.Color).set(shafts);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)
    );
    geometry.setAttribute(
      'uv',
      new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)
    );
    this.triangle = new THREE.Mesh(geometry, this.composite);
    this.triangle.frustumCulled = false;
    this.up.blending = THREE.AdditiveBlending;
  }

  /** En pixels de l'image, rapport de pixels compris. */
  setSize(width: number, height: number): void {
    const w = Math.max(1, Math.round(width));
    const h = Math.max(1, Math.round(height));
    this.scene.setSize(w, h);
    let mw = w;
    let mh = h;
    for (const mip of this.mips) {
      mw = Math.max(1, Math.round(mw / 2));
      mh = Math.max(1, Math.round(mh / 2));
      mip.setSize(mw, mh);
    }
    this.volume.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1));
  }

  private draw(
    material: THREE.ShaderMaterial,
    output: THREE.WebGLRenderTarget | null
  ): void {
    this.triangle.material = material;
    this.renderer.setRenderTarget(output);
    this.renderer.render(this.triangle, this.camera);
  }

  render(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    frame: PostFrame
  ): void {
    const renderer = this.renderer;
    const autoClear = renderer.autoClear;
    renderer.setRenderTarget(this.scene);
    renderer.render(scene, camera);
    renderer.autoClear = false;

    // Halo : seuil, descente, puis remontée additive.
    const first = this.mips[0]!;
    this.prefilter.uniforms.tInput!.value = this.scene.texture;
    (this.prefilter.uniforms.uTexel!.value as THREE.Vector2).set(
      1 / this.scene.width,
      1 / this.scene.height
    );
    this.draw(this.prefilter, first);
    for (let i = 1; i < this.mips.length; i++) {
      const from = this.mips[i - 1]!;
      this.down.uniforms.tInput!.value = from.texture;
      (this.down.uniforms.uTexel!.value as THREE.Vector2).set(
        0.5 / from.width,
        0.5 / from.height
      );
      this.draw(this.down, this.mips[i]!);
    }
    for (let i = this.mips.length - 1; i > 0; i--) {
      const from = this.mips[i]!;
      this.up.uniforms.tInput!.value = from.texture;
      (this.up.uniforms.uTexel!.value as THREE.Vector2).set(
        0.5 / from.width,
        0.5 / from.height
      );
      this.draw(this.up, this.mips[i - 1]!);
    }

    // Rais de lumière.
    const v = this.volumetric.uniforms;
    v.tDepth!.value = this.scene.depthTexture;
    (v.uProjectionInverse!.value as THREE.Matrix4).copy(
      camera.projectionMatrixInverse
    );
    (v.uCameraWorld!.value as THREE.Matrix4).copy(camera.matrixWorld);
    (v.uCameraPosition!.value as THREE.Vector3).setFromMatrixPosition(
      camera.matrixWorld
    );
    v.uSurface!.value = frame.surfaceY;
    (v.uHalf!.value as THREE.Vector2).copy(frame.half);
    (v.uLight!.value as THREE.Vector3).copy(frame.light);
    v.uTime!.value = frame.time;
    v.uIntensity!.value = frame.look.shafts;
    this.draw(this.volumetric, this.volume);

    // Composition, tonnage, étalonnage.
    const c = this.composite.uniforms;
    const look = frame.look;
    c.tScene!.value = this.scene.texture;
    c.tBloom!.value = first.texture;
    c.tVolume!.value = this.volume.texture;
    (c.uVolumeTexel!.value as THREE.Vector2).set(
      1 / this.volume.width,
      1 / this.volume.height
    );
    c.uBloom!.value = look.bloom;
    (c.uTint!.value as THREE.Vector3).set(...look.tint);
    (c.uLift!.value as THREE.Vector3).set(...look.lift);
    c.uGamma!.value = look.gamma;
    c.uGain!.value = look.gain;
    c.uSaturation!.value = look.saturation;
    c.uContrast!.value = look.contrast;
    c.uVignette!.value = look.vignette;
    this.draw(this.composite, null);

    renderer.autoClear = autoClear;
  }

  dispose(): void {
    this.scene.depthTexture?.dispose();
    this.scene.dispose();
    for (const mip of this.mips) mip.dispose();
    this.volume.dispose();
    this.triangle.geometry.dispose();
    for (const m of [
      this.prefilter,
      this.down,
      this.up,
      this.volumetric,
      this.composite,
    ])
      m.dispose();
  }
}
