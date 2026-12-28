/**
 * LES BULLES (ADR 0052) : ce que rejettent les nageurs sous l'eau, qui
 * remonte et crève à la surface.
 *
 * Quelques centaines de sphères, dessinées en UN appel par un `InstancedMesh`
 * (la scène l'affiche, ce module ne tient que la simulation). Pas d'objet par
 * bulle : des tableaux plats, une case par place, recyclée à la surface. Le
 * hasard est injecté — les tests le fixent.
 */

/** D'où partent les bulles : la tête d'un nageur sous l'eau. */
export interface Emitter {
  x: number;
  y: number;
  z: number;
}

/** Une salve toutes les ~1,4 s par nageur, de une à trois bulles. */
const BURSTS_PER_SECOND = 0.7;
/** Sous ce seuil, le nageur respire en surface : pas de bulles. */
export const BREATH_DEPTH = 0.35;

export class BubbleField {
  /** x, y, z par place. */
  readonly position: Float32Array;
  readonly radius: Float32Array;
  readonly speed: Float32Array;
  readonly phase: Float32Array;
  readonly alive: Uint8Array;
  private next = 0;

  constructor(
    readonly capacity: number,
    private readonly random: () => number = Math.random
  ) {
    this.position = new Float32Array(capacity * 3);
    this.radius = new Float32Array(capacity);
    this.speed = new Float32Array(capacity);
    this.phase = new Float32Array(capacity);
    this.alive = new Uint8Array(capacity);
  }

  /** Le nombre de bulles en vol. */
  count(): number {
    let n = 0;
    for (let i = 0; i < this.capacity; i++) n += this.alive[i]!;
    return n;
  }

  /**
   * UNE PLACE : la suivante qui est libre, sinon la plus ancienne. Plein,
   * le champ vole la place d'une bulle déjà haute plutôt que de ne plus
   * rien émettre.
   */
  private slot(): number {
    for (let k = 0; k < this.capacity; k++) {
      const i = (this.next + k) % this.capacity;
      if (!this.alive[i]) {
        this.next = (i + 1) % this.capacity;
        return i;
      }
    }
    const i = this.next;
    this.next = (i + 1) % this.capacity;
    return i;
  }

  private emit(from: Emitter) {
    const i = this.slot();
    // Plus grosses que nature : une bulle de 1 cm ne fait pas un pixel vue
    // de la tribune, et c'est de là qu'on regarde le plus.
    const r = 0.015 + this.random() * 0.025;
    this.position[i * 3] = from.x + (this.random() - 0.5) * 0.12;
    this.position[i * 3 + 1] = from.y + (this.random() - 0.5) * 0.05;
    this.position[i * 3 + 2] = from.z + (this.random() - 0.5) * 0.12;
    this.radius[i] = r;
    // Une grosse bulle monte plus vite qu'une petite.
    this.speed[i] = 0.25 + r * 6 + this.random() * 0.06;
    this.phase[i] = this.random() * Math.PI * 2;
    this.alive[i] = 1;
  }

  /**
   * Avance de `dt` secondes : émettre, monter en ondulant, crever à
   * `surfaceY`. Un émetteur à moins de `BREATH_DEPTH` sous la surface
   * n'émet pas.
   */
  step(
    dt: number,
    emitters: readonly Emitter[],
    surfaceY: number,
    time: number
  ): void {
    for (const emitter of emitters) {
      if (emitter.y > surfaceY - BREATH_DEPTH) continue;
      if (this.random() >= dt * BURSTS_PER_SECOND) continue;
      const burst = 1 + Math.floor(this.random() * 3);
      for (let b = 0; b < burst; b++) this.emit(emitter);
    }
    for (let i = 0; i < this.capacity; i++) {
      if (!this.alive[i]) continue;
      const wobble = Math.sin(time * 5 + this.phase[i]!) * 0.05 * dt;
      this.position[i * 3] = this.position[i * 3]! + wobble;
      this.position[i * 3 + 2] =
        this.position[i * 3 + 2]! +
        Math.cos(time * 4 + this.phase[i]!) * 0.05 * dt;
      const y = this.position[i * 3 + 1]! + this.speed[i]! * dt;
      this.position[i * 3 + 1] = y;
      if (y >= surfaceY - this.radius[i]!) this.alive[i] = 0;
    }
  }

  /** Tout effacer : la phase change, les nageurs sautent ailleurs. */
  clear(): void {
    this.alive.fill(0);
  }
}
