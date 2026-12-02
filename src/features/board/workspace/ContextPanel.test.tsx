import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from '../../../i18n/index.ts';
import { createTactic } from '../model.ts';
import { boardStore } from '../store.ts';
import { ContextPanel, type SheetState } from './ContextPanel.tsx';
import { noteExcerpt } from './noteExcerpt.ts';
import { PANEL_TABS, type PanelTab } from './panelTabs.ts';

/** Le panneau comme `BoardScreen` le tient : un onglet, un cran. */
function Panneau({
  compact,
  depart = 'step',
}: {
  compact: boolean;
  depart?: PanelTab;
}) {
  const [tab, setTab] = useState<PanelTab>(depart);
  const [sheet, setSheet] = useState<SheetState>('peek');
  return (
    <ContextPanel
      tab={tab}
      onTab={setTab}
      compact={compact}
      sheet={sheet}
      onSheet={setSheet}
    >
      <p>contenu de {tab}</p>
    </ContextPanel>
  );
}

const monter = (compact: boolean, depart?: PanelTab) =>
  render(
    <I18nProvider>
      <Panneau compact={compact} depart={depart} />
    </I18nProvider>
  );

/** La poignée : le seul bouton qui dit si la feuille est ouverte. */
const poignee = () => screen.getByRole('button', { expanded: false });
const onglets = () => screen.getByRole('tablist', { hidden: true });

/** Trois étapes ; la deuxième porte une consigne. */
function phase(note = 'Le pivot droit transmet au centre.') {
  act(() => {
    const store = boardStore.getState();
    store.load(createTactic({ id: 'phase', name: 'Sortie de mur' }));
    store.addStep();
    store.addStep();
    store.goTo(1);
    store.setNote(note);
  });
}

beforeEach(() => {
  localStorage.setItem('dwc_locale', 'fr');
  phase();
});

afterEach(cleanup);

/**
 * Ce que ces tests figent (ADR 0046) : AU TÉLÉPHONE, LA FEUILLE FERMÉE N'EST
 * QU'UNE POIGNÉE D'UNE LIGNE — l'étape et le début de sa consigne — et les
 * onglets ne paraissent qu'une fois la feuille ouverte, sur « Étape ».
 */
