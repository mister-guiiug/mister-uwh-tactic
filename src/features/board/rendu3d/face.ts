import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loft } from './body.ts';

/**
 * LE VISAGE DES NAGEURS.
 *
 * Repère de la tête : le centre du crâne à l'origine, le visage vers +x, le
 * sommet vers +y, l'oreille gauche vers +z. Couché, le nageur relève la
 * tête pour voir devant : ce repère est celui du corps, décalé jusqu'au
 * centre du crâne. Debout, c'est celui du monde.
 *
 * Le crâne est une sphère aplatie par son groupe (`SKULL_SCALE`) : 23 cm
 * d'avant en arrière, 24 du menton au sommet, 19 de large. Tout le reste —
 * yeux, masque, tuba — est posé dans le repère non aplati, aux coordonnées
 * finales, pour garder des yeux ronds.
 *
 * Sous l'eau, le visage est surtout un masque : une vitre, une jupe de
 * silicone qui la relie au visage et couvre le nez, la sangle derrière la
 * tête ; le tuba descend le long de la joue jusqu'à l'embout, dans la
 * bouche. Derrière la vitre, les yeux.
 */
export const SKULL_RADIUS = 0.12;
export const SKULL_SCALE = [0.94, 1, 0.8] as const;

/** Les yeux : globes de 12 mm, à 3,3 cm de l'axe, un peu au-dessus du centre. */
export const EYE = { radius: 0.012, x: 0.1, y: 0.015, z: 0.033 } as const;

/** La vitre du masque, devant les yeux ; la jupe la relie au visage. */
export const LENS = { x: 0.129, y: 0.015, halfWidth: 0.064, halfHeight: 0.032 };

/** L'embout, entre les lèvres ; le tube rejoint le bas du tuba. */
export const MOUTHPIECE = { x: 0.108, y: -0.068 } as const;

/**
 * Le tuba, dans le repère de la tête : un tube de 34 cm le long de la joue
 * gauche, penché vers l'arrière. `bottom` est son bout bas, là où le tube
 * de l'embout le rejoint.
 */
export const SNORKEL = {
  length: 0.34,
  radius: 0.014,
  tilt: 0.45,
  centre: [-0.05, 0.12, -0.11] as const,
};

export function snorkelBottom(): THREE.Vector3 {
  const [x, y, z] = SNORKEL.centre;
  const half = SNORKEL.length / 2;
  return new THREE.Vector3(
    x + half * Math.sin(SNORKEL.tilt),
    y - half * Math.cos(SNORKEL.tilt),
    z
  );
}

/** Le tube part de l'embout, longe la mâchoire et remonte au bas du tuba. */
export function hosePath(): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3([
    new THREE.Vector3(MOUTHPIECE.x + 0.004, MOUTHPIECE.y, -0.012),
    new THREE.Vector3(0.1, MOUTHPIECE.y - 0.01, -0.055),
    new THREE.Vector3(0.065, -0.062, -0.095),
    snorkelBottom(),
  ]);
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
function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  for (const part of parts) {
    part.deleteAttribute('uv');
    if (!part.getAttribute('normal')) part.computeVertexNormals();
  }
  const merged = mergeGeometries(parts);
  if (!merged) throw new Error('merge : pièces incompatibles');
  parts.forEach(part => part.dispose());
  return merged;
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
  const geometry = new THREE.SphereGeometry(EYE.radius, 16, 12);
  geometry.rotateZ(-Math.PI / 2);
  const position = geometry.getAttribute('position');
  const color = new Float32Array(position.count * 3);
  const p = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i).normalize();
    // Le cosinus de l'angle au regard : la pupille sous 16°, l'iris sous 40°.
    const tint =
      p.x > Math.cos(0.28)
        ? colors.pupil
        : p.x > Math.cos(0.7)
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

