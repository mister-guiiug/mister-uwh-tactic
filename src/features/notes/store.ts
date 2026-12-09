import { create } from 'zustand';
import { createId } from '@mister-guiiug/dev-pwa-config/id';
import { createLogger } from '@mister-guiiug/dev-pwa-config/logger';
import {
  backend,
  coverage,
  notesSync,
  onAccountChange,
} from '../../backend/index.ts';
import { compteSurAppareil } from '../../backend/supabase-schemas.ts';
import type { Note, NotesRepository } from '../../backend/ports.ts';

const log = createLogger('notes');

/**
 * UN COMPTE EST OUVERT SUR CET APPAREIL — en mode distant seulement : en local,
 * une session `sb-*` serait celle d'une autre application de la famille.
 */
const onAccount = () =>
  coverage.kind === 'supabase' && compteSurAppareil() !== null;

/**
 * Le SURSIS d'une suppression, en millisecondes.
 *
 * Huit secondes : le temps de lire « Note supprimée », de comprendre que ce
 * n'est pas ce qu'on voulait, et d'atteindre « Annuler » — y compris au
 * clavier, où le bouton vit en fin d'ordre de tabulation.
 */
export const UNDO_MS = 8_000;

/** Une suppression en sursis : retirée de l'écran, pas encore de la base. */
export interface PendingRemoval {
  note: Note;
  /** Sa place dans la liste, pour la remettre EXACTEMENT où elle était. */
  index: number;
}

interface NotesState {
  notes: Note[];
  /** `false` tant que la première lecture n'a pas rendu. */
  ready: boolean;
  /**
   * Les notes lues sont celles d'un compte (ADR 0051) : la file d'envoi et la
   * copie datée n'ont de sens qu'alors. Sans compte, elles sont sur l'appareil.
   */
  account: boolean;
  /** La dernière écriture a échoué : l'écran doit pouvoir le dire. */
  error: string | null;
  /**
   * La suppression en sursis — UNE SEULE À LA FOIS. Deux sursis simultanés
   * poseraient un problème que ce squelette n'a pas à trancher pour toutes
   * ses filles : deux notes remises « à leur place » dans le désordre
   * n'atterrissent pas où elles étaient. Une seconde suppression SOLDE la
   * précédente au lieu de l'empiler ; c'est ce que fait la boîte de réception
   * de tout le monde, et l'annulation reste vraie pour le dernier geste —
   * celui qu'on regrette.
   */
  pending: PendingRemoval | null;
  load: () => Promise<void>;
  add: (text: string) => Promise<void>;
  /**
   * LE GESTE : la note quitte l'écran, la base n'en sait encore rien. Rien
   * n'est écrit avant `UNDO_MS`, ou avant que le sursis ne soit soldé.
   */
  remove: (id: string) => void;
  /** Remet la note à sa place. Rien n'avait été écrit : il n'y a rien à défaire. */
  undoRemove: (id: string) => void;
  /** Solde le sursis : écrit la suppression pour de bon. */
  commitRemove: (id: string) => Promise<void>;
  /** Solde le sursis en cours, s'il y en a un — l'écran s'en va, pas le geste. */
  flushRemovals: () => Promise<void>;
  clear: () => Promise<void>;
  /** Remplace tout par un fichier exporté ; rend le nombre de notes retenues. */
  importJson: (json: string) => Promise<number | null>;
}

/**
 * LA MINUTERIE N'EST PAS DE L'ÉTAT : elle ne se rend pas, elle ne se compare
 * pas, et la mettre dans le magasin ferait un rendu à chaque armement. Elle
 * vit donc ici, au module — un seul sursis à la fois, donc une seule variable.
 *
 * `setTimeout` est résolu À CHAQUE APPEL, pas capturé à l'import : les
 * minuteries simulées d'un test restent effectives même si le magasin a été
 * construit sous l'horloge réelle.
 */
let reprieve: ReturnType<typeof setTimeout> | null = null;

/**
 * LA CIBLE DU SURSIS, figée au geste (ADR 0051) : appareil ou compte, celle
 * d'où la note a quitté l'écran. Pas de l'état non plus — elle ne se rend pas.
 */
let cibleSursis: NotesRepository | null = null;

/**
 * LA LECTURE EN COURS, numérotée. Une lecture partie avant un changement de
 * compte reviendrait APRÈS, et remettrait à l'écran les notes du compte qui
 * vient de partir : seule la dernière partie a le droit d'écrire l'état.
 */
let lecture = 0;