describe('la poignée du panneau, au téléphone', () => {
  it('dit l’étape et le début de sa consigne, et se nomme par ce qu’elle affiche', () => {
    monter(true);
    expect(poignee()).toHaveAccessibleName(
      'Étape 2 / 3 · Le pivot droit transmet au centre.'
    );
    // Nommée par son texte, pas par un `aria-label` qui s'en écarterait.
    expect(poignee()).not.toHaveAttribute('aria-label');
  });

  it('sans consigne, invite à l’écrire', () => {
    phase('   ');
    monter(true);
    expect(poignee()).toHaveAccessibleName(
      'Étape 2 / 3 · Ajouter une consigne'
    );
  });

  it('suit l’étape et la consigne qui changent', () => {
    monter(true);
    act(() => boardStore.getState().goTo(0));
    expect(poignee()).toHaveAccessibleName(
      'Étape 1 / 3 · Ajouter une consigne'
    );
    act(() => boardStore.getState().setNote('Tout le monde au mur.'));
    expect(poignee()).toHaveAccessibleName(
      'Étape 1 / 3 · Tout le monde au mur.'
    );
  });

  it('fermée, les onglets et leur contenu sont hors d’atteinte', () => {
    monter(true);
    expect(onglets().closest('[inert]')).not.toBeNull();
    expect(screen.getByText('contenu de step').closest('[inert]')).toBe(
      onglets().closest('[inert]')
    );
    // La poignée, elle, reste dans l'ordre de tabulation.
    expect(poignee().closest('[inert]')).toBeNull();
    expect(poignee()).not.toHaveAttribute('tabindex');
  });

  it('touchée, elle ouvre la feuille sur « Étape », même si « Jeton » était resté ouvert', async () => {
    const user = userEvent.setup();
    monter(true, 'token');
    const bouton = poignee();
    expect(bouton).toHaveAttribute(
      'aria-controls',
      onglets().parentElement!.id
    );
    await user.click(bouton);

    expect(bouton).toHaveAttribute('aria-expanded', 'true');
    expect(onglets().closest('[inert]')).toBeNull();
    expect(screen.getByRole('tab', { name: 'Étape' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    expect(screen.getByRole('tabpanel')).toHaveTextContent('contenu de step');
    // Son nom ne change pas : `aria-expanded` dit l'état.
    expect(bouton).toHaveAccessibleName(
      'Étape 2 / 3 · Le pivot droit transmet au centre.'
    );
  });

  it('ouverte, un onglet touché reste ; la poignée et Échap la referment', async () => {
    const user = userEvent.setup();
    monter(true);
    const bouton = poignee();
    await user.click(bouton);
    await user.click(screen.getByRole('tab', { name: 'Équipes' }));
    expect(screen.getByRole('tabpanel')).toHaveTextContent('contenu de teams');

    await user.keyboard('{Escape}');
    expect(bouton).toHaveAttribute('aria-expanded', 'false');
    expect(bouton).toHaveFocus();

    await user.click(bouton);
    await user.click(bouton);
    expect(bouton).toHaveAttribute('aria-expanded', 'false');
    expect(onglets().closest('[inert]')).not.toBeNull();
  });
});

describe('les onglets du panneau', () => {
  it('quatre, dans l’ordre : Étape, Jeton, Équipes, Terrain', () => {
    monter(false);
    expect(PANEL_TABS).toEqual(['step', 'token', 'teams', 'pitch']);
    expect(screen.getAllByRole('tab').map(tab => tab.textContent)).toEqual([
      'Étape',
      'Jeton',
      'Équipes',
      'Terrain',
    ]);
    expect(screen.queryByRole('tab', { name: 'Règles' })).toBeNull();
    expect(screen.queryByRole('tab', { name: 'Bassin' })).toBeNull();
  });

  it('à côté du terrain, pas de poignée : les onglets sont là d’emblée', () => {
    monter(false);
    expect(screen.queryByRole('button', { expanded: false })).toBeNull();
    expect(screen.getByRole('tablist').closest('[inert]')).toBeNull();
    expect(screen.getByRole('tabpanel')).toHaveAccessibleName('Étape');
  });

  it('les flèches passent d’un onglet à l’autre, et bouclent', async () => {
    const user = userEvent.setup();
    monter(false);
    screen.getByRole('tab', { name: 'Étape' }).focus();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('tab', { name: 'Terrain' })).toHaveFocus();
    expect(screen.getByRole('tabpanel')).toHaveTextContent('contenu de pitch');
    await user.keyboard('{Home}');
    expect(screen.getByRole('tab', { name: 'Étape' })).toHaveFocus();
  });
});

describe('le début d’une consigne', () => {
  it('tient sur une ligne, sans blancs en trop', () => {
    expect(noteExcerpt('  Le pivot\n\ntransmet.  ')).toBe('Le pivot transmet.');
    expect(noteExcerpt('')).toBe('');
  });

  it('se coupe à un mot, sans ponctuation pendante, et le dit', () => {
    const longue =
      'Au signal, l’avant-centre plonge droit sur le palet ; les ailiers suivent, serrés, un peu en arrière.';
    const debut = noteExcerpt(longue);
    expect(debut).toBe(
      'Au signal, l’avant-centre plonge droit sur le palet ; les ailiers suivent…'
    );
    expect(longue.startsWith(debut.slice(0, -1))).toBe(true);
    expect(debut.length).toBeLessThanOrEqual(81);
  });

  it('un mot sans fin se coupe net', () => {
    expect(noteExcerpt('a'.repeat(200), 10)).toBe(`${'a'.repeat(10)}…`);
  });
});
