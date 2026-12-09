import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  act,
  cleanup,
  configure,
  render,
  screen,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { trackEvent } from '@mister-guiiug/dev-pwa-config/analytics';
import { downloadJson } from '@mister-guiiug/dev-pwa-config/download';
import { AuthProvider } from '@mister-guiiug/dev-pwa-config/react/auth-provider';
import { ToastProvider } from '@mister-guiiug/dev-pwa-config/react/toast';
import { I18nProvider } from '../../i18n/index.ts';
import { resetUsageForTests } from '../../app/usage.ts';
import { authAdapter } from '../../auth/index.ts';
import { backend } from '../../backend/index.ts';
import {
  deviceUsage,
  resetDeviceSpaceForTests,
} from '../../backend/device-space.ts';
import { BoardScreen } from '../board/BoardScreen.tsx';
import { createTactic } from '../board/model.ts';
import { boardStore } from '../board/store.ts';
import { useSchemas } from '../schemas/store.ts';
import { createSeance } from '../seances/model.ts';
import { SettingsScreen } from '../settings/SettingsScreen.tsx';
import { DeviceFullAlert } from './DeviceFullAlert.tsx';

vi.mock('@mister-guiiug/dev-pwa-config/analytics', () => ({
  trackEvent: vi.fn(() => true),
}));

vi.mock('@mister-guiiug/dev-pwa-config/download', async importOriginal => ({
  ...(await importOriginal<
    typeof import('@mister-guiiug/dev-pwa-config/download')
  >()),
  downloadJson: vi.fn(() => true),
}));

configure({ asyncUtilTimeout: 10_000 });
vi.setConfig({ testTimeout: 30_000 });

/**
 * Ce que ces tests figent : QUAND LA PLACE MANQUE, L'ÉCRAN NE DIT PLUS
 * « ENREGISTRÉ » (ADR 0048). Le `localStorage` de l'origine, partagé par
 * toute la famille, est plein : `setItem` lève `QuotaExceededError`. Le
 * tableau dit « Non enregistré », en erreur, avec « Exporter » ; la séance et
 * le brouillon aussi, le brouillon une seule fois ; et les réglages disent la
 * place que l'application occupe.
 */

