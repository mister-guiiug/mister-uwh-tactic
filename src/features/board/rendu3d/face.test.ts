import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  CAP_RADIUS,
  capNumberPatch,
  capEdge,
  EAR_GUARD,
  EYE,
  eyelids,
  eyeball,
  FRAME,
  FRAME_OUTLINE,
  faceFront,
  faceGeometries,
  hairEdge,
  insideOutline,
  LENS_OUTLINE,
  LIPS,
  MOUTHPIECE,
  SKULL_RADIUS,
  SKULL_SCALE,
  SNORKEL_RADIUS,
  STRAP,
  snorkelPath,
  strapPath,
} from './face.ts';

const colors = {
  white: new THREE.Color(1, 1, 1),
  iris: new THREE.Color(0, 1, 0),
  pupil: new THREE.Color(0, 0, 0),
};

/** Le carré de la distance au centre du crâne, rapportée à son ellipsoïde. */
const inSkull = (x: number, y: number, z: number) =>
  (x / (SKULL_RADIUS * SKULL_SCALE[0])) ** 2 +
  (y / (SKULL_RADIUS * SKULL_SCALE[1])) ** 2 +
  (z / (SKULL_RADIUS * SKULL_SCALE[2])) ** 2;

/** Les sommets d'une géométrie, en coordonnées finales (`scale` : le groupe). */
function vertices(
  geometry: THREE.BufferGeometry,
  scale: readonly [number, number, number] = [1, 1, 1]
) {
  const position = geometry.getAttribute('position');
  return Array.from({ length: position.count }, (_, i) =>
    new THREE.Vector3()
      .fromBufferAttribute(position, i)
      .multiply(new THREE.Vector3(...scale))
  );
}

describe('le visage', () => {
  it('colore l’œil : pupille au centre du regard, iris autour, blanc derrière', () => {
    const geometry = eyeball(colors);
    const position = geometry.getAttribute('position');
    const color = geometry.getAttribute('color');
    const p = new THREE.Vector3();
    const seen = new Set<string>();
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i).normalize();
      const rgb = [color.getX(i), color.getY(i), color.getZ(i)].join(',');
      seen.add(rgb);
      if (p.x > 0.99) expect(rgb).toBe('0,0,0');
      if (p.x < 0) expect(rgb).toBe('1,1,1');
    }
    // Les trois teintes : sans la rotation du pôle vers le regard, l'iris
    // n'aurait qu'une poignée de sommets, en carré.
    expect(seen).toEqual(new Set(['0,0,0', '0,1,0', '1,1,1']));
    let iris = 0;
    for (let i = 0; i < position.count; i++) {
      if (color.getY(i) === 1 && color.getX(i) === 0) iris++;
    }
    expect(iris).toBeGreaterThanOrEqual(16);
  });

  it('enchâsse les yeux dans le crâne', () => {
    expect(inSkull(EYE.x, EYE.y, EYE.z)).toBeLessThan(1);
    expect(inSkull(EYE.x + EYE.radius, EYE.y, EYE.z)).toBeGreaterThan(1);
  });
});

