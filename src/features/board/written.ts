import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';
import type { Tactic } from './model.ts';
import { boardStore } from './store.ts';

/**
 * UNE PHASE ARRIVÉE DÉJÀ ÉCRITE (ADR 0047) : un exemple, un schéma de la
 * bibliothèque, un lien reçu, une séance présentée. Le tableau change de
 * document, et celui qui arrive porte déjà un nom, plusieurs étapes ou des
 * variantes. Un tableau remis à neuf n'en est pas une : il arrive vierge.
 *
 * Deux choses en dépendent :
 *
 * - l'accueil du premier lancement se retire (`home/welcome.ts`) : il
 *   proposait d'ouvrir un exemple ou de partir d'un tableau vide, et le
 *   tableau ne l'est plus ;
 * - le guide des quatre gestes attend (`workspace/guide.ts`) : « touchez un
 *   joueur, puis Plonger » ne veut rien dire sur une phase que quelqu'un
 *   d'autre a écrite.
 */
export const isWritten = (doc: Tactic): boolean =>
  doc.name !== '' || doc.steps.length > 1 || doc.variants !== undefined;

/**
 * L'IDENTIFIANT DE LA DERNIÈRE PHASE ARRIVÉE ÉCRITE, gardé sur l'appareil :
 * le téléphone met l'onglet en veille, et le guide ne doit pas reparaître sur
 * l'exemple au rechargement. Une seule clé, écrite à l'arrivée. Elle n'est
 * pas une trace d'usage pour « Quoi de neuf » (`nouveautes/model.ts`) : un
 * schéma reçu par un lien et seulement regardé ne fait pas un habitué.
 */
const KEY = 'mister-uwh-tactic:phase-recue';

function read(): string | null {
  try {
    const raw = localStorage.getItem(KEY);
    const id: unknown = raw === null ? null : JSON.parse(raw);
    return typeof id === 'string' ? id : null;
  } catch {
    // Stockage refusé ou valeur illisible : rien n'est arrivé.
    return null;
  }
}

function write(id: string): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(id));
  } catch {
    // Stockage refusé : la session s'en souvient, pas l'appareil.
  }
}

const written = createStore<{ id: string | null }>(() => ({ id: read() }));
const listeners = new Set<(doc: Tactic) => void>();

boardStore.subscribe((state, previous) => {
  if (state.doc.id === previous.doc.id || !isWritten(state.doc)) return;
  write(state.doc.id);
  written.setState({ id: state.doc.id });
  for (const listener of listeners) listener(state.doc);
});

/** S'abonner à l'arrivée d'une phase déjà écrite sur le tableau. */
export function onWrittenArrival(listener: (doc: Tactic) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** L'identifiant de la dernière phase arrivée écrite, ou `null`. */
export const useWrittenId = () => useStore(written, state => state.id);

/** Pour les tests : relit l'appareil, comme une page qu'on rouvre. */
export function rereadWrittenForTests(): void {
  written.setState({ id: read() });
}
