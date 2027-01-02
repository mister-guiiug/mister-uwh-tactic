import * as THREE from 'three';
import {
  mergeGeometries,
  mergeVertices,
} from 'three/addons/utils/BufferGeometryUtils.js';
import { loft } from './body.ts';

/**
 * LE VISAGE DES NAGEURS, ET CE QU'ILS PORTENT SUR LA TÊTE.
 *
 * Repère de la tête : le centre du crâne à l'origine, le visage vers +x, le
 * sommet vers +y, l'oreille gauche vers +z. Couché, le nageur relève la
 * tête pour voir devant : ce repère est celui du corps, décalé jusqu'au
 * centre du crâne. Debout, c'est celui du monde.
 *
 * Le crâne est un ellipsoïde : 23 cm d'avant en arrière, 24 du menton au
 * sommet, 19 de large. Le visage y ajoute ses volumes (arcades, pommettes,
 * maxillaire, mâchoire, menton), raccordés en douceur, et y creuse les
 * orbites ; la tête est rangée dans un groupe aplati (`SKULL_SCALE`). Le
 * bonnet, posé sur le crâne, est dans ce repère aplati. Tout le reste — yeux, masque,
 * tuba, coques — est posé dans le repère non aplati, aux coordonnées
 * finales, pour garder des yeux et des coques ronds.
 *
 * L'équipement est celui du hockey subaquatique :
 * - un masque à DEUX VERRES, de silicone noir : un verre unique se brise
 *   d'un seul tenant sous un coup de crosse ou de palme ; deux petits
 *   verres, séparés par le pont du nez, résistent mieux ;
 * - un tuba sans soupape, qui descend le long de la tempe gauche et entre
 *   de côté dans un PROTÈGE-DENTS : la bouche reste protégée des coups ;
 * - un bonnet de water-polo, blanc ou bleu, à coques d'oreilles percées,
 *   couture et ourlet contrastés, attaché sous le menton.
 */
export const SKULL_RADIUS = 0.12;
export const SKULL_SCALE = [0.94, 1, 0.8] as const;

/** Les yeux : globes de 12 mm, à 3,3 cm de l'axe, un peu au-dessus du centre. */
export const EYE = { radius: 0.012, x: 0.1, y: 0.015, z: 0.033 } as const;

export type Outline2 = readonly (readonly [number, number])[];

/**
 * Un verre du masque, vu de face : `u` vers le côté (mesuré depuis l'axe du
 * nez), `v` vers le haut, à la hauteur des yeux. Le coin bas intérieur
 * remonte pour laisser la place au nez ; l'autre verre en est le miroir.
 */
export const LENS_OUTLINE: Outline2 = [
  [0.009, 0.03],
  [0.031, 0.033],
  [0.053, 0.029],
  [0.058, 0.014],
  [0.055, -0.007],
  [0.045, -0.016],
  [0.026, -0.016],
  [0.015, -0.01],
  [0.008, 0.007],
];

/** Le cadre : la moitié droite de son contour, qui entoure les deux verres. */
const FRAME_HALF: readonly (readonly [number, number])[] = [
  [0, 0.037],
  [0.03, 0.041],
  [0.058, 0.037],
  [0.066, 0.017],
  [0.064, -0.009],
  [0.051, -0.024],
  [0.026, -0.024],
  [0.013, -0.017],
  [0, -0.01],
];

/** Le contour entier du cadre : la moitié droite, puis son miroir. */
export const FRAME_OUTLINE: Outline2 = [
  ...FRAME_HALF,
  ...[...FRAME_HALF]
    .reverse()
    .slice(1, -1)
    .map(([u, v]): [number, number] => [-u, v]),
];

/** Le cadre, de sa face arrière à sa face avant ; les verres entre les deux. */
export const FRAME = { back: 0.121, depth: 0.009, lens: 0.125 } as const;

/** La bouche : le milieu des lèvres, sur le visage. */
export const MOUTHPIECE = { x: 0.106, y: -0.068 } as const;

/** Les lèvres, en anneau autour de l'embout : demi-axes et épaisseur. */
export const LIPS = { width: 0.0165, height: 0.012, thickness: 0.005 } as const;

/** Un volume du visage : un ellipsoïde dans le repère final. */
interface Volume {
  centre: readonly [number, number, number];
  radii: readonly [number, number, number];
}

/** Un volume, et son miroir de l'autre côté du visage. */
const both = (
  centre: readonly [number, number, number],
  radii: readonly [number, number, number]
): Volume[] => [
  { centre, radii },
  { centre: [centre[0], centre[1], -centre[2]], radii },
];

