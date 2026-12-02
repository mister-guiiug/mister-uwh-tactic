import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ToastProvider } from '@mister-guiiug/dev-pwa-config/react/toast';
import { I18nProvider } from '../../../i18n/index.ts';
import { createTactic } from '../model.ts';
import { boardStore } from '../store.ts';
import { SECTIONS_KEY } from './PanelSection.tsx';
import { PitchPanel } from './PitchPanel.tsx';
import { TeamsPanel } from './TeamsPanel.tsx';

const monter = (panneau: React.ReactNode) =>
  render(
    <I18nProvider>
      <ToastProvider>
        <MemoryRouter>{panneau}</MemoryRouter>
      </ToastProvider>
    </I18nProvider>
  );

/** Les titres des sections, dans l'ordre de la page. */
const titres = () =>
  screen.getAllByRole('heading', { level: 3 }).map(h => h.textContent);

/** Le repli qui porte ce titre. */
const repli = (titre: string) =>
  screen.getByRole('heading', { name: titre }).closest('details')!;

const ouverts = () =>
  [...document.querySelectorAll('details')]
    .filter(details => details.open)
    .map(details => details.querySelector('h3')!.textContent);

const garde = () =>
  JSON.parse(localStorage.getItem(SECTIONS_KEY) ?? 'null') as unknown;

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('dwc_locale', 'fr');
  act(() => boardStore.getState().load(createTactic({ id: 'neuf', name: '' })));
});

afterEach(cleanup);

/**
 * Ce que ces tests figent (ADR 0046) : « ÉQUIPES » SE RANGE PAR USAGE — la
 * composition et « Plonger ou remonter » ouvertes, le reste replié —, et
 * l'appareil retient ce que l'entraîneur a déplié.
 */
describe('l’onglet « Équipes », par usage', () => {
  it('cinq sections dans l’ordre, les deux premières toujours ouvertes', () => {
    monter(<TeamsPanel />);
    expect(titres()).toEqual([
      'Composition',
      'Plonger ou remonter',
      'L’adversaire qui réagit',
      'Mon effectif',
      'Effectifs',
    ]);
    // Ce qui sert à chaque phase n'est pas un repli : rien à ouvrir.
    expect(
      screen.getByRole('heading', { name: 'Composition' }).closest('details')
    ).toBeNull();
    expect(
      screen
        .getByRole('heading', { name: 'Plonger ou remonter' })
        .closest('details')
    ).toBeNull();
    expect(ouverts()).toEqual([]);
  });

  it('la composition et son geste restent nommés, la liste sans libellé visible', () => {
    monter(<TeamsPanel />);
    const liste = screen.getByLabelText('Composition');
    expect(liste).toHaveValue('3-2-1');
    expect(
      liste.parentElement!.parentElement!.querySelector('button')
    ).toHaveAccessibleName('Placer l’équipe');
  });

  it('une équipe plonge d’un bouton nommé par ce qu’il affiche, et son équipe', async () => {
    const user = userEvent.setup();
    monter(<TeamsPanel />);
    const blancs = within(screen.getByRole('group', { name: 'Blancs' }));
    const plonger = blancs.getByRole('button', { name: 'Plonger (Blancs)' });
    expect(plonger).toHaveTextContent('Plonger');
    expect(
      blancs.getByRole('button', { name: 'Remonter (Blancs)' })
    ).toBeDisabled();
    await user.click(plonger);
    expect(plonger).toBeDisabled();
    expect(
      blancs.getByRole('button', { name: 'Remonter (Blancs)' })
    ).toBeEnabled();
  });

  it('un repli ouvert le reste au retour sur l’onglet', async () => {
    const user = userEvent.setup();
    const { unmount } = monter(<TeamsPanel />);
    await user.click(screen.getByText('L’adversaire qui réagit'));
    expect(ouverts()).toEqual(['L’adversaire qui réagit']);
    expect(garde()).toEqual({ 'teams.defense': true });
    expect(
      within(repli('L’adversaire qui réagit')).getByRole('button', {
        name: 'Placer les Noirs en défense',
      })
    ).toBeInTheDocument();

    unmount();
    monter(<TeamsPanel />);
    expect(ouverts()).toEqual(['L’adversaire qui réagit']);

    await user.click(screen.getByText('L’adversaire qui réagit'));
    expect(ouverts()).toEqual([]);
    expect(garde()).toEqual({ 'teams.defense': false });
  });

  it('une valeur gardée illisible : tout revient replié, et se répare au toucher', async () => {
    const user = userEvent.setup();
    localStorage.setItem(SECTIONS_KEY, JSON.stringify('n’importe quoi'));
    monter(<TeamsPanel />);
    expect(ouverts()).toEqual([]);
    await user.click(screen.getByText('Effectifs'));
    expect(ouverts()).toEqual(['Effectifs']);
    expect(garde()).toEqual({ 'teams.squad': true });
  });
});

/**
 * Ce que ces tests figent (ADR 0046) : « RÈGLES » ET « BASSIN » SONT UN SEUL
 * ONGLET, « TERRAIN », rangé par fréquence d'usage — les situations du
 * règlement ouvertes, puis les officiels, le bassin et le palet, repliés.
 */
describe('l’onglet « Terrain »', () => {
  it('quatre sections par fréquence d’usage, la première ouverte', () => {
    monter(<PitchPanel />);
    expect(titres()).toEqual([
      'Situations du règlement',
      'Officiels',
      'Bassin',
      'Le palet',
    ]);
    expect(
      screen
        .getByRole('heading', { name: 'Situations du règlement' })
        .closest('details')
    ).toBeNull();
    expect(ouverts()).toEqual([]);
  });

  it('porte les contrôles des deux anciens onglets', () => {
    monter(<PitchPanel />);
    // « Règles » : la situation, les officiels, le palet.
    expect(screen.getByLabelText('Situation')).toBeInTheDocument();
    expect(
      within(repli('Officiels')).getByLabelText('Arbitres dans l’eau')
    ).toBeInTheDocument();
    expect(
      within(repli('Le palet')).getByLabelText('Hauteur d’un flick (cm)')
    ).toBeInTheDocument();
    // « Bassin » : ses trois dimensions, et celui du club.
    const bassin = within(repli('Bassin'));
    expect(bassin.getByLabelText('Longueur (m)')).toHaveValue(25);
    expect(bassin.getByLabelText('Largeur (m)')).toBeInTheDocument();
    expect(bassin.getByLabelText('Profondeur (m)')).toBeInTheDocument();
    expect(
      bassin.getByRole('button', {
        name: 'Retenir ce bassin pour les nouveaux schémas',
      })
    ).toBeInTheDocument();
  });

  it('ses replis partagent la mémoire de ceux des équipes', async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      SECTIONS_KEY,
      JSON.stringify({ 'teams.defense': true })
    );
    const { unmount } = monter(<PitchPanel />);
    await user.click(screen.getByText('Bassin'));
    expect(ouverts()).toEqual(['Bassin']);
    expect(garde()).toEqual({ 'teams.defense': true, 'pitch.pool': true });

    unmount();
    monter(<TeamsPanel />);
    expect(ouverts()).toEqual(['L’adversaire qui réagit']);
  });

  it('une dimension du bassin change le schéma', async () => {
    const user = userEvent.setup();
    monter(<PitchPanel />);
    await user.click(screen.getByText('Bassin'));
    // Le champ est tenu par le schéma : une valeur entière, d'un coup.
    fireEvent.change(within(repli('Bassin')).getByLabelText('Longueur (m)'), {
      target: { value: '21' },
    });
    expect(boardStore.getState().tactic.pitch.length).toBe(21);
  });
});
