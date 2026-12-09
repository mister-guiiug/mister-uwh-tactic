import { listKeys, readRaw } from '@mister-guiiug/dev-pwa-config/storage';
import type { Tactic } from '../features/board/model.ts';

/**
 * LA PLACE SUR L'APPAREIL (ADR 0048).
 *
 * Sans compte, la bibliothèque, les séances et le brouillon vivent dans le
 * `localStorage`. Ce stockage, d'environ 5 Mo, est celui de l'ORIGINE
 * `mister-guiiug.github.io` : la vingtaine d'applications de la famille se le
 * partagent. Plein, il refuse l'écriture — `QuotaExceededError` —, et le socle
 * avale l'exception (`storage.js`, `writeRaw` rend `false`). L'écran disait
 * pourtant « Enregistré », et le schéma disparaissait au rechargement.
 *
 * `save` du magasin versionné rend ce booléen ; l'application ne le lisait pas.
 * Les étagères le rendent désormais (`local.ts`), le brouillon aussi
 * (`board/store.ts`). Ce module fait le reste : prévenir l'écran quand une
 * écriture n'a pas pris, et mesurer la place occupée.
 */

/** L'espace de l'application dans le `localStorage` partagé. */
export const ESPACE = 'mister-uwh-tactic';

/** Ce dont l'écriture compte pour l'utilisateur. */
export type DeviceWrite = 'schema' | 'seance' | 'brouillon';

/**
 * LE PORT A ÉCHOUÉ, ET LE DIT. Une promesse rejetée, pas une exception levée
 * au milieu d'un magasin : les magasins de l'écran attrapent déjà les refus
 * de leur port (`useSchemas.save` restaure l'état d'avant). Le message reste
 * en français, comme les autres refus du backend ; l'écran, lui, dit le sien
 * dans la langue choisie.
 */
export class DeviceFullError extends Error {
  readonly what: DeviceWrite;

  constructor(what: DeviceWrite) {
    super('Non enregistré : la place manque sur cet appareil.');
    this.name = 'DeviceFullError';
    this.what = what;
  }
}

export const isDeviceFull = (error: unknown): error is DeviceFullError =>
  error instanceof DeviceFullError;

/** Ce que l'écran reçoit : quoi n'a pas été écrit, et le schéma en jeu. */
export interface DeviceFull {
  what: DeviceWrite;
  /** Le schéma qui n'a pas pu être écrit : l'export l'emporte avec lui. */
  tactic?: Tactic;
}

const ecouteurs = new Set<(event: DeviceFull) => void>();

/**
 * UN ÉPISODE DE STOCKAGE PLEIN : ouvert à la première alerte, refermé par
 * une écriture du brouillon qui a pris. Le brouillon s'écrit à chaque geste
 * du tableau ; il n'alerte qu'une fois par épisode — et pas du tout si un
 * enregistrement vient de le dire. Un schéma ou une séance, gestes voulus,
 * alertent à chaque fois.
 */
let episode = false;

/** S'abonner aux écritures refusées ; rend de quoi se désabonner. */
export function onDeviceFull(listener: (event: DeviceFull) => void) {
  ecouteurs.add(listener);
  return () => {
    ecouteurs.delete(listener);
  };
}

/** Une écriture qui comptait n'a pas pris. */
export function reportDeviceFull(event: DeviceFull): void {
  if (event.what === 'brouillon' && episode) return;
  episode = true;
  for (const ecouteur of ecouteurs) ecouteur(event);
}

/** Le brouillon s'est écrit : la place est revenue, l'épisode se referme. */
export function reportDraftWritten(): void {
  episode = false;
}

/** Pour les tests : referme l'épisode. */
export function resetDeviceSpaceForTests(): void {
  episode = false;
}

/** La place occupée, en octets. */
export interface DeviceUsage {
  /** Les clés de l'application (`mister-uwh-tactic…`). */
  app: number;
  /** Tout le `localStorage` de l'origine : toute la famille. */
  origin: number;
}

/**
 * CE QUE PÈSENT LES CLÉS, en octets : clé et valeur, deux octets par unité
 * UTF-16 — ce que le navigateur garde en mémoire. Les navigateurs ne
 * comptent pas leur quota tout à fait de la même façon ; l'ordre de grandeur,
 * et la part de l'application dans le total, sont ce qui sert.
 */
export function deviceUsage(): DeviceUsage {
  let app = 0;
  let origin = 0;
  for (const key of listKeys()) {
    const size = (key.length + (readRaw(key)?.length ?? 0)) * 2;
    origin += size;
    if (key.startsWith(ESPACE)) app += size;
  }
  return { app, origin };
}
