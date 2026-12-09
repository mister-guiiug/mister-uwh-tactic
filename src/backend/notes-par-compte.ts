import type { NotesRepository } from './ports.ts';

/**
 * LES NOTES SUIVENT LE COMPTE OUVERT SUR L'APPAREIL (ADR 0051).
 *
 * Le backend Supabase est retenu dès que ses deux clés sont posées au build :
 * en production, il l'est pour tout le monde, compte ou pas. Les schémas et
 * les séances le savaient déjà — leur vérité reste l'appareil, et Supabase ne
 * vient que relier ceux d'un même compte (`supabase-documents.ts`). Les notes,
 * non : sans session, leur lecture partait au serveur, que la RLS refusait,
 * et l'écran affichait « permission denied for table notes » à chaque
 * visiteur.
 *
 * CE PORT AIGUILLE CHAQUE GESTE : vers l'appareil sans compte, vers le compte
 * (la file et la copie de lecture, ADR 0010 et 0013) quand une session est
 * rangée sur l'appareil. Le compte est relu À CHAQUE APPEL, pas capturé à la
 * création : une connexion ou une déconnexion change la cible sans recréer
 * le backend.
 *
 * Les notes écrites sans compte RESTENT SUR L'APPAREIL à la connexion, et
 * reviennent à la déconnexion. Les verser d'office dans le compte ferait,
 * sur un appareil partagé, passer les notes de l'un dans le compte de
 * l'autre — c'est ce que les schémas évitent par un geste explicite
 * (« hors de votre compte », ADR 0015).
 */
export function createAccountNotes(options: {
  device: NotesRepository;
  account: NotesRepository;
  owner: () => string | null;
}): NotesRepository {
  const { device, account, owner } = options;
  const cible = () => (owner() === null ? device : account);
  return {
    load: () => cible().load(),
    add: note => cible().add(note),
    remove: id => cible().remove(id),
    clear: () => cible().clear(),
    export: () => cible().export(),
    import: json => cible().import(json),
    // Figée MAINTENANT : la suppression en sursis part huit secondes plus
    // tard, et une connexion entre-temps l'enverrait à l'autre magasin.
    pin: () => cible(),
  };
}
