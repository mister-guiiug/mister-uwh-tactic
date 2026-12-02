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
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from '@mister-guiiug/dev-pwa-config/react/auth-provider';
import { ToastProvider } from '@mister-guiiug/dev-pwa-config/react/toast';
import { trackEvent } from '@mister-guiiug/dev-pwa-config/analytics';
import { I18nProvider } from '../../i18n/index.ts';
import { fr as frMessages } from '../../i18n/messages.ts';
import { resetUsageForTests } from '../../app/usage.ts';
import { authAdapter } from '../../auth/index.ts';
import { createTactic } from '../board/model.ts';
import { boardStore } from '../board/store.ts';
import { useNews } from '../nouveautes/store.ts';
import { HomeScreen } from './HomeScreen.tsx';
import { useWelcome, WELCOME_KEY } from './welcome.ts';

// La mesure part : le choix fait à l'accueil se lit dans ce qu'elle reçoit.
vi.mock('@mister-guiiug/dev-pwa-config/analytics', async original => ({
  ...(await original<
    typeof import('@mister-guiiug/dev-pwa-config/analytics')
  >()),
  trackEvent: vi.fn(() => true),
}));

// « Quoi de neuf » arrive avec son morceau : sous charge, plus d'une seconde.
configure({ asyncUtilTimeout: 5_000 });

const track = vi.mocked(trackEvent);
const fr = frMessages;
const exemples = fr.schemas.examples;

/** L'écran où mène un lien, et ce qu'il y demande. */
function Where() {
  const { pathname, state } = useLocation();
  return (
    <p data-testid="ou">
      {pathname} {JSON.stringify(state)}
    </p>
  );
}

function monter() {
  render(
    <I18nProvider>
      <AuthProvider adapter={authAdapter()}>
        <ToastProvider>
          <MemoryRouter initialEntries={['/']}>
            <Routes>
              <Route path="/" element={<HomeScreen />} />
              <Route path="*" element={<Where />} />
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </AuthProvider>
    </I18nProvider>
  );
}

const matchMedia = window.matchMedia;

/** Un téléphone : sans mode retenu, il part en mode simple (`mode.ts`). */
function auTelephone() {
  window.matchMedia = (query: string) =>
    ({
      matches: query.includes('max-width: 47.99rem'),
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
}

const accueil = () => screen.queryByRole('region', { name: 'Bienvenue' });
const guide = () =>
  screen.queryByRole('region', { name: 'Votre première phase' });
const nouveautes = () => screen.queryByRole('region', { name: 'Quoi de neuf' });

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('dwc_locale', 'fr');
  track.mockClear();
  resetUsageForTests();
  act(() => boardStore.getState().load(createTactic({ id: 'x', name: '' })));
  // Le premier lancement : l'accueil est dû, et rien d'autre ne l'est.
  useWelcome.setState({ shown: true });
  useNews.setState({ shown: false });
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  window.matchMedia = matchMedia;
});

/**
 * Ce que ces tests figent : LE PREMIER LANCEMENT PAR L'EXEMPLE (ADR 0047) —
 * une phrase, « Ouvrir un exemple » et « Commencer sur un tableau vide », le
 * mode dit en une ligne et jamais demandé ; une carte à la fois ; un exemple
 * en un toucher ; et rien pour qui revient.
 */