function cancelReprieve() {
  if (reprieve !== null) clearTimeout(reprieve);
  reprieve = null;
}

/**
 * Le magasin d'écran : Zustand pour l'état vivant, le PORT pour ce qui
 * survit. La persistance n'est pas dans le magasin, ce qui rend la migration
 * vers un backend distant possible sans toucher à ce fichier.
 *
 * ÉCRITURE OPTIMISTE, ET REPRISE EN CAS D'ÉCHEC. L'état change d'abord, on
 * écrit ensuite ; si l'écriture échoue, l'état d'AVANT est restauré et
 * l'erreur est portée. Le contraire — attendre le serveur pour afficher —
 * rendrait l'application local-first inutilement lente, puisque son écriture
 * est instantanée.
 *
 * `createId` vient du socle : quatre applications avaient chacune leur
 * générateur, pour environ deux cent cinquante sites d'appel.
 */
async function persist(
  ecriture: () => Promise<void>,
  precedent: Note[],
  set: (partial: Partial<NotesState>) => void
) {
  try {
    await ecriture();
    set({ error: null });
  } catch (cause) {
    log.error('écriture des notes', { cause });
    set({
      notes: precedent,
      error: cause instanceof Error ? cause.message : String(cause),
    });
  }
}

export const useNotes = create<NotesState>((set, get) => ({
  notes: [],
  ready: false,
  account: false,
  error: null,
  pending: null,

  async load() {
    // Lu AVANT la liste, comme le port lit sa cible : c'est la liste de ce
    // compte-là, ou de l'appareil, qui va revenir.
    const account = onAccount();
    const mienne = ++lecture;
    try {
      const snapshot = await backend.notes.load();
      if (mienne !== lecture) return; // une lecture plus récente fait foi
      // LA NOTE EN SURSIS A QUITTÉ L'ÉCRAN, et une relecture ne la rend pas :
      // la base l'a encore, puisque rien n'est écrit avant `UNDO_MS`. Le
      // retour du réseau relit tout seul (ADR 0013) ; sans ce filtre, elle
      // réapparaissait sous la notification « Note supprimée ».
      const enSursis = get().pending?.note.id;
      set({
        notes: snapshot.notes.filter(n => n.id !== enSursis),
        ready: true,
        account,
        error: null,
      });
    } catch (cause) {
      if (mienne !== lecture) return;
      log.error('lecture des notes', { cause });
      set({
        ready: true,
        account,
        error: cause instanceof Error ? cause.message : String(cause),
      });
    }
  },

  async add(text) {
    const trimmed = text.trim();
    if (!trimmed) return;
    const precedent = get().notes;
    const note: Note = {
      id: createId('note'),
      text: trimmed,
      createdAt: new Date().toISOString(),
    };
    // La plus récente en tête : c'est celle qu'on vient d'écrire.
    set({ notes: [note, ...precedent] });
    // Le port reçoit LA note, pas la liste : le distant insère une ligne.
    await persist(() => backend.notes.add(note), precedent, set);
  },

  /**
   * ANNULER REMPLACE CONFIRMER, IL NE S'Y AJOUTE PAS.
   *
   * L'écran retire la note tout de suite et n'écrit rien : la suppression
   * n'atteint le port qu'après `UNDO_MS`. Un dialogue de confirmation
   * demandait de se décider AVANT, sur une action dont on ne voit pas encore
   * le résultat ; le sursis laisse voir le résultat, puis se dédire.
   */
  remove(id) {
    // Un second geste SOLDE le premier — il ne l'oublie pas. Sans cette
    // ligne, la note d'un sursis abandonné ne serait jamais écrite : l'écran
    // l'aurait perdue et la base l'aurait gardée, jusqu'au prochain
    // chargement qui la ferait réapparaître sans explication.
    const encours = get().pending;
    if (encours) void get().commitRemove(encours.note.id);

    const notes = get().notes;
    const index = notes.findIndex(n => n.id === id);
    if (index < 0) return;
    const note = notes[index]!;

    cibleSursis = backend.notes.pin?.() ?? backend.notes;
    set({ notes: notes.filter(n => n.id !== id), pending: { note, index } });
    cancelReprieve();
    reprieve = setTimeout(() => void get().commitRemove(id), UNDO_MS);
  },

  undoRemove(id) {
    const encours = get().pending;
    if (!encours || encours.note.id !== id) return;
    cancelReprieve();
    const notes = [...get().notes];
    // `min` : la liste a pu raccourcir entre-temps (un import, un effacement).
    notes.splice(Math.min(encours.index, notes.length), 0, encours.note);
    set({ notes, pending: null });
  },

  async commitRemove(id) {
    const encours = get().pending;
    if (!encours || encours.note.id !== id) return;
    cancelReprieve();
    set({ pending: null });

    // L'état à RENDRE si l'écriture échoue : la liste telle qu'elle serait
    // avec la note remise à sa place. La règle du magasin n'a pas changé —
    // l'écran ne doit jamais montrer une suppression que la base a refusée.
    const precedent = [...get().notes];
    precedent.splice(
      Math.min(encours.index, precedent.length),
      0,
      encours.note
    );
    const cible = cibleSursis ?? backend.notes;
    cibleSursis = null;
    await persist(() => cible.remove(id), precedent, set);
  },

  async flushRemovals() {
    const encours = get().pending;
    if (encours) await get().commitRemove(encours.note.id);
  },

  /**
   * Pas d'optimisme ici : on ne sait pas ce que le fichier contient avant que
   * le port l'ait validé. L'état ne change qu'avec ce qu'il a retenu ; un
   * fichier refusé laisse les notes intactes et porte l'erreur.
   */
  async importJson(json) {
    // Un import REMPLACE tout : le sursis en cours n'a plus d'objet. On
    // l'ANNULE plutôt que de le solder, pour que la note revienne dans
    // `notes` — c'est cette liste-là qui doit rester intacte si le fichier
    // est refusé.
    if (get().pending) get().undoRemove(get().pending!.note.id);
    try {
      const snapshot = await backend.notes.import(json);
      set({ notes: snapshot.notes, error: null });
      return snapshot.notes.length;
    } catch (cause) {
      log.error('import des notes', { cause });
      set({ error: cause instanceof Error ? cause.message : String(cause) });
      return null;
    }
  },

  async clear() {
    // Même raison que pour l'import : ce qui va tout effacer n'a que faire
    // d'une suppression en sursis, et la note doit être dans `precedent` pour
    // revenir si l'effacement échoue.
    if (get().pending) get().undoRemove(get().pending!.note.id);
    const precedent = get().notes;
    set({ notes: [] });
    try {
      await backend.notes.clear();
      set({ error: null });
    } catch (cause) {
      log.error('effacement des notes', { cause });
      set({
        notes: precedent,
        error: cause instanceof Error ? cause.message : String(cause),
      });
    }
  },
}));