/**
 * LES VOLUMES DU VISAGE, ajoutés au crâne. Une sphère et une mâchoire
 * faisaient une boule à museau ; un visage se lit à ses reliefs : l'arcade
 * au-dessus des yeux, la pommette en dessous, le maxillaire qui porte la
 * bouche, la mâchoire large sous les oreilles et étroite au menton.
 */
const VOLUMES: readonly Volume[] = [
  // Les arcades sourcilières, d'une tempe à l'autre.
  { centre: [0.094, 0.036, 0], radii: [0.022, 0.013, 0.05] },
  // Les pommettes, sous les yeux, en dessous de la jupe du masque.
  ...both([0.066, -0.022, 0.046], [0.03, 0.016, 0.024]),
  // Le maxillaire, sous le nez, qui porte les lèvres.
  { centre: [0.078, -0.054, 0], radii: [0.03, 0.03, 0.034] },
  // Le corps de la mâchoire, et ses angles sous les oreilles.
  { centre: [0.032, -0.074, 0], radii: [0.06, 0.044, 0.054] },
  ...both([0.002, -0.072, 0.045], [0.03, 0.03, 0.02]),
  // Le menton.
  { centre: [0.082, -0.105, 0], radii: [0.022, 0.019, 0.023] },
];

/** Les orbites : un creux autour de chaque globe, à peine plus large. */
const SOCKET = { radius: 0.0145, forward: 0.002 } as const;

/** Le raccord entre les volumes, et celui des orbites. */
const FILLET = 0.016;
const SOCKET_FILLET = 0.008;

/** Minimum et maximum lissés (raccord en arrondi sur `k`). */
const smoothMin = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - (h * h * k) / 4;
};
const smoothMax = (a: number, b: number, k: number) => -smoothMin(-a, -b, k);

/**
 * La distance (approchée, signée) d'un point à un ellipsoïde : négative
 * dedans. Assez juste près de la surface, là où se font les raccords.
 */
function ellipsoidDistance(
  x: number,
  y: number,
  z: number,
  centre: readonly number[],
  radii: readonly number[]
): number {
  const u = (x - centre[0]!) / radii[0]!;
  const v = (y - centre[1]!) / radii[1]!;
  const w = (z - centre[2]!) / radii[2]!;
  // Des racines de sommes plutôt que Math.hypot, lent : la tête en fait
  // des centaines de milliers.
  const k0 = Math.sqrt(u * u + v * v + w * w);
  const a = u / radii[0]!;
  const b = v / radii[1]!;
  const c = w / radii[2]!;
  const k1 = Math.sqrt(a * a + b * b + c * c);
  return k1 === 0 ? -radii[0]! : (k0 * (k0 - 1)) / k1;
}

const SKULL_RADII = SKULL_SCALE.map(k => k * SKULL_RADIUS);

/**
 * LE VOLUME DE LA TÊTE, en champ de distance : le crâne et chaque volume
 * réunis en douceur, puis les orbites creusées. Négatif dedans.
 */
export function headField(x: number, y: number, z: number): number {
  let f = ellipsoidDistance(x, y, z, [0, 0, 0], SKULL_RADII);
  for (const { centre, radii } of VOLUMES) {
    f = smoothMin(f, ellipsoidDistance(x, y, z, centre, radii), FILLET);
  }
  const sx = x - EYE.x - SOCKET.forward;
  const sy = y - EYE.y;
  const sz = Math.abs(z) - EYE.z;
  const socket = Math.sqrt(sx * sx + sy * sy + sz * sz);
  return smoothMax(f, SOCKET.radius - socket, SOCKET_FILLET);
}

/**
 * LA SURFACE DU VISAGE : sa distance au centre du crâne le long d'une
 * direction unitaire (repère final) — le dernier point dans la tête, en
 * venant de loin.
 */
export function headSurface(d: THREE.Vector3): number {
  const field = (t: number) => headField(d.x * t, d.y * t, d.z * t);
  // Rien ne dépasse 14 cm du centre : de là, vers le centre, par pas de
  // 5 mm jusqu'à entrer, puis par dichotomie.
  let outside = 0.14;
  let inside = outside;
  while (inside > 0 && field(inside) > 0) inside -= 0.005;
  if (inside < outside) outside = inside + 0.005;
  for (let i = 0; i < 12; i++) {
    const t = (inside + outside) / 2;
    if (field(t) > 0) outside = t;
    else inside = t;
  }
  return inside;
}

