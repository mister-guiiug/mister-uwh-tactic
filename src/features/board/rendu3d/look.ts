/**
 * L'ÉTALONNAGE DE LA VUE 3D (ADR 0052) : ce que la dernière passe fait de
 * l'image, une fois l'éclairage tonné (ACES, comme sans effets).
 *
 * Deux réglages, et un fondu entre eux quand la caméra passe la surface :
 * au-dessus, une image à peine plus contrastée, sans dominante — le bleu de
 * l'eau doit rester celui du tableau ; dessous, une dominante sarcelle, des
 * couleurs moins saturées et un vignettage plus fort, comme un masque de
 * plongée. Un e2e photographie la tribune et y compte le bleu de l'eau et le
 * rouge des arbitres : l'étalonnage d'au-dessus ne doit déplacer ni l'un ni
 * l'autre.
 */
export interface Look {
  /** Balance des blancs : un gain par canal. */
  tint: readonly [number, number, number];
  /** Relève les noirs, par canal. */
  lift: readonly [number, number, number];
  gamma: number;
  gain: number;
  saturation: number;
  contrast: number;
  /** 0 : aucun ; 1 : les coins assombris de 80 %. */
  vignette: number;
  /** Le halo des lumières fortes, ajouté avant le tonnage. */
  bloom: number;
  /** Les rais de lumière dans l'eau. */
  shafts: number;
}

export const LOOK_ABOVE: Look = {
  tint: [1, 1, 1.01],
  lift: [0, 0.004, 0.008],
  gamma: 1,
  gain: 1,
  saturation: 1.06,
  contrast: 1.04,
  vignette: 0.22,
  bloom: 0.32,
  shafts: 0.35,
};

export const LOOK_BELOW: Look = {
  tint: [0.86, 1, 1.06],
  lift: [0, 0.006, 0.012],
  gamma: 1,
  gain: 0.94,
  saturation: 0.95,
  contrast: 1.12,
  vignette: 0.5,
  bloom: 0.4,
  shafts: 0.6,
};

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

const mix3 = (
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number
): [number, number, number] => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
  mix(a[2], b[2], t),
];

/** Le réglage à `t` entre `a` (0) et `b` (1), `t` borné. */
export function blendLook(a: Look, b: Look, t: number): Look {
  const k = Math.min(1, Math.max(0, t));
  return {
    tint: mix3(a.tint, b.tint, k),
    lift: mix3(a.lift, b.lift, k),
    gamma: mix(a.gamma, b.gamma, k),
    gain: mix(a.gain, b.gain, k),
    saturation: mix(a.saturation, b.saturation, k),
    contrast: mix(a.contrast, b.contrast, k),
    vignette: mix(a.vignette, b.vignette, k),
    bloom: mix(a.bloom, b.bloom, k),
    shafts: mix(a.shafts, b.shafts, k),
  };
}

/**
 * COMBIEN LA CAMÉRA EST SOUS L'EAU : 0 au-dessus, 1 dessous, et un fondu sur
 * `band` mètres de part et d'autre de la surface — la vue « immersion » y
 * passe en descendant, et un saut d'étalonnage d'une image à l'autre se
 * verrait.
 */
export function underwaterness(
  cameraY: number,
  surfaceY: number,
  band = 0.12
): number {
  const t = (surfaceY + band - cameraY) / (2 * band);
  const k = Math.min(1, Math.max(0, t));
  return k * k * (3 - 2 * k);
}