export interface FaceGeometries {
  /** Le crâne et la mâchoire, dans le repère aplati par `SKULL_SCALE`. */
  head: THREE.BufferGeometry;
  /** Les deux yeux, à couleurs de sommets. */
  eyes: THREE.BufferGeometry;
  /** Le cadre, la jupe et la poche du nez. */
  mask: THREE.BufferGeometry;
  /** La vitre, à dessiner transparente. */
  lens: THREE.BufferGeometry;
  /** Le tube, l'embout et son raccord. */
  snorkel: THREE.BufferGeometry;
  /** Le visage nu de l'arbitre de bord. */
  nose: THREE.BufferGeometry;
  ears: THREE.BufferGeometry;
  brows: THREE.BufferGeometry;
  mouth: THREE.BufferGeometry;
}

export function faceGeometries(colors: EyeColors): FaceGeometries {
  const [sx, sy, sz] = SKULL_SCALE;
  // La mâchoire et le menton, exprimés avant l'aplatissement du groupe :
  // une fois aplatie, elle avance jusqu'à 10,7 cm et descend à 12,5.
  const jaw = ellipsoid(
    [0.062 / sx, 0.05 / sy, 0.066 / sz],
    [0.045 / sx, -0.075 / sy, 0]
  );
  const head = merge([new THREE.SphereGeometry(SKULL_RADIUS, 24, 16), jaw]);

  const eyes = merge(pair(() => eyeball(colors), EYE.x, EYE.y, EYE.z));

  // La jupe : un anneau de silicone du visage (où elle s'enfonce) à la
  // vitre ; ouvert aux deux bouts, sinon il cacherait les yeux.
  const skirt = loft(
    [
      {
        x: 0.075,
        w: LENS.halfWidth - 0.004,
        d: LENS.halfHeight - 0.002,
        y: LENS.y,
      },
      { x: LENS.x - 0.004, w: LENS.halfWidth, d: LENS.halfHeight, y: LENS.y },
    ],
    24,
    { caps: false }
  );
  const frame = new THREE.TorusGeometry(1, 0.14, 6, 32);
  frame.rotateY(Math.PI / 2);
  frame.scale(0.06, LENS.halfHeight, LENS.halfWidth);
  frame.translate(LENS.x, LENS.y, 0);
  const nosePocket = ellipsoid([0.017, 0.02, 0.014], [0.113, -0.026, 0]);
  const mask = merge([skirt, frame, nosePocket]);

  const lens = new THREE.CircleGeometry(1, 32);
  lens.rotateY(Math.PI / 2);
  lens.scale(1, LENS.halfHeight, LENS.halfWidth);
  lens.translate(LENS.x, LENS.y, 0);

  const barrel = new THREE.CylinderGeometry(
    SNORKEL.radius,
    SNORKEL.radius,
    SNORKEL.length,
    10
  );
  barrel.rotateZ(SNORKEL.tilt);
  barrel.translate(...SNORKEL.centre);
  const hose = new THREE.TubeGeometry(hosePath(), 16, 0.009, 8);
  const flange = ellipsoid(
    [0.01, 0.016, 0.028],
    [MOUTHPIECE.x, MOUTHPIECE.y, 0]
  );
  const snorkel = merge([barrel, hose, flange]);

  const nose = new THREE.ConeGeometry(0.013, 0.034, 10);
  nose.rotateZ(-Math.PI / 2);
  nose.scale(1, 1, 0.8);
  nose.translate(0.118, -0.018, 0);

  const ears = merge(
    pair(
      () => ellipsoid([0.018, 0.03, 0.009], [0, 0, 0], 12, 8),
      -0.005,
      0,
      0.095
    )
  );
  const brows = merge(
    pair(
      () => {
        const brow = new THREE.CapsuleGeometry(0.004, 0.022, 2, 6);
        brow.rotateX(Math.PI / 2);
        return brow;
      },
      0.106,
      0.037,
      0.033
    )
  );
  const mouth = new THREE.CapsuleGeometry(0.0035, 0.026, 2, 6);
  mouth.rotateX(Math.PI / 2);
  mouth.translate(0.106, -0.058, 0);

  return { head, eyes, mask, lens, snorkel, nose, ears, brows, mouth };
}
