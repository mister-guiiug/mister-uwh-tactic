import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ToastProvider } from '@mister-guiiug/dev-pwa-config/react/toast';
import { fr } from '../../../i18n/messages.ts';
import { en } from '../../../i18n/messages.en.ts';
import { es } from '../../../i18n/messages.es.ts';
import { nl } from '../../../i18n/messages.nl.ts';
import { de } from '../../../i18n/messages.de.ts';
import { I18nProvider } from '../../../i18n/index.ts';
import { createTactic, playerId } from '../model.ts';
import { boardStore } from '../store.ts';
import { SimpleBar } from './SimpleBar.tsx';

const W1 = playerId('blanc', 1);

const monter = (onPassStart = vi.fn()) => {
  render(
    <I18nProvider>
      <ToastProvider>
        <SimpleBar
          passFrom={null}
          onPassStart={onPassStart}
          onPassCancel={() => {}}
          onAdvanced={() => {}}
        />
      </ToastProvider>
    </I18nProvider>
  );
  return onPassStart;
};

const passButton = () => screen.getByRole('button', { name: 'Passe à…' });
/** Bloqué sans être muet : `aria-disabled`, pas `disabled` (voir le composant). */
const expectBlocked = () => {
  expect(passButton()).toHaveAttribute('aria-disabled', 'true');
  expect(passButton()).not.toBeDisabled();
};

beforeEach(() => {
  localStorage.setItem('dwc_locale', 'fr');
  act(() => {
    boardStore.getState().load(createTactic({ id: 't', name: '' }));
    boardStore.getState().select(W1);
  });
});

/**
 * Ce que ces tests figent : « PASSE À… » PART DU FOND (ADR 0041). Grisé
 * pour un joueur en surface ou sans le palet, il dit pourquoi ; le porteur,
 * au fond par construction, passe.
 */
describe('la barre du mode simple et la passe', () => {
  it('en surface, « Passe à… » est grisé : au fond pour passer', () => {
    monter();
    expectBlocked();
    expect(passButton()).toHaveAccessibleDescription('Au fond pour passer');
  });

  it('au fond sans le palet, grisé aussi : avec le palet pour passer', () => {
    act(() => boardStore.getState().setSurface(W1, false));
    monter();
    expectBlocked();
    expect(passButton()).toHaveAccessibleDescription(
      'Avec le palet pour passer'
    );
  });

  it('le porteur passe : « Passe à… » attend le receveur', async () => {
    act(() => boardStore.getState().setCarrier(W1));
    const onPassStart = monter();
    expect(passButton()).not.toHaveAttribute('aria-disabled');
    expect(screen.queryByText('Au fond pour passer')).toBeNull();
    expect(screen.queryByText('Avec le palet pour passer')).toBeNull();
    await userEvent.click(passButton());
    expect(onPassStart).toHaveBeenCalledWith(W1);
  });

  it('bloqué, un toucher dit pourquoi et ne lance pas la passe', async () => {
    const onPassStart = monter();
    await userEvent.click(passButton());
    expect(onPassStart).not.toHaveBeenCalled();
    // La raison, à côté du bouton ET en message : au téléphone tenu droit,
    // la première n'est lue que par les lecteurs d'écran.
    expect(screen.getAllByText('Au fond pour passer').length).toBeGreaterThan(
      1
    );
  });

  it('un porteur qui remonte lâche le palet : la passe se grise', () => {
    act(() => boardStore.getState().setCarrier(W1));
    monter();
    act(() => boardStore.getState().setSurface(W1, true));
    expectBlocked();
    expect(screen.getByText('Au fond pour passer')).toBeInTheDocument();
  });
});

/**
 * LE MOT COURT EST UN MORCEAU DU NOM (WCAG 2.5.3). Au téléphone tenu droit,
 * la barre montre « Palet », « Passe », « Nage » ; le nom accessible reste
 * le long. Un mot court qui n'y figurerait pas ferait échouer l'audit axe,
 * et surtout la commande vocale : on dit ce qu'on lit.
 */
describe('les mots courts de la barre, dans les cinq langues', () => {
  const inside = (short: string, long: string) =>
    long.toLowerCase().includes(short.toLowerCase());

  it.each(Object.entries({ fr, en, es, nl, de }))(
    '%s : chaque mot court figure dans son nom',
    (_locale, m) => {
      expect(inside(m.simple.puckShort, m.board.givePuck)).toBe(true);
      expect(inside(m.simple.puckShort, m.board.dropPuck)).toBe(true);
      expect(inside(m.simple.passShort, m.simple.pass)).toBe(true);
      expect(inside(m.simple.swimShort, m.follow.short)).toBe(true);
    }
  );
});