/** Le devant du visage à la hauteur `y`, à `z` de l'axe (0 : sur l'axe). */
export function faceFront(y: number, z = 0): number {
  let inside = 0.17;
  while (inside > 0 && headField(inside, y, z) > 0) inside -= 0.002;
  let outside = inside + 0.002;
  for (let i = 0; i < 14; i++) {
    const x = (inside + outside) / 2;
    if (headField(x, y, z) > 0) outside = x;
    else inside = x;
  }
  return inside;
}

/**
 * La tête d'un seul tenant : une sphère fine dont chaque sommet est porté à
 * la surface du visage, puis ramené dans le repère aplati du groupe.
 */
function headGeometry(): THREE.BufferGeometry {
  const sphere = new THREE.SphereGeometry(1, 80, 60);
  sphere.deleteAttribute('uv');
  sphere.deleteAttribute('normal');
  // Les sommets de la couture et des pôles fondus : pas d'arête d'ombre.
  const geometry = mergeVertices(sphere);
  sphere.dispose();
  const position = geometry.getAttribute('position');
  const d = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    d.fromBufferAttribute(position, i).normalize();
    const r = headSurface(d);
    position.setXYZ(
      i,
      (d.x * r) / SKULL_SCALE[0],
      (d.y * r) / SKULL_SCALE[1],
      (d.z * r) / SKULL_SCALE[2]
    );
  }
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * LES PAUPIÈRES d'un œil, autour de son centre : deux calottes de peau un
 * peu plus grandes que le globe. Leurs pôles penchent en arrière : le bord
 * de la paupière haute bombe vers le haut au milieu, celui de la basse vers
 * le bas, et l'œil ouvert prend sa forme d'amande. La haute couvre le haut
 * de l'iris, la basse affleure son bas.
 */
export const LIDS = {
  upper: 0.32,
  lower: 0.26,
  open: 0.35,
  low: -0.42,
} as const;

export function eyelids(): THREE.BufferGeometry {
  const radius = EYE.radius * 1.1;
  // L'angle d'ouverture de chaque calotte, pour que le bord passe, droit
  // devant, à la hauteur voulue (en radians au-dessus du regard).
  const upper = new THREE.SphereGeometry(
    radius,
    20,
    10,
    0,
    Math.PI * 2,
    0,
    Math.PI / 2 + LIDS.upper - LIDS.open
  );
  upper.rotateZ(LIDS.upper);
  const lower = new THREE.SphereGeometry(
    radius,
    20,
    8,
    0,
    Math.PI * 2,
    0,
    Math.PI / 2 + LIDS.lower + LIDS.low
  );
  lower.rotateZ(Math.PI - LIDS.lower);
  return merge([upper, lower]);
}

/** Le tuba : 23 mm de diamètre. */
export const SNORKEL_RADIUS = 0.0115;

/**
 * Le tuba, du haut à l'embout : au-dessus de la tête, un peu en arrière,
 * il descend le long de la tempe gauche par-dessus le bonnet, passe devant
 * l'oreille et sous la pommette, et finit devant la joue, tourné vers la
 * bouche.
 */
export function snorkelPath(): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-0.1, 0.28, -0.126),
      new THREE.Vector3(-0.035, 0.12, -0.132),
      new THREE.Vector3(0.025, 0, -0.13),
      new THREE.Vector3(0.062, -0.058, -0.1),
      new THREE.Vector3(0.094, -0.074, -0.062),
      new THREE.Vector3(0.122, -0.074, -0.032),
    ],
    false,
    'centripetal'
  );
}

/** Une sphère étirée en ellipsoïde, posée en `at`. */
function ellipsoid(
  radii: readonly [number, number, number],
  at: readonly [number, number, number],
  widthSegments = 16,
  heightSegments = 12
): THREE.BufferGeometry {
  const geometry = new THREE.SphereGeometry(1, widthSegments, heightSegments);
  geometry.scale(...radii);
  geometry.translate(...at);
  return geometry;
}

/**
 * Plusieurs pièces du même matériau en une seule géométrie : un appel de
 * dessin par matériau, quel que soit le nombre de pièces. Les coordonnées
 * de texture, que seules certaines ont, sont retirées.
 */
function merge(input: THREE.BufferGeometry[]): THREE.BufferGeometry {
  // Une pièce sans index (une extrusion) : toutes sans, sinon refus.
  const flat = input.some(part => !part.getIndex());
  const parts = flat
    ? input.map(part => {
        if (!part.getIndex()) return part;
        const copy = part.toNonIndexed();
        part.dispose();
        return copy;
      })
    : input;
  for (const part of parts) {
    part.deleteAttribute('uv');
    if (!part.getAttribute('normal')) part.computeVertexNormals();
  }
  const merged = mergeGeometries(parts);
  if (!merged) throw new Error('merge : pièces incompatibles');
  parts.forEach(part => part.dispose());
  return merged;
}

