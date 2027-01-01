import * as THREE from 'three';

/**
 * LE CORPS DES NAGEURS, section par section.
 *
 * Un nageur couché, tête vers +x, dos vers +y, flanc gauche vers +z. Chaque
 * membre est une suite de sections elliptiques le long de son axe : à
 * l'abscisse `x`, une ellipse de demi-largeur `w` (selon z) et de
 * demi-épaisseur `d` (selon y), décalée de `y`. Le maillage relie les
 * sections voisines et ferme les deux bouts.
 *
 * Les capsules d'avant avaient la même épaisseur d'un bout à l'autre : ni
 * épaules, ni taille, ni mollet. Les sections disent la carrure d'un adulte
 * d'environ 1,78 m — épaules de 40 cm, taille de 30, cuisse de 17 — et le
 * creux du genou où la jambe se plie en battant.
 */
export interface Station {
  x: number;
  /** Demi-largeur, selon z. */
  w: number;
  /** Demi-épaisseur, selon y. */
  d: number;
  /** Décalage selon y : le dos bombe aux fessiers, la poitrine vers le bas. */
  y?: number;
}

const at = (x: number, w: number, d: number, y = 0): Station => ({
  x,
  w,
  d,
  y,
});

/** Le tronc, des fessiers à la base du cou ; les hanches en x = −0,28. */
export const TORSO: readonly Station[] = [
  at(-0.4, 0.06, 0.045),
  at(-0.38, 0.125, 0.08, 0.006),
  at(-0.33, 0.165, 0.098, 0.01),
  at(-0.26, 0.168, 0.1, 0.012),
  at(-0.17, 0.152, 0.095, 0.004),
  at(-0.06, 0.156, 0.098, -0.004),
  at(0.05, 0.176, 0.11, -0.01),
  at(0.15, 0.192, 0.114, -0.008),
  at(0.23, 0.2, 0.106),
  at(0.29, 0.196, 0.09, 0.01),
  at(0.34, 0.15, 0.07, 0.016),
  at(0.38, 0.085, 0.056, 0.02),
  at(0.4, 0.055, 0.046, 0.02),
];

/** Le cou, qui entre dans la tête (centre en x = 0,55). */
export const NECK: readonly Station[] = [
  at(0.36, 0.045, 0.045, 0.02),
  at(0.38, 0.056, 0.054, 0.02),
  at(0.46, 0.05, 0.05, 0.03),
  at(0.52, 0.046, 0.046, 0.035),
  at(0.53, 0.03, 0.03, 0.035),
];

/** Le bras, de l'épaule (x = 0) au poignet ; la main s'y ajoute. */
export const ARM: readonly Station[] = [
  at(-0.04, 0.035, 0.035),
  at(-0.01, 0.06, 0.056),
  at(0.07, 0.056, 0.05),
  at(0.18, 0.046, 0.044),
  at(0.27, 0.036, 0.036),
  at(0.34, 0.043, 0.039),
  at(0.48, 0.032, 0.023),
  at(0.52, 0.026, 0.019),
  at(0.54, 0.014, 0.012),
];

/** La jambe, de la hanche (x = 0) à la cheville ; le genou en x = −0,43. */
export const LEG: readonly Station[] = [
  at(-0.87, 0.016, 0.018),
  at(-0.85, 0.027, 0.03),
  at(-0.81, 0.032, 0.035),
  at(-0.66, 0.041, 0.045, 0.004),
  at(-0.55, 0.05, 0.058, 0.012),
  at(-0.47, 0.048, 0.05, 0.005),
  at(-0.43, 0.046, 0.047),
  at(-0.33, 0.058, 0.058),
  at(-0.17, 0.074, 0.074),
  at(-0.05, 0.084, 0.08, 0.005),
  at(0.03, 0.078, 0.07, 0.005),
  at(0.06, 0.05, 0.045, 0.005),
];

export const KNEE = -0.43;
/** Où la palme chausse le pied, dans le repère du genou. */
export const ANKLE_FROM_KNEE = -0.83 - KNEE;

/** La section à l'abscisse `x`, interpolée ; bornée aux deux bouts. */
export function stationAt(stations: readonly Station[], x: number): Station {
  let before: Station | undefined;
  for (const s of stations) {
    if (s.x >= x) {
      if (!before) return { ...s, y: s.y ?? 0 };
      const a = before;
      const t = (x - a.x) / (s.x - a.x);
      const mix = (p: number, q: number) => p + (q - p) * t;
      return {
        x,
        w: mix(a.w, s.w),
        d: mix(a.d, s.d),
        y: mix(a.y ?? 0, s.y ?? 0),
      };
    }
    before = s;
  }
  if (!before) throw new Error('stationAt : aucune section');
  return { ...before, y: before.y ?? 0 };
}