describe('un visage humain', () => {
  /** Du centre de l'œil, dans une direction : la paupière l'arrête-t-elle ? */
  function lidCovers(elevation: number, azimuth = 0) {
    const lids = new THREE.Mesh(
      eyelids(),
      new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })
    );
    const direction = new THREE.Vector3(
      Math.cos(elevation) * Math.cos(azimuth),
      Math.sin(elevation),
      Math.cos(elevation) * Math.sin(azimuth)
    );
    const ray = new THREE.Raycaster(new THREE.Vector3(), direction);
    const hit = ray.intersectObject(lids).length > 0;
    lids.geometry.dispose();
    return hit;
  }

  it('ouvre l’œil en amande entre deux paupières', () => {
    // Droit devant : la pupille et le milieu de l'iris à découvert.
    for (const elevation of [-0.3, -0.15, 0, 0.15, 0.3]) {
      expect(lidCovers(elevation)).toBe(false);
    }
    // Le haut et le bas du globe couverts.
    expect(lidCovers(0.6)).toBe(true);
    expect(lidCovers(-0.6)).toBe(true);
    // Vers le coin de l'œil, l'ouverture se resserre.
    expect(lidCovers(0.25, 1.1)).toBe(true);
    expect(lidCovers(-0.3, 1.1)).toBe(true);
    expect(lidCovers(-0.05, 1.1)).toBe(false);
  });

  it('loge les yeux sous l’arcade, dans leur orbite', () => {
    // Au-dessus de l'œil, l'arcade avance jusqu'à son milieu.
    expect(faceFront(EYE.y + 0.021, EYE.z)).toBeGreaterThan(
      EYE.x + EYE.radius * 0.4
    );
    // Autour du globe, l'orbite le dégage : sur tout son pourtour, le
    // visage est derrière son équateur.
    for (const [dy, dz] of [
      [EYE.radius, 0],
      [-EYE.radius, 0],
      [0, EYE.radius],
      [0, -EYE.radius],
    ] as const) {
      expect(faceFront(EYE.y + dy, EYE.z + dz)).toBeLessThan(EYE.x);
    }
  });

  it('donne à l’arbitre de bord un nez qui saille, symétrique', () => {
    const face = faceGeometries(colors);
    const nose = vertices(face.nose);
    const front = Math.max(...nose.map(p => p.x));
    expect(front - faceFront(-0.026)).toBeGreaterThan(0.012);
    expect(Math.max(...nose.map(p => p.z))).toBeCloseTo(
      -Math.min(...nose.map(p => p.z)),
      3
    );
    Object.values(face).forEach(g => g.dispose());
  });

  it('dégage le front sous les cheveux et couvre la nuque', () => {
    // Devant, la ligne des cheveux passe au-dessus des sourcils.
    expect(hairEdge(1) * CAP_RADIUS).toBeGreaterThan(EYE.y + 0.04);
    // Sur le côté, au-dessus de l'oreille ; derrière, jusqu'à la nuque.
    expect(hairEdge(0) * CAP_RADIUS).toBeGreaterThan(0.025);
    expect(hairEdge(-1)).toBeLessThan(-0.3);
  });
});

describe('le masque à deux verres', () => {
  it('met chaque œil derrière son verre, le regard entier', () => {
    // Le contour est mesuré depuis la hauteur des yeux.
    for (const [du, dv] of [
      [0, 0],
      [EYE.radius, 0],
      [-EYE.radius, 0],
      [0, EYE.radius],
      [0, -EYE.radius],
    ] as const) {
      expect(insideOutline(LENS_OUTLINE, EYE.z + du, dv)).toBe(true);
    }
    // Les verres devant les yeux, dans l'épaisseur du cadre.
    expect(FRAME.lens).toBeGreaterThan(EYE.x + EYE.radius);
    expect(FRAME.lens).toBeGreaterThan(FRAME.back);
    expect(FRAME.lens).toBeLessThan(FRAME.back + FRAME.depth);
  });

  it('sépare les deux verres par un pont, devant le nez', () => {
    // Aucun point du verre sur l'axe ni au-delà : entre les deux, le cadre.
    const inner = Math.min(...LENS_OUTLINE.map(([u]) => u));
    expect(inner).toBeGreaterThan(0.005);
    for (let v = -0.02; v <= 0.045; v += 0.005) {
      expect(insideOutline(LENS_OUTLINE, 0, v)).toBe(false);
    }
    // Chaque verre tient dans le cadre.
    for (const [u, v] of LENS_OUTLINE) {
      expect(insideOutline(FRAME_OUTLINE, u, v)).toBe(true);
      expect(insideOutline(FRAME_OUTLINE, -u, v)).toBe(true);
    }
  });

  it('dessine deux verres symétriques, tournés vers l’avant', () => {
    const face = faceGeometries(colors);
    const lens = vertices(face.lens);
    for (const p of lens) expect(p.x).toBeCloseTo(FRAME.lens);
    // Rien sur l'axe du nez : deux verres, pas un.
    expect(lens.every(p => Math.abs(p.z) > 0.005)).toBe(true);
    expect(lens.filter(p => p.z > 0)).toHaveLength(lens.length / 2);
    const normal = face.lens.getAttribute('normal');
    expect(normal.getX(0)).toBeCloseTo(1);
    Object.values(face).forEach(g => g.dispose());
  });
});