/**
 * LES NOTES SUIVENT LE COMPTE (ADR 0051) : relues à l'entrée et à la sortie
 * d'un compte, comme les schémas et les séances — dès qu'une lecture a été
 * lancée, même pas encore revenue : la relire la rend caduque.
 *
 * LE SURSIS EST SOLDÉ D'ABORD, vers sa cible figée. Laissé ouvert, « Annuler »
 * remettrait la note dans la liste de l'autre compte.
 */
export function followNotes(): () => void {
  return onAccountChange(() => {
    if (lecture === 0) return;
    const notes = useNotes.getState();
    void notes.flushRemovals().then(() => useNotes.getState().load());
  });
}

if (typeof window !== 'undefined') followNotes();

/** Ce qu'on attend au plus le drain de la file avant de se déconnecter. */
export const SIGN_OUT_DRAIN_MS = 3_000;

/**
 * AVANT DE SE DÉCONNECTER, LE SURSIS EST SOLDÉ — tant que la session est là
 * (ADR 0051). Relevé par Bugbot sur la #52 : soldé au changement de compte,
 * c'est-à-dire APRÈS la déconnexion, il partait au serveur sans session ; la
 * base refusait, et la note revenait à la connexion suivante.
 *
 * La suppression est enfilée, puis la file a `drainMs` pour l'envoyer. Hors
 * ligne, elle ne part pas : on se déconnecte quand même — retenir quelqu'un
 * qui veut partir n'est pas une option —, et le refus qui suivra sera montré
 * à la prochaine connexion, avec « Réessayer ».
 */
export async function settleNotesBeforeSignOut(
  drainMs = SIGN_OUT_DRAIN_MS
): Promise<void> {
  try {
    await useNotes.getState().flushRemovals();
    const drain = notesSync?.drained();
    if (!drain) return;
    let minuterie: ReturnType<typeof setTimeout> | undefined;
    await Promise.race([
      drain,
      new Promise<void>(resolve => {
        minuterie = setTimeout(resolve, drainMs);
      }),
    ]);
    clearTimeout(minuterie);
  } catch (cause) {
    log.warn('sursis non soldé avant la déconnexion', { cause });
  }
}
