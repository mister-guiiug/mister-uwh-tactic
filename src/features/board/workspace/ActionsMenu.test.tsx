import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ToastProvider } from '@mister-guiiug/dev-pwa-config/react/toast';
import { I18nProvider } from '../../../i18n/index.ts';
import { createTactic } from '../model.ts';
import { boardStore } from '../store.ts';
import { ActionsMenu, type ActionsSheet } from './ActionsMenu.tsx';

interface Options {
  sheet?: ActionsSheet;
  simple?: boolean;
  compact?: boolean;
  has3d?: boolean;
}

function monter({
  sheet = 'more',
  simple = false,
  compact = false,
  has3d = false,
}: Options = {}) {
  const gestes = { onSheet: vi.fn(), onPrint: vi.fn(), onMode: vi.fn() };
  render(
    <I18nProvider>
      <ToastProvider>
        <ActionsMenu
          sheet={sheet}
          simple={simple}
          compact={compact}
          has3d={has3d}
          {...gestes}
        />
      </ToastProvider>
    </I18nProvider>
  );
  return gestes;
}

/** Le nom de chaque entrée d'une feuille : la première ligne de son bouton. */
const entrees = (feuille: HTMLElement) =>
  within(feuille)
    .getAllByRole('button')
    .filter(bouton => bouton.classList.contains('uwh-menu__item'))
    .map(bouton => bouton.querySelector('.uwh-menu__text > span')?.textContent);

const menu = () => screen.getByRole('dialog', { name: 'Plus d’actions' });
const partage = () => screen.getByRole('dialog', { name: 'Partager' });

beforeEach(() => {
  localStorage.setItem('dwc_locale', 'fr');
  act(() => boardStore.getState().load(createTactic({ id: 't', name: '' })));
});

/**
 * Ce que ces tests figent : LE MENU « ⋯ » EST COURT (ADR 0045). Il portait
 * treize actions en six groupes ; il garde ce qui n'a pas d'autre place, et
 * « Présenter », « Nouveau schéma » et « Voir en 3D » n'y sont plus.
 */
describe('le menu « ⋯ »', () => {
  it('en mode complet, deux entrées : apprendre, et changer de mode', () => {
    monter();
    expect(entrees(menu())).toEqual(['À toi de jouer', 'Mode simple']);
  });

  it('en mode simple, quatre : l’adversaire qui réagit s’y ajoute, avec sa phrase', () => {
    monter({ simple: true });
    expect(entrees(menu())).toEqual([
      'À toi de jouer',
      'Mode complet',
      'Placer les Noirs en défense',
      'Placer les Blancs en défense',
    ]);
    const defense = within(menu()).getByRole('list', {
      name: 'L’adversaire qui réagit',
    });
    expect(defense).toHaveAccessibleDescription(/^Une aide au placement/);
  });

  it('ce qui a trouvé sa place ailleurs n’y est plus', () => {
    monter({ simple: true, compact: true });
    const noms = entrees(menu()).join(' · ');
    for (const parti of [
      'Présenter',
      'Nouveau schéma',
      'Voir en 3D',
      'Partager le lien',
      'Imprimer la fiche',
    ]) {
      expect(noms).not.toContain(parti);
    }
  });

  it('au téléphone, « Partager » y est en tête et ouvre sa feuille', async () => {
    const user = userEvent.setup();
    const gestes = monter({ compact: true });
    expect(entrees(menu())).toEqual([
      'Partager',
      'À toi de jouer',
      'Mode simple',
    ]);
    await user.click(within(menu()).getByRole('button', { name: /^Partager/ }));
    expect(gestes.onSheet).toHaveBeenCalledWith('share');
  });

  it('au téléphone, « Rétablir » n’y paraît que s’il y a de quoi rétablir', async () => {
    const user = userEvent.setup();
    act(() => {
      boardStore.getState().addStep();
      boardStore.getState().undo();
    });
    const gestes = monter({ compact: true });
    expect(entrees(menu())).toEqual([
      'Partager',
      'Rétablir',
      'À toi de jouer',
      'Mode simple',
    ]);
    await user.click(within(menu()).getByRole('button', { name: 'Rétablir' }));
    expect(boardStore.getState().tactic.steps).toHaveLength(2);
    expect(gestes.onSheet).toHaveBeenCalledWith(null);
  });

  it('sur grand écran, ni l’un ni l’autre : la barre les porte', () => {
    act(() => {
      boardStore.getState().addStep();
      boardStore.getState().undo();
    });
    monter();
    expect(entrees(menu())).toEqual(['À toi de jouer', 'Mode simple']);
  });

  it('changer de mode referme le menu, puis agit', async () => {
    const user = userEvent.setup();
    const gestes = monter({ simple: true });
    await user.click(
      within(menu()).getByRole('button', { name: /^Mode complet/ })
    );
    expect(gestes.onSheet).toHaveBeenCalledWith(null);
    expect(gestes.onMode).toHaveBeenCalledTimes(1);
  });

  it('une phase d’une seule étape grise « À toi de jouer », et dit pourquoi', () => {
    monter();
    const entree = within(menu()).getByRole('button', {
      name: /^À toi de jouer/,
    });
    expect(entree).toBeDisabled();
    expect(entree).toHaveTextContent('Il faut au moins deux étapes.');
  });
});