describe('la sangle du masque', () => {
  it('part des boucles, reste sur le bonnet et passe au-dessus des coques', () => {
    const path = strapPath();
    expect(path.getPoint(0).x).toBeGreaterThan(FRAME.back - 0.02);
    expect(path.getPoint(1).x).toBeGreaterThan(FRAME.back - 0.02);
    const flat = new THREE.Vector3();
    for (let t = 0.1; t <= 0.9; t += 0.02) {
      const p = path.getPoint(t);
      flat.set(
        p.x / SKULL_SCALE[0],
        p.y / SKULL_SCALE[1],
        p.z / SKULL_SCALE[2]
      );
      expect(flat.length()).toBeGreaterThan(CAP_RADIUS + STRAP.radius * 0.5);
      // Au droit d'une coque (vue de côté), la sangle passe au-dessus.
      const over =
        Math.abs(p.x - EAR_GUARD.x) < EAR_GUARD.radius &&
        Math.abs(p.z) > EAR_GUARD.z - 0.02;
      if (over) {
        expect(p.y - STRAP.radius * 1.4).toBeGreaterThan(
          EAR_GUARD.y + EAR_GUARD.radius * 1.15
        );
      }
    }
  });
});

describe('le tuba et le protège-dents', () => {
  it('monte au-dessus de la tête et finit dans l’embout', () => {
    const path = snorkelPath();
    expect(path.getPoint(0).y).toBeGreaterThan(SKULL_RADIUS + 0.1);
    // Le bout du tube est dans le manchon de l'embout, devant la joue.
    const end = path.getPoint(1);
    const face = faceGeometries(colors);
    const sleeve = vertices(face.mouthguard);
    const nearest = Math.min(...sleeve.map(p => p.distanceTo(end)));
    expect(nearest).toBeLessThan(SNORKEL_RADIUS * 1.3);
    expect(end.x).toBeGreaterThan(faceFront(end.y));
    Object.values(face).forEach(g => g.dispose());
  });

  it('fait entrer l’embout entre les lèvres, qui le serrent', () => {
    const face = faceGeometries(colors);
    const sleeve = vertices(face.mouthguard);
    // L'embout passe les lèvres et entre dans la bouche : le centre de son
    // dernier anneau est derrière elles.
    const tip = sleeve
      .slice(-11)
      .reduce((sum, p) => sum.add(p), new THREE.Vector3())
      .divideScalar(11);
    expect(tip.x).toBeLessThan(MOUTHPIECE.x - 0.004);
    expect(tip.y).toBeCloseTo(MOUTHPIECE.y, 2);
    expect(tip.z).toBeCloseTo(0, 2);
    // Les derniers anneaux du manchon (24 segments de 11 sommets) : le bout
    // qui entre dans la bouche, pas le coude devant la joue.
    const through = sleeve.filter(
      (p, i) => i >= 18 * 11 && Math.abs(p.x - MOUTHPIECE.x) < 0.003
    );
    expect(through.length).toBeGreaterThan(5);
    for (const p of through) {
      expect(Math.abs(p.y - MOUTHPIECE.y)).toBeLessThan(LIPS.height);
      expect(Math.abs(p.z)).toBeLessThan(LIPS.width);
    }
    // Les lèvres, symétriques, posées sur le visage.
    const lips = vertices(face.lips);
    expect(Math.max(...lips.map(p => p.z))).toBeCloseTo(
      -Math.min(...lips.map(p => p.z)),
      3
    );
    Object.values(face).forEach(g => g.dispose());
  });
  it('longe la tempe par-dessus le bonnet, sans traverser la tête', () => {
    const path = snorkelPath();
    const cap = new THREE.Vector3();
    for (let t = 0.05; t < 0.75; t += 0.05) {
      const p = path.getPoint(t);
      // Dans le repère aplati du bonnet, le tube en entier reste dehors.
      cap.set(p.x / SKULL_SCALE[0], p.y / SKULL_SCALE[1], p.z / SKULL_SCALE[2]);
      expect(cap.length() * SKULL_SCALE[2]).toBeGreaterThan(
        CAP_RADIUS * SKULL_SCALE[2] + SNORKEL_RADIUS * 0.8
      );
    }
    // Plus bas, il passe sous la pommette, hors du crâne.
    for (let t = 0.75; t < 0.95; t += 0.05) {
      const p = path.getPoint(t);
      expect(inSkull(p.x, p.y, p.z)).toBeGreaterThan(1);
    }
  });
});