/** Arrondit les coins d'un contour fermé (Chaikin : chaque côté rogné au quart). */
export function roundCorners(
  outline: Outline2,
  passes = 2
): [number, number][] {
  let points = outline.map(([u, v]) => [u, v] as [number, number]);
  for (let pass = 0; pass < passes; pass++) {
    const next: [number, number][] = [];
    points.forEach(([u0, v0], i) => {
      const [u1, v1] = points[(i + 1) % points.length]!;
      next.push([0.75 * u0 + 0.25 * u1, 0.75 * v0 + 0.25 * v1]);
      next.push([0.25 * u0 + 0.75 * u1, 0.25 * v0 + 0.75 * v1]);
    });
    points = next;
  }
  return points;
}

/** Un contour vu de face en forme plane : `u` devient −z dans la tête. */
const toPath = (outline: Outline2, mirror = false) =>
  roundCorners(outline).map(
    ([u, v]) => new THREE.Vector2(mirror ? -u : u, v + EYE.y)
  );

/** Un point (u, v) est-il dans un contour ? (règle du rayon) */
export function insideOutline(
  outline: Outline2,
  u: number,
  v: number
): boolean {
  let inside = false;
  outline.forEach(([u0, v0], i) => {
    const [u1, v1] = outline[(i + 1) % outline.length]!;
    if (v0 > v !== v1 > v && u < ((u1 - u0) * (v - v0)) / (v1 - v0) + u0) {
      inside = !inside;
    }
  });
  return inside;
}

export interface EyeColors {
  white: THREE.Color;
  iris: THREE.Color;
  pupil: THREE.Color;
}

/**
 * Un œil : un globe dont les sommets tournés vers +x prennent la couleur de
 * l'iris, puis de la pupille. Un seul matériau à couleurs de sommets, les
 * deux yeux en une géométrie : un appel de dessin.
 */
export function eyeball(colors: EyeColors): THREE.BufferGeometry {
  // Le pôle de la sphère tourné vers le regard : l'iris et la pupille
  // suivent ses parallèles, et restent ronds.
  const geometry = new THREE.SphereGeometry(EYE.radius, 20, 16);
  geometry.rotateZ(-Math.PI / 2);
  const position = geometry.getAttribute('position');
  const color = new Float32Array(position.count * 3);
  const p = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i).normalize();
    // Le cosinus de l'angle au regard : la pupille sous 12° (4 à 5 mm),
    // l'iris sous 31° (12 mm), comme un œil humain.
    const tint =
      p.x > Math.cos(0.21)
        ? colors.pupil
        : p.x > Math.cos(0.54)
          ? colors.iris
          : colors.white;
    tint.toArray(color, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
  return geometry;
}

const pair = (
  make: () => THREE.BufferGeometry,
  x: number,
  y: number,
  z: number
) => {
  const left = make();
  left.translate(x, y, z);
  const right = make();
  right.translate(x, y, -z);
  return [left, right];
};

/** Le rayon du bonnet, dans le repère aplati : un peu plus que le crâne. */
export const CAP_RADIUS = 0.128;

/**
 * L'ORÉE DU BONNET : pour une direction depuis le centre du crâne (repère
 * aplati, unitaire), le bonnet la couvre si sa hauteur dépasse ce seuil.
 * Devant, il s'arrête au-dessus du masque ; sur les côtés, il descend
 * sous les oreilles ; derrière, jusqu'à la nuque.
 */
export function capEdge(forward: number): number {
  const t = Math.min(1, Math.max(0, (forward + 0.15) / 0.75));
  return -0.62 + 1.04 * t * t * (3 - 2 * t);
}

/**
 * L'angle au sommet où s'arrête le bonnet, pour un azimut autour de l'axe
 * vertical (0 : devant) : le bord suit exactement l'orée, sans marches.
 */
export function capReach(
  azimuth: number,
  edge: (forward: number) => number = capEdge
): number {
  let low = 0;
  let high = Math.PI;
  for (let i = 0; i < 30; i++) {
    const polar = (low + high) / 2;
    const covered = Math.cos(polar) > edge(Math.sin(polar) * Math.cos(azimuth));
    if (covered) low = polar;
    else high = polar;
  }
  return low;
}