/**
 * Ce que ces tests figent : « PARTAGER » A SA FEUILLE (ADR 0045) — le lien,
 * le lien pour les joueurs, l'image, le QR code, la fiche —, et la vidéo de
 * la vue 3D n'y paraît qu'avec elle.
 */
describe('la feuille « Partager »', () => {
  it('une étape : le lien, celui des joueurs, l’image, le QR code, la fiche', () => {
    monter({ sheet: 'share' });
    expect(entrees(partage())).toEqual([
      'Partager le lien',
      'Lien pour les joueurs',
      'Partager l’image de l’étape',
      'Afficher le QR code',
      'Imprimer la fiche',
    ]);
    // Une seule feuille à la fois : le menu court n'est pas monté dessous.
    expect(screen.queryByRole('dialog', { name: 'Plus d’actions' })).toBeNull();
  });

  it('dès deux étapes, l’image de toute la phase', () => {
    act(() => boardStore.getState().addStep());
    monter({ sheet: 'share' });
    expect(entrees(partage())).toContain('Partager l’image de toute la phase');
  });

  it('la vidéo de la vue 3D ne paraît qu’avec elle', () => {
    act(() => boardStore.getState().addStep());
    monter({ sheet: 'share', has3d: true });
    expect(entrees(partage())).toContain('Enregistrer une vidéo');
  });

  it('en 2D, pas d’entrée grisée qui renvoie à une autre vue', () => {
    act(() => boardStore.getState().addStep());
    monter({ sheet: 'share' });
    expect(entrees(partage())).not.toContain('Enregistrer une vidéo');
  });

  it('chaque entrée se nomme par ce qu’elle affiche : le nom, puis l’aide', () => {
    monter({ sheet: 'share' });
    const lien = within(partage()).getByRole('button', {
      name: /^Partager le lien/,
    });
    // WCAG 2.5.3 : aucun `aria-label` ne réduit le nom au seul premier mot.
    expect(lien).not.toHaveAttribute('aria-label');
    expect(lien).toHaveTextContent(/sans compte\.$/);
  });

  it('« Imprimer la fiche » referme la feuille, puis imprime', async () => {
    const user = userEvent.setup();
    const gestes = monter({ sheet: 'share' });
    await user.click(
      within(partage()).getByRole('button', { name: 'Imprimer la fiche' })
    );
    expect(gestes.onSheet).toHaveBeenCalledWith(null);
    expect(gestes.onPrint).toHaveBeenCalledTimes(1);
  });
});