describe('la bouche et le menton', () => {
  it('pose la bouche sur le visage', () => {
    expect(faceFront(MOUTHPIECE.y)).toBeCloseTo(MOUTHPIECE.x, 2);
  });

  it('raccorde la mâchoire au crâne sans pli ni seconde boule', () => {
    // Le profil du visage, du milieu des yeux au menton : sa courbure ne
    // saute pas (un pli net la faisait bondir au raccord).
    const xs: number[] = [];
    for (let y = 0; y >= -0.11; y -= 0.005) xs.push(faceFront(y));
    for (let i = 1; i < xs.length - 1; i++) {
      expect(Math.abs(xs[i - 1]! - 2 * xs[i]! + xs[i + 1]!)).toBeLessThan(
        0.0025
      );
    }
    // Le menton ne dépasse pas le bas du nez : pas de museau.
    expect(Math.max(...xs.slice(12))).toBeLessThan(faceFront(-0.03));
  });
});

describe('le bonnet de water-polo', () => {
  it('laisse les verres libres', () => {
    const face = faceGeometries(colors);
    for (const p of vertices(face.capShell, SKULL_SCALE)) {
      if (p.x < EYE.x) continue;
      expect(insideOutline(LENS_OUTLINE, Math.abs(p.z), p.y - EYE.y)).toBe(
        false
      );
    }
    Object.values(face).forEach(g => g.dispose());
  });

  it('couvre les oreilles et descend à la nuque', () => {
    // Une oreille : sur le côté, un peu en arrière, jusqu'à 3 cm sous le centre.
    const ear = new THREE.Vector3(-0.005, -0.03, 0.095)
      .divide(new THREE.Vector3(...SKULL_SCALE))
      .normalize();
    expect(ear.y).toBeGreaterThan(capEdge(ear.x));
    // La nuque, derrière, à mi-hauteur.
    expect(Math.sin(-0.5)).toBeGreaterThan(capEdge(-1));
    // Devant, il s'arrête au-dessus du milieu des verres.
    expect(capEdge(1) * CAP_RADIUS).toBeGreaterThan(EYE.y + 0.02);
  });

  it('tourne ses faces vers l’extérieur', () => {
    const face = faceGeometries(colors);
    const position = face.capShell.getAttribute('position');
    const index = face.capShell.getIndex()!;
    const [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3());
    const normal = new THREE.Vector3();
    let checked = 0;
    for (let i = 0; i < index.count; i += 3) {
      a!.fromBufferAttribute(position, index.getX(i));
      b!.fromBufferAttribute(position, index.getX(i + 1));
      c!.fromBufferAttribute(position, index.getX(i + 2));
      normal.subVectors(b!, a!).cross(c!.clone().sub(a!));
      if (normal.length() < 1e-9) continue; // le sommet, dégénéré
      checked++;
      expect(normal.dot(a!)).toBeGreaterThan(0);
    }
    expect(checked).toBeGreaterThan(500);
    Object.values(face).forEach(g => g.dispose());
  });

  it('pose les coques sur le bonnet, leurs trous sur la face extérieure', () => {
    const face = faceGeometries(colors);
    // Le côté du bonnet, à la hauteur de la coque.
    const side = CAP_RADIUS * SKULL_SCALE[2];
    const guards = vertices(face.earGuards).filter(
      p =>
        Math.abs(p.y - EAR_GUARD.y) < 0.02 && Math.abs(p.x - EAR_GUARD.x) < 0.02
    );
    const outer = Math.max(...guards.map(p => p.z));
    expect(outer).toBeGreaterThan(side);
    const holes = vertices(face.earHoles);
    for (const p of holes) expect(Math.abs(p.z)).toBeGreaterThan(outer);
    expect(holes.filter(p => p.z > 0)).toHaveLength(holes.length / 2);
    Object.values(face).forEach(g => g.dispose());
  });
});