const capPoint = (azimuth: number, polar: number, radius: number) =>
  new THREE.Vector3(
    radius * Math.sin(polar) * Math.cos(azimuth),
    radius * Math.cos(polar),
    radius * Math.sin(polar) * Math.sin(azimuth)
  );

/**
 * LA LIGNE DES CHEVEUX de l'arbitre de bord, comme l'orée du bonnet : haute
 * au front, au-dessus des oreilles sur les côtés, à la nuque derrière.
 */
export function hairEdge(forward: number): number {
  return forward > 0
    ? 0.24 + 0.34 * forward * forward
    : 0.24 - 0.7 * forward * forward;
}

/** Une calotte : une grille (azimut × fraction de l'orée) sur la sphère. */
function capShell(
  radius: number,
  edge: (forward: number) => number = capEdge,
  around = 48,
  down = 14
) {
  const positions: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= down; j++) {
    for (let i = 0; i < around; i++) {
      const azimuth = (i / around) * Math.PI * 2;
      const p = capPoint(azimuth, (j / down) * capReach(azimuth, edge), radius);
      positions.push(p.x, p.y, p.z);
    }
  }
  const at = (i: number, j: number) => j * around + (i % around);
  for (let j = 0; j < down; j++) {
    for (let i = 0; i < around; i++) {
      index.push(at(i, j), at(i + 1, j), at(i, j + 1));
      index.push(at(i + 1, j), at(i + 1, j + 1), at(i, j + 1));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3)
  );
  geometry.setIndex(index);
  // Les normales d'une sphère : la direction depuis le centre.
  const normals = positions.map(value => value / radius);
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geometry;
}

/**
 * LE NUMÉRO DU BONNET, de chaque côté : derrière l'oreille, là où le tuba
 * ne le cache pas, au-dessus de la sangle et à l'écart de la couture (angles
 * en radians, dans le repère aplati ; azimut 0 devant, hauteur 0 à
 * l'équateur). Vu d'en haut et de côté, comme l'arbitre le lit.
 */
export const CAP_NUMBER = {
  azimuth: 2.15,
  elevation: 0.95,
  width: 0.72,
  height: 0.5,
} as const;

/**
 * Les deux carreaux du numéro, posés sur la calotte. Leur texture se lit à
 * l'endroit vus de dehors : de gauche à droite vers l'avant du côté gauche,
 * vers l'arrière du côté droit.
 */
export function capNumberPatch(
  radius = CAP_RADIUS + 0.0015,
  across = 8,
  down = 6
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  for (const side of [1, -1]) {
    const first = positions.length / 3;
    const centre = side * CAP_NUMBER.azimuth;
    for (let j = 0; j <= down; j++) {
      const v = 1 - j / down;
      const elevation = CAP_NUMBER.elevation + (v - 0.5) * CAP_NUMBER.height;
      for (let i = 0; i <= across; i++) {
        const azimuth = centre + (i / across - 0.5) * CAP_NUMBER.width;
        const p = capPoint(azimuth, Math.PI / 2 - elevation, radius);
        positions.push(p.x, p.y, p.z);
        // Vers l'avant (azimut qui décroît), la lecture avance.
        uvs.push(0.5 + (centre - azimuth) / CAP_NUMBER.width, v);
      }
    }
    const at = (i: number, j: number) => first + j * (across + 1) + i;
    for (let j = 0; j < down; j++) {
      for (let i = 0; i < across; i++) {
        index.push(at(i, j), at(i + 1, j), at(i, j + 1));
        index.push(at(i + 1, j), at(i + 1, j + 1), at(i, j + 1));
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3)
  );
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(
      positions.map(value => value / radius),
      3
    )
  );
  geometry.setIndex(index);
  return geometry;
}

/** La couture médiane, du front à la nuque, et l'ourlet tout autour. */
function capTrim(radius: number) {
  const seam: THREE.Vector3[] = [];
  const front = capReach(0);
  const back = capReach(Math.PI);
  for (let k = 0; k <= 16; k++) {
    // De l'orée devant (azimut 0) au sommet, puis à l'orée derrière.
    const s = -front + (k / 16) * (front + back);
    seam.push(capPoint(s < 0 ? 0 : Math.PI, Math.abs(s), radius));
  }
  const hem: THREE.Vector3[] = [];
  for (let i = 0; i < 48; i++) {
    const azimuth = (i / 48) * Math.PI * 2;
    hem.push(capPoint(azimuth, capReach(azimuth), radius));
  }
  return merge([
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(seam), 24, 0.003, 5),
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(hem, true),
      64,
      0.0035,
      5,
      true
    ),
  ]);
}

