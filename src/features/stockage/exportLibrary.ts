import { dateSlug, downloadJson } from '@mister-guiiug/dev-pwa-config/download';
import type { Tactic } from '../board/model.ts';
import { toLibraryFile } from '../schemas/file.ts';

/**
 * L'EXPORT DE LA BIBLIOTHÈQUE, écrit une fois : le bouton « Exporter mes
 * schémas » des réglages, et « Exporter » quand la place manque sur
 * l'appareil (ADR 0048). Le fichier est celui que « Importer » relit.
 *
 * `extra` : le schéma qui n'a pas pu être écrit. Il passe en tête, et
 * remplace sa version d'avant s'il en avait une — c'est lui qu'on ne veut
 * pas perdre.
 */
export function exportLibrary(
  library: readonly Tactic[],
  extra?: Tactic
): void {
  const tactics = extra
    ? [extra, ...library.filter(t => t.id !== extra.id)]
    : library;
  downloadJson(toLibraryFile(tactics), `schemas-${dateSlug()}.json`);
}