/**
 * Les sections entre `from` et `to`, les deux bouts interpolés ; `inflate`
 * gonfle chaque section (le slip, un peu plus large que la peau qu'il
 * couvre), `shift` les déplace le long de l'axe (la jambe, de la hanche au
 * genou).
 */
export function slice(
  stations: readonly Station[],
  from: number,
  to: number,
  { inflate = 0, shift = 0 }: { inflate?: number; shift?: number } = {}
): Station[] {
  const inner = stations.filter(s => s.x > from && s.x < to);
  return [stationAt(stations, from), ...inner, stationAt(stations, to)].map(
    s => ({
      x: s.x + shift,
      w: s.w + inflate,
      d: s.d + inflate,
      y: s.y ?? 0,
    })
  );
}

/**
 * Le maillage : un anneau de `segments` sommets par section (sans couture,
 * pour que les normales restent lisses tout autour), les anneaux voisins
 * reliés, un éventail à chaque bout — sauf `caps: false`, pour un anneau
 * ouvert. Sections triées par x croissant.
 */
export function loft(
  stations: readonly Station[],
  segments = 16,
  { caps = true }: { caps?: boolean } = {}
): THREE.BufferGeometry {
  const positions: number[] = [];
  const index: number[] = [];
  for (const s of stations) {
    for (let j = 0; j < segments; j++) {
      const a = (j / segments) * Math.PI * 2;
      positions.push(s.x, (s.y ?? 0) + s.d * Math.cos(a), s.w * Math.sin(a));
    }
  }
  const ring = (i: number, j: number) => i * segments + (j % segments);
  for (let i = 0; i < stations.length - 1; i++) {
    for (let j = 0; j < segments; j++) {
      const a = ring(i, j);
      const b = ring(i + 1, j);
      const c = ring(i + 1, j + 1);
      const d = ring(i, j + 1);
      index.push(a, d, b, b, d, c);
    }
  }
  const cap = (i: number, s: Station, outward: 1 | -1) => {
    const centre = positions.length / 3;
    positions.push(s.x, s.y ?? 0, 0);
    for (let j = 0; j < segments; j++) {
      const p = ring(i, j);
      const q = ring(i, j + 1);
      if (outward > 0) index.push(centre, p, q);
      else index.push(centre, q, p);
    }
  };
  const first = stations[0];
  const last = stations[stations.length - 1];
  if (!first || !last || stations.length < 2) {
    throw new Error('loft : au moins deux sections');
  }
  if (caps) {
    cap(0, first, -1);
    cap(stations.length - 1, last, 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3)
  );
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

export interface BodyGeometries {
  torso: THREE.BufferGeometry;
  briefs: THREE.BufferGeometry;
  /** Le haut de la cuisse, sous le slip : il suit la jambe qui bat. */
  briefsLeg: THREE.BufferGeometry;
  neck: THREE.BufferGeometry;
  arm: THREE.BufferGeometry;
  thigh: THREE.BufferGeometry;
  /** Dans le repère du genou. */
  shin: THREE.BufferGeometry;
  hand: THREE.BufferGeometry;
}

/** Le maillot couvre les hanches, du bas des fessiers au-dessus de l'os. */
const BRIEFS_FROM = -0.4;
const BRIEFS_TO = -0.19;

export function bodyGeometries(): BodyGeometries {
  const hand = new THREE.SphereGeometry(1, 12, 8);
  hand.scale(0.085, 0.022, 0.045);
  return {
    torso: loft(TORSO, 20),
    briefs: loft(slice(TORSO, BRIEFS_FROM, BRIEFS_TO, { inflate: 0.006 }), 20),
    briefsLeg: loft(slice(LEG, -0.09, 0.06, { inflate: 0.006 }), 14),
    neck: loft(NECK, 12),
    arm: loft(ARM, 12),
    // La cuisse et le mollet se chevauchent au genou : quand la jambe plie,
    // aucun jour ne s'ouvre entre les deux.
    thigh: loft(slice(LEG, KNEE - 0.04, 0.06), 14),
    shin: loft(slice(LEG, -0.87, KNEE + 0.04, { shift: -KNEE }), 12),
    hand,
  };
}
