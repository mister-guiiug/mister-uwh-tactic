import { z } from 'zod';

/**
 * La version du modèle d'une séance — celle du magasin de l'appareil, et
 * celle que la ligne de `seances` (0007) note à côté de `data`.
 */
export const SEANCE_VERSION = 1;

/** Les bornes d'une séance : de quoi tenir un entraînement, pas davantage. */
export const SEANCE_LIMITS = {
  name: 80,
  items: 20,
  note: 280,
  minutes: { min: 1, max: 60, default: 5 },
  /** Le bilan (ADR 0050) : une page, pas un journal. */
  bilan: 2000,
} as const;

/**
 * UNE PHASE DE LA SÉANCE : un schéma de la bibliothèque, désigné par son
 * identifiant — pas une copie. Le schéma corrigé après coup l'est aussi
 * dans la séance.
 */
export const seanceItemSchema = z.object({
  schemaId: z.string().min(1),
  minutes: z
    .number()
    .int()
    .min(SEANCE_LIMITS.minutes.min)
    .max(SEANCE_LIMITS.minutes.max),
  note: z.string().max(SEANCE_LIMITS.note),
});

export const seanceSchema = z.object({
  id: z.string().min(1),
  name: z.string().max(SEANCE_LIMITS.name),
  items: z.array(seanceItemSchema).max(SEANCE_LIMITS.items),
  /** ISO 8601, comme celui d'un schéma. */
  updatedAt: z.string(),
  /**
   * LE BILAN DE LA SÉANCE (ADR 0050) : ce qui a marché, ce qui reste à
   * travailler. Facultatif — une séance enregistrée avant lui reste valide —
   * et PRIVÉ : il voyage avec le compte, dans `data`, mais ni le lien (pour
   * modifier comme pour les joueurs) ni la feuille imprimée ne le portent.
   */
  bilan: z.string().max(SEANCE_LIMITS.bilan).optional(),
  /** ISO 8601 : la dernière retouche du bilan, pas de la séance. */
  bilanAt: z.string().optional(),
});

export const seancesSnapshotSchema = z.object({
  seances: z.array(seanceSchema),
});

export type SeanceItem = z.infer<typeof seanceItemSchema>;
export type Seance = z.infer<typeof seanceSchema>;
export type SeancesSnapshot = z.infer<typeof seancesSnapshotSchema>;

export function createSeance(
  id: string,
  name = '',
  now = new Date().toISOString()
): Seance {
  return {
    id,
    name: name.slice(0, SEANCE_LIMITS.name),
    items: [],
    updatedAt: now,
  };
}

/** La séance a-t-elle un bilan écrit ? Des espaces ne font pas un bilan. */
export const hasBilan = (seance: Seance) => !!seance.bilan?.trim();

/**
 * Les séances qui ont un bilan, la plus récemment écrite d'abord — l'instant
 * du bilan, pas celui de la séance : retoucher une consigne ne fait pas
 * remonter un vieux bilan.
 */
export function seancesWithBilan(seances: readonly Seance[]): Seance[] {
  const at = (seance: Seance) => seance.bilanAt ?? seance.updatedAt;
  return seances.filter(hasBilan).sort((a, b) => at(b).localeCompare(at(a)));
}

/**
 * Le bilan réécrit, borné et daté. Vidé, il disparaît du document avec sa
 * date : la séance redevient celle d'avant le bilan.
 */
export function withBilan(seance: Seance, text: string, now: string): Seance {
  const { bilan: _bilan, bilanAt: _bilanAt, ...rest } = seance;
  if (!text) return rest;
  return { ...rest, bilan: text.slice(0, SEANCE_LIMITS.bilan), bilanAt: now };
}

/** La durée prévue : la somme des phases, en minutes. */
export const totalMinutes = (seance: Seance) =>
  seance.items.reduce((sum, item) => sum + item.minutes, 0);

/** Une phase déplacée d'un cran ; aux bords, rien ne bouge. */
export function moveItem(
  items: readonly SeanceItem[],
  from: number,
  to: number
) {
  if (from === to || to < 0 || to >= items.length || !items[from]) {
    return [...items];
  }
  const next = [...items];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved!);
  return next;
}