describe('le numéro du bonnet', () => {
  it('se lit à l’endroit de chaque côté, vu de dehors', () => {
    const patch = capNumberPatch();
    const position = patch.getAttribute('position');
    const uv = patch.getAttribute('uv');
    const half = position.count / 2;
    // Vu de dehors, la droite du lecteur : vers l'avant du côté gauche (+z),
    // vers l'arrière du côté droit (−z). Le haut du chiffre, en haut.
    for (const [start, right] of [
      [0, 1],
      [half, -1],
    ] as const) {
      const first = start;
      const last = start + half - 1;
      expect(Math.sign(position.getZ(first))).toBe(start === 0 ? 1 : -1);
      // Le premier sommet est en haut à droite (u = 1, v = 1), le dernier
      // en bas à gauche.
      expect(uv.getX(first)).toBeCloseTo(1);
      expect(uv.getY(first)).toBeCloseTo(1);
      expect(uv.getX(last)).toBeCloseTo(0);
      expect(uv.getY(last)).toBeCloseTo(0);
      expect(Math.sign(position.getX(first) - position.getX(last))).toBe(right);
      expect(position.getY(first)).toBeGreaterThan(position.getY(last));
    }
    patch.dispose();
  });

  it('tourne ses faces vers l’extérieur, sur la calotte', () => {
    const patch = capNumberPatch();
    const position = patch.getAttribute('position');
    const index = patch.getIndex()!;
    const [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3());
    for (let i = 0; i < index.count; i += 3) {
      a!.fromBufferAttribute(position, index.getX(i));
      b!.fromBufferAttribute(position, index.getX(i + 1));
      c!.fromBufferAttribute(position, index.getX(i + 2));
      const normal = b!.clone().sub(a!).cross(c!.clone().sub(a!));
      expect(normal.dot(a!)).toBeGreaterThan(0);
    }
    for (let i = 0; i < position.count; i++) {
      const p = new THREE.Vector3().fromBufferAttribute(position, i);
      expect(p.length()).toBeGreaterThan(CAP_RADIUS);
      expect(p.length()).toBeLessThan(CAP_RADIUS + 0.003);
    }
    patch.dispose();
  });

  it('laisse libres la sangle et la couture', () => {
    const patch = vertices(capNumberPatch(), SKULL_SCALE);
    // La couture (un tube de 3 mm) : le plan médian. Le carreau s'en écarte
    // de 2 cm au moins.
    expect(Math.min(...patch.map(p => Math.abs(p.z)))).toBeGreaterThan(0.02);
    // La sangle passe dessous : au droit du carreau, tout son tube est plus
    // bas que le bas du numéro.
    const low = Math.min(...patch.map(p => p.y));
    const xs = patch.map(p => p.x);
    const [front, back] = [Math.max(...xs), Math.min(...xs)];
    const strap = strapPath();
    for (let t = 0; t <= 1; t += 0.01) {
      const p = strap.getPoint(t);
      if (p.x > front || p.x < back) continue;
      expect(p.y + STRAP.radius * 1.4).toBeLessThan(low);
    }
  });
});

describe('les géométries', () => {
  it('fond chaque matériau en une géométrie, normales comprises', () => {
    const face = faceGeometries(colors);
    for (const geometry of [
      face.head,
      face.mask,
      face.capTrim,
      face.earGuards,
      face.earHoles,
      face.ears,
    ]) {
      expect(geometry.getAttribute('normal')).toBeDefined();
      expect(geometry.getAttribute('uv')).toBeUndefined();
    }
    expect(face.eyes.getAttribute('color')).toBeDefined();
    // Deux yeux, symétriques.
    face.eyes.computeBoundingBox();
    const box = face.eyes.boundingBox!;
    expect(box.max.z).toBeCloseTo(-box.min.z);
    expect(box.max.z).toBeCloseTo(EYE.z + EYE.radius, 3);
    Object.values(face).forEach(g => g.dispose());
  });
});
