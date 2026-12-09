import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { accountChanged, backend } from '../../backend/index.ts';
import { notesStore } from '../../backend/local.ts';
import type {
  Note,
  NotesRepository,
  NotesSnapshot,
} from '../../backend/ports.ts';
import { useNotes } from './store.ts';

/**
 * Ce que ces tests figent : UN CHANGEMENT DE COMPTE NE MÉLANGE PAS LES NOTES
 * (ADR 0051). Relevé par Bugbot sur la #51 : une lecture partie avant la
 * connexion pouvait revenir après, et remettre à l'écran les notes du compte
 * parti ; une suppression en sursis aboutissait, huit secondes plus tard,
 * dans le magasin devenu courant — pas dans celui d'où la note avait quitté
 * l'écran.
 */

const note = (id: string, text: string): Note => ({
  id,
  text,
  createdAt: '2026-12-09T20:00:00.000Z',
});

/** Une promesse qu'on résout à la main, pour ordonner les retours. */
function differee<T>() {
  let resoudre!: (value: T) => void;
  const promesse = new Promise<T>(resolve => {
    resoudre = resolve;
  });
  return { promesse, resoudre };
}

beforeEach(() => {
  localStorage.clear();
  notesStore.clear();
  useNotes.setState({ notes: [], ready: false, error: null, pending: null });
});

afterEach(() => {
  vi.restoreAllMocks();
  delete backend.notes.pin;
});

describe('une lecture périmée ne fait pas foi', () => {
  it('celle d’avant la connexion revient APRÈS : l’écran garde la plus récente', async () => {
    const avant = differee<NotesSnapshot>();
    const apres = differee<NotesSnapshot>();
    vi.spyOn(backend.notes, 'load')
      .mockReturnValueOnce(avant.promesse)
      .mockReturnValueOnce(apres.promesse);

    const premiere = useNotes.getState().load();
    // La connexion arrive pendant la lecture : pas encore « prête », elle
    // doit quand même être relue.
    accountChanged();
    await vi.waitFor(() => expect(backend.notes.load).toHaveBeenCalledTimes(2));

    apres.resoudre({ notes: [note('b', 'Du compte')] });
    await vi.waitFor(() =>
      expect(useNotes.getState().notes.map(n => n.id)).toEqual(['b'])
    );
    avant.resoudre({ notes: [note('a', 'De l’appareil')] });
    await premiere;

    expect(useNotes.getState().notes.map(n => n.id)).toEqual(['b']);
  });

  it('une lecture périmée qui échoue n’écrit pas d’erreur non plus', async () => {
    const avant = differee<NotesSnapshot>();
    vi.spyOn(backend.notes, 'load')
      .mockReturnValueOnce(avant.promesse)
      .mockResolvedValueOnce({ notes: [] });

    const premiere = useNotes.getState().load();
    accountChanged();
    await vi.waitFor(() => expect(useNotes.getState().ready).toBe(true));
    avant.resoudre(Promise.reject(new Error('permission denied')) as never);
    await premiere.catch(() => {});

    expect(useNotes.getState().error).toBeNull();
  });
});

describe('la suppression en sursis aboutit là où elle a été faite', () => {
  it('figée au geste, soldée vers sa cible au changement de compte', async () => {
    useNotes.setState({
      notes: [note('n1', 'Mur à gauche')],
      ready: true,
    });
    const figee: NotesRepository = {
      ...backend.notes,
      remove: vi.fn(async () => {}),
    };
    // En local, le port n'a qu'une cible et pas de `pin` : on le pose ici,
    // comme le fait le port qui aiguille (`notes-par-compte.ts`).
    backend.notes.pin = () => figee;
    const courante = vi.spyOn(backend.notes, 'remove');

    useNotes.getState().remove('n1');
    expect(useNotes.getState().pending?.note.id).toBe('n1');

    accountChanged();
    await vi.waitFor(() => expect(figee.remove).toHaveBeenCalledWith('n1'));
    expect(courante).not.toHaveBeenCalled();
    // Soldée : « Annuler » ne la remettrait pas dans la liste de l'autre compte.
    expect(useNotes.getState().pending).toBeNull();
  });
});
