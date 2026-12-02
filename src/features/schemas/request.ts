/**
 * CE QU'ON DEMANDE À LA BIBLIOTHÈQUE EN Y ARRIVANT, par l'état du routeur,
 * comme au tableau (`board/request.ts`). L'écran efface la demande de
 * l'historique, puis l'exécute : un retour en arrière ne la rejoue pas.
 *
 * - `examples` : le choix des exemples, ouvert — « Tous les exemples », à
 *   l'accueil du premier lancement (ADR 0047).
 */
export interface SchemasRequest {
  examples?: boolean;
}

/** L'état du routeur, lu comme une demande ; rien de lisible, aucune. */
export const schemasRequest = (state: unknown): SchemasRequest =>
  state !== null && typeof state === 'object' ? (state as SchemasRequest) : {};
