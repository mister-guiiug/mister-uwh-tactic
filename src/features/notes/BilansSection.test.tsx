import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useParams } from 'react-router-dom';
import { I18nProvider } from '../../i18n/index.ts';
import { createSeance, type Seance } from '../seances/model.ts';
import { useSeances } from '../seances/store.ts';
import { BilansSection } from './BilansSection.tsx';

/**
 * Ce que ces tests figent : LES NOTES DU COACH RASSEMBLENT LES BILANS DES
 * SÉANCES (ADR 0050) — seulement les séances qui en ont un, la plus
 * récemment écrite d'abord, chacune menant à son éditeur.
 */

function Editeur() {
  return <p>Éditeur de {useParams().id}</p>;
}

function monter() {
  render(
    <I18nProvider>
      <MemoryRouter initialEntries={['/notes']}>
        <Routes>
          <Route path="/notes" element={<BilansSection />} />
          <Route path="/seances/:id" element={<Editeur />} />
          <Route path="/seances" element={<p>Toutes les séances</p>} />
        </Routes>
      </MemoryRouter>
    </I18nProvider>
  );
}

const seance = (id: string, name: string, extra: Partial<Seance> = {}) => ({
  ...createSeance(id, name, '2026-12-01T10:00:00.000Z'),
  ...extra,
});

beforeEach(() => {
  localStorage.setItem('dwc_locale', 'fr');
});

afterEach(() => {
  useSeances.setState({ seances: [], ready: false });
});

describe('les bilans des séances, dans les notes', () => {
  it('liste les séances qui ont un bilan, la plus récente d’abord', async () => {
    useSeances.setState({
      ready: true,
      seances: [
        seance('mardi', 'Mardi', {
          bilan: 'Les relais tiennent.',
          bilanAt: '2026-12-02T19:00:00.000Z',
        }),
        seance('sans', 'Sans bilan'),
        seance('jeudi', 'Jeudi', {
          bilan: 'Sortie de mur lente.\nÀ reprendre.',
          bilanAt: '2026-12-04T19:00:00.000Z',
        }),
      ],
    });
    monter();

    const section = screen.getByRole('region', { name: 'Bilans des séances' });
    const lignes = within(section).getAllByRole('listitem');
    expect(lignes.map(li => within(li).getByRole('link').textContent)).toEqual([
      'Jeudi',
      'Mardi',
    ]);
    expect(lignes[0]).toHaveTextContent('Sortie de mur lente.');
    expect(lignes[0]).toHaveTextContent(/Écrit le /);
    expect(within(section).queryByText('Sans bilan')).toBeNull();

    await userEvent.click(
      within(lignes[1]!).getByRole('link', { name: 'Mardi' })
    );
    expect(screen.getByText('Éditeur de mardi')).toBeInTheDocument();
  });

  it('sans bilan, dit où il s’écrit', async () => {
    useSeances.setState({ ready: true, seances: [seance('s', 'Mardi')] });
    monter();
    const section = screen.getByRole('region', { name: 'Bilans des séances' });
    expect(section).toHaveTextContent(/Aucun bilan pour l’instant/);
    await userEvent.click(
      within(section).getByRole('link', { name: 'Ouvrir les séances' })
    );
    expect(screen.getByText('Toutes les séances')).toBeInTheDocument();
  });

  it('lit les séances quand l’écran Séances ne l’a pas encore fait', async () => {
    localStorage.clear();
    localStorage.setItem('dwc_locale', 'fr');
    useSeances.setState({ seances: [], ready: false });
    monter();
    expect(
      await screen.findByText(/Aucun bilan pour l’instant/)
    ).toBeInTheDocument();
    expect(useSeances.getState().ready).toBe(true);
  });
});
