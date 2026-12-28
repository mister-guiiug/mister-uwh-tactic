import * as THREE from 'three';

/**
 * CE QUE REFLÈTENT LES MATÉRIAUX (ADR 0052) : une piscine couverte, en
 * modèle réduit, passée au `PMREMGenerator` de three.js.
 *
 * Un matériau PBR sans carte d'environnement n'a rien à refléter : l'acier
 * des buts sortait presque noir, le carrelage mat comme du plâtre. La salle
 * est une boîte sombre, deux rangées de plafonniers et un sol couleur d'eau ;
 * il n'en faut pas plus pour qu'un reflet ait une direction et une couleur.
 * Aucun fichier HDR à télécharger. La scène garde la cible pour la libérer.
 */
export function natatoriumEnvironment(
  renderer: THREE.WebGLRenderer,
  colors: { walls: string; water: string; lamp: string }
): THREE.WebGLRenderTarget {
  const room = new THREE.Scene();
  const disposables: { dispose(): void }[] = [];
  const add = (
    geometry: THREE.BufferGeometry,
    material: THREE.MeshBasicMaterial
  ) => {
    disposables.push(geometry, material);
    const mesh = new THREE.Mesh(geometry, material);
    room.add(mesh);
    return mesh;
  };

  add(
    new THREE.BoxGeometry(60, 16, 40),
    new THREE.MeshBasicMaterial({ color: colors.walls, side: THREE.BackSide })
  ).position.y = 6;

  const water = add(
    new THREE.PlaneGeometry(40, 24),
    new THREE.MeshBasicMaterial({ color: colors.water })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = -1.9;

  // Les plafonniers : plus clairs que blanc, pour que le reflet les garde
  // après le tonnage.
  const lamp = new THREE.MeshBasicMaterial();
  lamp.color.set(colors.lamp).multiplyScalar(7);
  const panel = new THREE.PlaneGeometry(6, 1.2);
  disposables.push(lamp, panel);
  for (const z of [-6, 6]) {
    for (const x of [-18, -6, 6, 18]) {
      const mesh = new THREE.Mesh(panel, lamp);
      mesh.rotation.x = Math.PI / 2;
      mesh.position.set(x, 13.9, z);
      room.add(mesh);
    }
  }

  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(room, 0.04);
  pmrem.dispose();
  for (const d of disposables) d.dispose();
  return target;
}
