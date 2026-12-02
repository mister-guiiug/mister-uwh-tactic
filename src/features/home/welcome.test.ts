import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTactic } from '../board/model.ts';
import { boardStore } from '../board/store.ts';
import {
  createWelcome,
  WELCOME_KEY,
  welcomes,
  type WelcomeSignals,
} from './welcome.ts';

/** Un nouveau venu, à sa première lecture de la page. */
const venu: Omit<WelcomeSignals, 'owed'> = {
  newcomer: true,
  used: false,
  mode: false,
  link: false,
};

/** Une ouverture de l'application : la décision se prend à la lecture. */
const ouvrir = (signals: Partial<WelcomeSignals> = {}) =>
  createWelcome(() => ({ ...venu, ...signals }));

const due = () => localStorage.getItem(WELCOME_KEY) !== null;

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, '', '/');
});

afterEach(() => {
  localStorage.clear();
  window.history.replaceState(null, '', '/');
});

/**
 * Ce que ces tests figent : L'ACCUEIL DU PREMIER LANCEMENT EST POUR LE
 * NOUVEAU VENU, ET POUR LUI SEUL, JUSQU'À SA RÉPONSE (ADR 0047).
 */
describe('qui voit l’accueil', () => {
  it('le nouveau venu, et celui à qui il est encore dû', () => {
    expect(welcomes({ ...venu, owed: false })).toBe(true);
    expect(welcomes({ ...venu, newcomer: false, owed: true })).toBe(true);
  });

  it('ni l’habitué, ni qui a une trace d’usage, un mode retenu ou un lien', () => {
    expect(welcomes({ ...venu, newcomer: false, owed: false })).toBe(false);
    for (const signal of ['used', 'mode', 'link'] as const) {
      expect(welcomes({ ...venu, owed: true, [signal]: true })).toBe(false);
    }
  });
});

describe('le magasin de l’accueil', () => {
  it('le nouveau venu le voit, et il lui reste dû à l’ouverture suivante', () => {
    expect(ouvrir().getState().shown).toBe(true);
    expect(due()).toBe(true);
    // Rouverte sans réponse : « Quoi de neuf » l'a marqué, il n'est plus un
    // nouveau venu pour elle. L'accueil, lui, est toujours dû.
    expect(ouvrir({ newcomer: false }).getState().shown).toBe(true);
  });

  it('répondu, il ne revient plus', () => {
    const accueil = ouvrir();
    accueil.getState().close();
    expect(accueil.getState().shown).toBe(false);
    expect(due()).toBe(false);
    expect(ouvrir({ newcomer: false }).getState().shown).toBe(false);
  });

  it('celui qui a déjà utilisé l’application ne le voit jamais', () => {
    expect(ouvrir({ newcomer: false }).getState().shown).toBe(false);
    expect(due()).toBe(false);
  });

  it('dû, puis l’appareil a servi : il n’est plus dû', () => {
    ouvrir();
    expect(ouvrir({ newcomer: false, used: true }).getState().shown).toBe(
      false
    );
    expect(due()).toBe(false);
    // Et il ne revient pas si la trace disparaît.
    expect(ouvrir({ newcomer: false }).getState().shown).toBe(false);
  });

  it('une phase qui arrive sur le tableau le retire', () => {
    const accueil = ouvrir();
    boardStore
      .getState()
      .load(createTactic({ id: 'recu', name: 'Sortie de mur' }));
    expect(accueil.getState().shown).toBe(false);
    expect(due()).toBe(false);
  });

  it('un tableau remis à neuf ne le retire pas', () => {
    const accueil = ouvrir();
    // Le mode simple remet le brouillon intact à six contre six.
    boardStore.getState().reset({ lite: true });
    expect(accueil.getState().shown).toBe(true);
    expect(due()).toBe(true);
  });
});

/**
 * LA PAGE, LUE POUR DE VRAI : les modules sont rechargés, comme à
 * l'ouverture, et la décision se prend sur ce que l'appareil garde.
 */
describe('à la lecture de la page', () => {
  const lire = async () => {
    vi.resetModules();
    return (await import('./welcome.ts')).useWelcome.getState().shown;
  };

  it('première ouverture : l’accueil ; et encore à la suivante, sans réponse', async () => {
    expect(await lire()).toBe(true);
    // Le lot de « Quoi de neuf » est réglé depuis : ce n'est pas une réponse.
    expect(localStorage.getItem('mister-uwh-tacticnouveautes')).not.toBeNull();
    expect(await lire()).toBe(true);
  });

  it('une trace d’usage : jamais', async () => {
    localStorage.setItem('mister-uwh-tactic:premiers-pas', 'true');
    expect(await lire()).toBe(false);
    expect(due()).toBe(false);
  });

  it('un lot de nouveautés déjà réglé : jamais', async () => {
    localStorage.setItem(
      'mister-uwh-tacticnouveautes',
      JSON.stringify({ v: 1, data: { seen: '2026-11' } })
    );
    expect(await lire()).toBe(false);
  });

  it('un mode retenu : jamais — la carte d’avant a eu sa réponse', async () => {
    localStorage.setItem('mister-uwh-tactic:mode', JSON.stringify('simple'));
    expect(await lire()).toBe(false);
  });

  it('arrivé par un lien partagé : ni maintenant, ni après', async () => {
    window.history.replaceState(null, '', '/#z=abc');
    expect(await lire()).toBe(false);
    window.history.replaceState(null, '', '/');
    expect(await lire()).toBe(false);
  });
});