/** Les coques d'oreilles : ovales, à 10 cm du centre, un peu en arrière. */
export const EAR_GUARD = { x: -0.02, y: -0.01, z: 0.1, radius: 0.046 } as const;

/** Les trous d'une coque, vus de côté : un cercle de sept et trois au centre. */
const EAR_HOLES: readonly (readonly [number, number])[] = [
  ...Array.from({ length: 7 }, (_, k): [number, number] => {
    const a = (k / 7) * Math.PI * 2;
    return [0.026 * Math.cos(a), 0.03 * Math.sin(a)];
  }),
  [0, 0.009],
  [-0.008, -0.006],
  [0.008, -0.006],
];

/** La sangle : 12 mm de large, posée sur le bonnet. */
export const STRAP = { radius: 0.006, lift: 0.009 } as const;

/**
 * La sangle, d'une boucle à l'autre : elle longe la tempe, passe au-dessus
 * des coques d'oreilles et fait le tour de l'arrière du crâne, haut, là où
 * elle tient le masque.
 */
export function strapPath(): THREE.CatmullRomCurve3 {
  const radius = CAP_RADIUS + STRAP.lift;
  const around = (azimuth: number, elevation: number) =>
    new THREE.Vector3(
      radius * Math.cos(elevation) * Math.cos(azimuth) * SKULL_SCALE[0],
      radius * Math.sin(elevation) * SKULL_SCALE[1],
      radius * Math.cos(elevation) * Math.sin(azimuth) * SKULL_SCALE[2]
    );
  const buckle = (side: number) =>
    new THREE.Vector3(FRAME.back - 0.01, EYE.y + 0.006, side * 0.072);
  const deg = Math.PI / 180;
  return new THREE.CatmullRomCurve3(
    [
      buckle(1),
      around(60 * deg, 0.3),
      around(95 * deg, 0.54),
      around(135 * deg, 0.5),
      around(180 * deg, 0.5),
      around(-135 * deg, 0.5),
      around(-95 * deg, 0.54),
      around(-60 * deg, 0.3),
      buckle(-1),
    ],
    false,
    'centripetal'
  );
}

export interface FaceGeometries {
  /** Le crâne, le visage et les paupières, dans le repère aplati. */
  head: THREE.BufferGeometry;
  /** Les deux yeux, à couleurs de sommets. */
  eyes: THREE.BufferGeometry;
  /** Le cadre à deux verres, la jupe, la poche du nez, les boucles, la sangle. */
  mask: THREE.BufferGeometry;
  /** Les deux verres, à dessiner transparents. */
  lens: THREE.BufferGeometry;
  /** Le tube du tuba. */
  snorkel: THREE.BufferGeometry;
  /** L'embout blanc, du bout du tuba entre les lèvres. */
  mouthguard: THREE.BufferGeometry;
  /** Les lèvres serrées autour de l'embout. */
  lips: THREE.BufferGeometry;
  /** La calotte du bonnet, dans le repère aplati. */
  capShell: THREE.BufferGeometry;
  /** Sa couture et son ourlet, dans le repère aplati. */
  capTrim: THREE.BufferGeometry;
  /** Les coques et l'attache sous le menton. */
  earGuards: THREE.BufferGeometry;
  /** Les trous des coques. */
  earHoles: THREE.BufferGeometry;
  /** Le visage nu de l'arbitre de bord : cheveux (repère aplati), nez… */
  hair: THREE.BufferGeometry;
  nose: THREE.BufferGeometry;
  ears: THREE.BufferGeometry;
  brows: THREE.BufferGeometry;
  mouth: THREE.BufferGeometry;
}