describe('l’accueil du premier lancement', () => {
  it('dit ce que fait l’application, et propose un exemple ou un tableau vide', () => {
    monter();
    const carte = within(accueil()!);
    expect(carte.getByText(fr.welcome.intro)).toBeInTheDocument();
    expect(
      carte.getByRole('button', { name: 'Ouvrir un exemple' })
    ).toBeInTheDocument();
    expect(
      carte.getByRole('button', { name: 'Commencer sur un tableau vide' })
    ).toBeInTheDocument();
    // Sur grand écran, le mode complet : une ligne le dit, rien ne le demande.
    expect(
      carte.getByText('Mode complet. Le mode simple est dans « ⋯ ».')
    ).toBeInTheDocument();
    expect(carte.getAllByRole('button')).toHaveLength(2);
  });

  it('au téléphone, le mode simple, sans question', () => {
    auTelephone();
    monter();
    const carte = within(accueil()!);
    expect(
      carte.getByText('Mode simple. Le mode complet est dans « ⋯ ».')
    ).toBeInTheDocument();
    expect(carte.getAllByRole('button')).toHaveLength(2);
    // Le mode n'est pas retenu pour autant : il reste celui de l'appareil.
    expect(localStorage.getItem('mister-uwh-tactic:mode')).toBeNull();
  });

  it('jamais pour qui revient : le guide, lui, est là', () => {
    auTelephone();
    useWelcome.setState({ shown: false });
    monter();
    expect(accueil()).toBeNull();
    expect(guide()).toBeInTheDocument();
  });

  it('une carte à la fois : l’accueil, puis le guide, puis « Quoi de neuf »', async () => {
    const user = userEvent.setup();
    auTelephone();
    useNews.setState({ shown: true });
    monter();
    expect(accueil()).toBeInTheDocument();
    expect(guide()).toBeNull();
    expect(nouveautes()).toBeNull();

    await user.click(
      screen.getByRole('button', { name: 'Commencer sur un tableau vide' })
    );
    expect(accueil()).toBeNull();
    expect(guide()).toBeInTheDocument();
    expect(nouveautes()).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Passer le guide' }));
    expect(guide()).toBeNull();
    expect(
      await screen.findByRole('region', { name: 'Quoi de neuf' })
    ).toBeInTheDocument();
  });

  it('« Ouvrir un exemple » : trois en vedette, puis tous les autres', async () => {
    const user = userEvent.setup();
    monter();
    await user.click(screen.getByRole('button', { name: 'Ouvrir un exemple' }));
    const choix = within(
      screen.getByRole('dialog', { name: 'Ouvrir un exemple' })
    );
    // Chaque bouton se nomme par ce qu'il affiche : le nom, puis l'aide.
    expect(choix.getAllByRole('button').map(b => b.textContent)).toEqual(
      (['kickoff', 'wingSwitch', 'twoOnOne'] as const).map(
        id => `${exemples[id].name}${exemples[id].hint}`
      )
    );
    expect(
      choix.getByRole('link', { name: 'Tous les exemples' })
    ).toHaveAttribute('href', '/schemas');
  });

  it('un exemple s’ouvre en un toucher : l’accueil part, le choix est mesuré', async () => {
    const user = userEvent.setup();
    monter();
    await user.click(screen.getByRole('button', { name: 'Ouvrir un exemple' }));
    await user.click(
      screen.getByRole('button', {
        name: text => text.startsWith(exemples.wingSwitch.name),
      })
    );
    const { doc } = boardStore.getState();
    expect(doc.name).toBe(exemples.wingSwitch.name);
    expect(doc.steps).toHaveLength(5);
    // Sur grand écran, en mode complet : l'exemple entier, arbitres compris.
    expect(doc.counts.referees).toBe(3);
    expect(accueil()).toBeNull();
    expect(localStorage.getItem(WELCOME_KEY)).toBeNull();
    expect(track).toHaveBeenCalledWith('consultation', {
      objet: 'accueil',
      choix: 'exemple',
      exemple: 'wing_switch',
    });
  });

  it('sur l’exemple, le guide attend : il n’en reste que le doigt, sur « Lire »', async () => {
    const user = userEvent.setup();
    auTelephone();
    monter();
    await user.click(screen.getByRole('button', { name: 'Ouvrir un exemple' }));
    await user.click(
      screen.getByRole('button', {
        name: text => text.startsWith(exemples.kickoff.name),
      })
    );
    const { doc } = boardStore.getState();
    expect(doc.name).toBe(exemples.kickoff.name);
    // En mode simple, six contre six : ni remplaçants, ni arbitres.
    expect(doc.counts).toMatchObject({
      blanc: 6,
      noir: 6,
      substitutes: { blanc: 0, noir: 0 },
      referees: 0,
      deckReferee: false,
    });
    expect(accueil()).toBeNull();
    // Les quatre gestes sont ceux d'une première phase : pas sur celle-ci.
    expect(guide()).toBeNull();
    const espace = document.querySelector('.uwh-workspace')!;
    expect(espace).toHaveAttribute('data-guide', 'play');

    // Lue, plus rien à montrer du doigt.
    await user.click(screen.getByRole('button', { name: 'Lire' }));
    expect(espace).not.toHaveAttribute('data-guide');

    // Au premier tableau vide, le guide revient, à son premier geste.
    act(() => boardStore.getState().reset({ lite: true }));
    expect(guide()).toHaveTextContent('geste 1 sur 4');
  });

  it('« Commencer sur un tableau vide » : la carte part, le tableau reste', async () => {
    const user = userEvent.setup();
    monter();
    const avant = boardStore.getState().doc;
    await user.click(
      screen.getByRole('button', { name: 'Commencer sur un tableau vide' })
    );
    expect(accueil()).toBeNull();
    expect(boardStore.getState().doc).toBe(avant);
    expect(localStorage.getItem(WELCOME_KEY)).toBeNull();
    expect(track).toHaveBeenCalledWith('consultation', {
      objet: 'accueil',
      choix: 'tableau_vide',
    });
  });

  it('« Tous les exemples » mène au choix de la bibliothèque, ouvert', async () => {
    const user = userEvent.setup();
    monter();
    await user.click(screen.getByRole('button', { name: 'Ouvrir un exemple' }));
    await user.click(screen.getByRole('link', { name: 'Tous les exemples' }));
    expect(screen.getByTestId('ou')).toHaveTextContent(
      '/schemas {"examples":true}'
    );
    expect(track).toHaveBeenCalledWith('consultation', {
      objet: 'accueil',
      choix: 'tous_les_exemples',
    });
  });
});