function monter() {
  window.matchMedia = (query: string) =>
    ({
      matches: !query.includes('min-width'),
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
  render(
    <I18nProvider>
      <AuthProvider adapter={authAdapter()}>
        <ToastProvider>
          <MemoryRouter>
            <DeviceFullAlert />
            <BoardScreen />
          </MemoryRouter>
        </ToastProvider>
      </AuthProvider>
    </I18nProvider>
  );
}

/** Le stockage plein — pour les clés de l'application seulement. */
const plein = () => {
  const setItem = Storage.prototype.setItem;
  return vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (
    this: Storage,
    key: string,
    value: string
  ) {
    if (key.startsWith('mister-uwh-tactic')) {
      throw new DOMException('quota', 'QuotaExceededError');
    }
    setItem.call(this, key, value);
  });
};

const PLEIN = 'Non enregistré : la place manque sur cet appareil.';
const matchMediaAvant = window.matchMedia;

beforeEach(async () => {
  localStorage.clear();
  localStorage.setItem('dwc_locale', 'fr');
  localStorage.setItem('mister-uwh-tactic:guide-simple', 'true');
  localStorage.setItem('mister-uwh-tactic:mode', JSON.stringify('advanced'));
  resetUsageForTests();
  resetDeviceSpaceForTests();
  vi.mocked(trackEvent).mockClear();
  vi.mocked(downloadJson).mockClear();
  await useSchemas.getState().load();
  act(() =>
    boardStore
      .getState()
      .load(createTactic({ id: 'plein-1', name: 'Sortie de mur' }))
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.matchMedia = matchMediaAvant;
  localStorage.clear();
});

describe('« Enregistrer » quand la place manque', () => {
  it('dit « Non enregistré », en erreur, et jamais « enregistré »', async () => {
    const user = userEvent.setup();
    monter();
    plein();
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));

    const message = await screen.findByText(PLEIN);
    const toast = message.closest<HTMLElement>('[data-dwc="toast"]')!;
    expect(toast).toHaveAttribute('data-tone', 'error');
    // Lu : le message est dans la région vivante « assertive » du socle.
    expect(toast.closest('[aria-live]')).toHaveAttribute(
      'aria-live',
      'assertive'
    );
    expect(screen.queryByText('« Sortie de mur » enregistré.')).toBeNull();
    expect(screen.queryByText('Enregistré')).toBeNull();
    expect(
      screen.queryByText('Enregistrement impossible : le stockage a refusé.')
    ).toBeNull();
    // Rien n'a été retenu : la bibliothèque n'a pas le schéma.
    expect(useSchemas.getState().schemas).toEqual([]);

    // Sans backend Supabase, pas de « Créer un compte ».
    expect(
      within(toast).queryByRole('button', { name: 'Créer un compte' })
    ).toBeNull();
    expect(trackEvent).toHaveBeenCalledWith('operation', {
      nom: 'enregistrement_appareil',
      etape: 'echouee',
      objet: 'schema',
    });
  });

  it('« Exporter » emporte la bibliothèque ET le schéma non écrit', async () => {
    const user = userEvent.setup();
    const ancien = createTactic({ id: 'ancien', name: 'Déjà là' });
    await useSchemas.getState().save(ancien);
    monter();
    plein();
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await user.click(await screen.findByRole('button', { name: 'Exporter' }));

    expect(downloadJson).toHaveBeenCalledTimes(1);
    const [fichier, nom] = vi.mocked(downloadJson).mock.calls[0]!;
    expect(nom).toMatch(/^schemas-.*\.json$/);
    expect(
      (fichier as { tactics: { id: string }[] }).tactics.map(t => t.id)
    ).toEqual(['plein-1', 'ancien']);
    // Le geste fait, le message se referme.
    expect(screen.queryByText(PLEIN)).toBeNull();
  });

  it('« Exporter » emporte le tableau tel qu’il est, pas tel qu’au premier refus', async () => {
    const user = userEvent.setup();
    monter();
    plein();
    const nom = screen.getByRole('textbox', { name: 'Nom du schéma' });
    await user.type(nom, ' A');
    expect(
      await screen.findByText(
        'Brouillon non enregistré : la place manque sur cet appareil.'
      )
    ).toBeInTheDocument();
    // On continue de dessiner, l'alerte ouverte : le brouillon ne réalerte pas.
    await user.type(nom, 'BC');
    await act(() => new Promise(resolve => setTimeout(resolve, 400)));
    await user.click(screen.getByRole('button', { name: 'Exporter' }));

    const [fichier] = vi.mocked(downloadJson).mock.calls[0]!;
    const [premier] = (fichier as { tactics: { id: string; name: string }[] })
      .tactics;
    expect(premier).toMatchObject({ id: 'plein-1', name: 'Sortie de mur ABC' });
  });
});

describe('une séance, le brouillon', () => {
  it('une séance non écrite se dit comme une séance', async () => {
    monter();
    plein();
    await act(async () => {
      await backend.seances.save(createSeance('s1', 'Mardi')).catch(() => {});
    });
    expect(
      await screen.findByText(
        'Séance non enregistrée : la place manque sur cet appareil.'
      )
    ).toBeInTheDocument();
  });

  it('le brouillon alerte une fois, pas à chaque geste', async () => {
    const user = userEvent.setup();
    monter();
    plein();
    const nom = screen.getByRole('textbox', { name: 'Nom du schéma' });
    await user.type(nom, ' A');
    const texte =
      'Brouillon non enregistré : la place manque sur cet appareil.';
    expect(await screen.findByText(texte)).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: 'Fermer la notification' })
    );
    expect(screen.queryByText(texte)).toBeNull();

    // D'autres gestes, d'autres écritures refusées : pas de nouvelle alerte.
    await user.type(nom, 'BC');
    await act(() => new Promise(resolve => setTimeout(resolve, 400)));
    expect(screen.queryByText(texte)).toBeNull();
    expect(
      vi
        .mocked(trackEvent)
        .mock.calls.filter(([, p]) => p?.['objet'] === 'brouillon')
    ).toHaveLength(1);
  });
});

describe('Réglages — la place utilisée', () => {
  it('dit ce que l’application occupe, et toute la famille', () => {
    localStorage.setItem('mister-uwh-tacticschemas', 'x'.repeat(4000));
    localStorage.setItem('une-autre-app', 'y'.repeat(9000));
    const { app, origin } = deviceUsage();
    const ko = (n: number) => Math.ceil(n / 1024);
    render(
      <I18nProvider>
        <MemoryRouter>
          <SettingsScreen />
        </MemoryRouter>
      </I18nProvider>
    );
    expect(
      screen.getByText(
        `Sur cet appareil : ${ko(app)} Ko utilisés par l’application, ${ko(origin)} Ko par toutes les applications de la famille.`
      )
    ).toBeInTheDocument();
  });
});