export function faceGeometries(colors: EyeColors): FaceGeometries {
  // Les paupières, de la peau du visage : fondues avec la tête, ramenées
  // dans son repère aplati.
  const lids = merge(
    pair(eyelids, EYE.x, EYE.y, EYE.z).map(lid =>
      lid.scale(1 / SKULL_SCALE[0], 1 / SKULL_SCALE[1], 1 / SKULL_SCALE[2])
    )
  );
  const head = merge([headGeometry(), lids]);

  const eyes = merge(pair(() => eyeball(colors), EYE.x, EYE.y, EYE.z));

  // LE MASQUE. Le cadre : le contour des deux verres réunis, percé de
  // chacun, en volume ; tourné d'un quart de tour, son épaisseur vise +x.
  const outer = new THREE.Shape(toPath(FRAME_OUTLINE));
  outer.holes.push(
    new THREE.Path(toPath(LENS_OUTLINE)),
    new THREE.Path(toPath(LENS_OUTLINE, true))
  );
  const frame = new THREE.ExtrudeGeometry(outer, {
    depth: FRAME.depth,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.0015,
    bevelSegments: 1,
    curveSegments: 4,
  });
  frame.rotateY(Math.PI / 2);
  frame.translate(FRAME.back, 0, 0);
  // La jupe : un anneau de silicone du visage (où elle s'enfonce) au cadre ;
  // ouvert aux deux bouts, sinon il cacherait les yeux.
  const skirt = loft(
    [
      { x: 0.075, w: 0.058, d: 0.027, y: EYE.y + 0.008 },
      { x: FRAME.back + 0.001, w: 0.062, d: 0.029, y: EYE.y + 0.008 },
    ],
    24,
    { caps: false }
  );
  // La poche du nez, sous le pont, entre les deux verres ; les boucles de
  // la sangle, de chaque côté du cadre.
  const nosePocket = ellipsoid([0.017, 0.022, 0.014], [0.115, -0.016, 0]);
  const buckles = pair(
    () => new THREE.BoxGeometry(0.014, 0.018, 0.01),
    FRAME.back - 0.008,
    EYE.y + 0.006,
    0.069
  );
  const strap = new THREE.TubeGeometry(strapPath(), 48, STRAP.radius, 6);
  strap.scale(1, 1.4, 1);
  const mask = merge([frame, skirt, nosePocket, ...buckles, strap]);

  const lens = new THREE.ShapeGeometry([
    new THREE.Shape(toPath(LENS_OUTLINE)),
    new THREE.Shape(toPath(LENS_OUTLINE, true)),
  ]);
  lens.rotateY(Math.PI / 2);
  lens.translate(FRAME.lens, 0, 0);

  const snorkel = new THREE.TubeGeometry(snorkelPath(), 40, SNORKEL_RADIUS, 10);

  // L'EMBOUT : un manchon blanc sur le bout du tuba, qui se coude devant
  // la bouche et entre entre les lèvres ; ovale là où elles le serrent.
  const mouthguard = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(0.118, -0.074, -0.038),
        new THREE.Vector3(0.128, -0.072, -0.018),
        new THREE.Vector3(0.126, -0.07, -0.002),
        new THREE.Vector3(0.116, -0.068, 0),
        new THREE.Vector3(MOUTHPIECE.x - 0.008, MOUTHPIECE.y, 0),
      ],
      false,
      'centripetal'
    ),
    24,
    SNORKEL_RADIUS + 0.001,
    10
  );
  const sleeve = mouthguard.getAttribute('position');
  for (let i = 0; i < sleeve.count; i++) {
    if (sleeve.getX(i) > MOUTHPIECE.x + 0.014) continue;
    sleeve.setY(i, MOUTHPIECE.y + (sleeve.getY(i) - MOUTHPIECE.y) * 0.62);
  }
  mouthguard.computeVertexNormals();
  // Les lèvres : un anneau ovale qui suit la courbe du visage.
  const lips = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(
      Array.from({ length: 16 }, (_, k) => {
        const a = (k / 16) * Math.PI * 2;
        const z = LIPS.width * Math.cos(a);
        return new THREE.Vector3(
          MOUTHPIECE.x - (0.18 * z * z) / LIPS.width,
          MOUTHPIECE.y + LIPS.height * Math.sin(a),
          z
        );
      }),
      true
    ),
    32,
    LIPS.thickness,
    6,
    true
  );

  // LE BONNET. Les coques : des ovales à plat sur les oreilles ; l'attache
  // part de leur bas et se noue sous le menton.
  const guards = pair(
    () => {
      const guard = new THREE.CylinderGeometry(
        EAR_GUARD.radius,
        EAR_GUARD.radius,
        0.014,
        24
      );
      guard.rotateX(Math.PI / 2);
      guard.scale(1, 1.15, 1);
      return guard;
    },
    EAR_GUARD.x,
    EAR_GUARD.y,
    EAR_GUARD.z
  );
  const ties = [1, -1].map(
    side =>
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(EAR_GUARD.x, -0.06, side * 0.096),
          new THREE.Vector3(0.015, -0.108, side * 0.072),
          new THREE.Vector3(0.045, -0.128, side * 0.032),
          new THREE.Vector3(0.052, -0.131, 0),
        ]),
        12,
        0.003,
        5
      )
  );
  const knot = ellipsoid([0.007, 0.006, 0.008], [0.052, -0.132, 0]);
  const earGuards = merge([...guards, ...ties, knot]);
  // Les trous, sur la face extérieure de chaque coque.
  const holes: THREE.BufferGeometry[] = [];
  for (const side of [1, -1]) {
    for (const [a, b] of EAR_HOLES) {
      const hole = new THREE.CircleGeometry(0.0045, 8);
      if (side < 0) hole.rotateY(Math.PI);
      hole.translate(
        EAR_GUARD.x + a,
        EAR_GUARD.y + b,
        side * (EAR_GUARD.z + 0.0075)
      );
      holes.push(hole);
    }
  }
  const earHoles = merge(holes);

  // LE VISAGE NU DE L'ARBITRE DE BORD.
  // Le nez : d'entre les yeux au bout, une arête qui s'élargit et saille
  // de plus en plus (sections lissées le long de l'axe du nez), puis deux
  // ailes de part et d'autre du bout.
  const root = new THREE.Vector2(faceFront(0.012) - 0.002, 0.012);
  const tip = new THREE.Vector2(faceFront(-0.026) + 0.011, -0.026);
  const axis = tip.clone().sub(root);
  const length = axis.length();
  const nose = merge([
    loft(
      [
        { x: 0, w: 0.0045, d: 0.004, y: 0 },
        { x: length * 0.3, w: 0.005, d: 0.0055, y: 0.001 },
        { x: length * 0.65, w: 0.006, d: 0.0075, y: 0.0015 },
        { x: length * 0.9, w: 0.0082, d: 0.009, y: 0 },
        { x: length * 1.04, w: 0.0072, d: 0.007, y: -0.003 },
        { x: length * 1.1, w: 0.003, d: 0.003, y: -0.006 },
      ],
      12
    )
      .rotateZ(Math.atan2(axis.y, axis.x))
      .translate(root.x, root.y, 0),
    ...pair(
      () => ellipsoid([0.0075, 0.006, 0.0065], [0, 0, 0], 10, 8),
      tip.x - 0.006,
      tip.y - 0.002,
      0.0095
    ),
  ]);

  // Les oreilles : le pavillon, penché en arrière, et son ourlet.
  const ears = merge(
    [1, -1].flatMap(side => {
      const lobe = ellipsoid([0.015, 0.029, 0.006], [0, 0, 0], 12, 10);
      const rim = new THREE.TorusGeometry(0.019, 0.0035, 6, 18, Math.PI * 1.6);
      rim.rotateZ(-Math.PI * 0.3);
      rim.scale(0.75, 1.35, 1);
      rim.translate(0, 0.001, side * 0.004);
      return [lobe, rim].map(part => {
        part.rotateZ(0.18);
        part.rotateY(side * -0.35);
        part.translate(-0.012, -0.004, side * 0.097);
        return part;
      });
    })
  );

  // Les sourcils : un arc qui suit l'arcade, plus épais côté nez.
  const brows = merge(
    [1, -1].map(side => {
      const points = Array.from({ length: 7 }, (_, k) => {
        const z = 0.013 + (k / 6) * 0.034;
        const y = EYE.y + 0.02 + 0.006 * Math.sin((k / 6) * Math.PI * 0.9);
        return new THREE.Vector3(faceFront(y, z) + 0.001, y, side * z);
      });
      const brow = new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(points),
        12,
        0.0026,
        5
      );
      brow.scale(1, 0.75, 1);
      brow.translate(0, (EYE.y + 0.023) * 0.25, 0);
      return brow;
    })
  );

  // Les lèvres : la haute, plus fine, et la basse, plus pleine, courbées
  // comme l'arcade dentaire.
  const lip = (height: number, width: number, y: number) => {
    const part = ellipsoid([0.005, height, width], [0, 0, 0], 16, 8);
    const position = part.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      const z = position.getZ(i);
      position.setX(i, position.getX(i) - (0.5 * z * z) / width);
    }
    part.computeVertexNormals();
    part.translate(faceFront(y) - 0.0015, y, 0);
    return part;
  };
  const mouth = merge([
    lip(0.0036, 0.0205, MOUTHPIECE.y + 0.0045),
    lip(0.0045, 0.019, MOUTHPIECE.y - 0.0045),
  ]);

  return {
    head,
    eyes,
    mask,
    lens,
    snorkel,
    mouthguard,
    lips,
    capShell: capShell(CAP_RADIUS),
    capTrim: capTrim(CAP_RADIUS + 0.0025),
    earGuards,
    earHoles,
    hair: capShell(CAP_RADIUS - 0.002, hairEdge),
    nose,
    ears,
    brows,
    mouth,
  };
}
