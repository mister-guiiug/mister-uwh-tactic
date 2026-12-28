import * as THREE from 'three';

/**
 * LE CARRELAGE EN PBR (ADR 0052) : couleur, relief et rugosité d'un
 * carrelage, calculés et non téléchargés.
 *
 * Un fichier d'images aurait pesé plus lourd que tout le reste de l'effet, et
 * la vue 3D se charge à la demande, parfois au bord d'un bassin. Le motif est
 * une grille de carreaux séparés de joints : le carreau est lisse et brillant,
 * le joint creux et mat, chaque carreau à peine plus clair ou plus sombre que
 * son voisin. Le relief devient une carte de normales par différences finies.
 *
 * Le calcul rend des tableaux d'octets (`tileMaps`, que les tests lisent) ;
 * `tileTextures` les habille en `DataTexture` répétables.
 */
export interface TileSpec {
  /** Côté de l'image, en pixels. */
  size: number;
  /** Carreaux par côté de l'image. */
  tiles: number;
  /** Largeur du joint, en fraction du carreau. */
  grout: number;
  color: string;
  groutColor: string;
  /** Écart de clarté d'un carreau à l'autre (0 à 1). */
  jitter: number;
  roughTile: number;
  roughGrout: number;
  /** La force du relief dans la carte de normales. */
  bump: number;
}

export interface TileMaps {
  size: number;
  /** RGBA, sRGB. */
  albedo: Uint8Array;
  /** RGBA, normale en espace tangent, codée sur [0, 255]. */
  normal: Uint8Array;
  /** RGBA ; three.js lit la rugosité dans le canal VERT. */
  roughness: Uint8Array;
}

/** Un hasard déterministe par carreau : la même image à chaque ouverture. */
function hash(x: number, y: number): number {
  const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return h - Math.floor(h);
}

/**
 * LA HAUTEUR en un point de l'image (coordonnées en carreaux) : 1 sur le
 * carreau, 0 au fond du joint, et un chanfrein entre les deux — un bord
 * franc ne donnerait qu'une ligne de normales, invisible de loin.
 */
function height(u: number, v: number, grout: number): number {
  const fu = u - Math.floor(u);
  const fv = v - Math.floor(v);
  const edge = Math.min(fu, 1 - fu, fv, 1 - fv);
  const half = grout / 2;
  const t = Math.min(1, Math.max(0, (edge - half) / (half * 1.5)));
  return t * t * (3 - 2 * t);
}

const channels = (hex: string) => {
  const c = new THREE.Color(hex);
  return [c.r * 255, c.g * 255, c.b * 255] as const;
};

export function tileMaps(spec: TileSpec): TileMaps {
  const { size, tiles, grout } = spec;
  const n = size * size * 4;
  const albedo = new Uint8Array(n);
  const normal = new Uint8Array(n);
  const roughness = new Uint8Array(n);
  const tile = channels(spec.color);
  const joint = channels(spec.groutColor);
  const scale = tiles / size;
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      h[y * size + x] = height((x + 0.5) * scale, (y + 0.5) * scale, grout);
    }
  }
  // Le motif se répète : les voisins d'un bord sont pris au bord opposé.
  const at = (x: number, y: number) =>
    h[((y + size) % size) * size + ((x + size) % size)]!;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const k = h[y * size + x]!;
      const cell = hash(
        Math.floor((x + 0.5) * scale),
        Math.floor((y + 0.5) * scale)
      );
      const shade = 1 + (cell - 0.5) * 2 * spec.jitter;
      const grain = 1 + (hash(x, y) - 0.5) * 0.03;
      for (let c = 0; c < 3; c++) {
        const value = (joint[c]! + (tile[c]! * shade - joint[c]!) * k) * grain;
        albedo[i + c] = Math.max(0, Math.min(255, Math.round(value)));
      }
      albedo[i + 3] = 255;

      const dx = (at(x + 1, y) - at(x - 1, y)) * spec.bump;
      const dy = (at(x, y + 1) - at(x, y - 1)) * spec.bump;
      const len = Math.hypot(dx, dy, 1);
      normal[i] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      normal[i + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      normal[i + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
      normal[i + 3] = 255;

      const r = spec.roughGrout + (spec.roughTile - spec.roughGrout) * k;
      const g = Math.round(Math.min(1, Math.max(0, r)) * 255);
      roughness[i] = g;
      roughness[i + 1] = g;
      roughness[i + 2] = g;
      roughness[i + 3] = 255;
    }
  }
  return { size, albedo, normal, roughness };
}

/** Les cartes déjà calculées : un bassin reconstruit ne les refait pas. */
const cache = new Map<string, TileMaps>();

export interface TileTextures {
  map: THREE.DataTexture;
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
}

function texture(data: Uint8Array, size: number, srgb: boolean) {
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

/**
 * Trois textures répétées `repeat` fois. Chaque appel rend des textures
 * neuves (chaque paroi a sa répétition), mais les octets sont partagés.
 */
export function tileTextures(
  spec: TileSpec,
  repeat: [number, number]
): TileTextures {
  const key = JSON.stringify(spec);
  let maps = cache.get(key);
  if (!maps) {
    maps = tileMaps(spec);
    cache.set(key, maps);
  }
  const set = {
    map: texture(maps.albedo, maps.size, true),
    normalMap: texture(maps.normal, maps.size, false),
    roughnessMap: texture(maps.roughness, maps.size, false),
  };
  for (const t of Object.values(set)) t.repeat.set(repeat[0], repeat[1]);
  return set;
}
