import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from '../../../i18n/index.ts';
import { createTactic, playerId } from '../model.ts';
import { boardStore } from '../store.ts';
import { SimpleBar } from './SimpleBar.tsx';

const W1 = playerId('blanc', 1);

const monter = (onPassStart = vi.fn()) => {
  render(
    <I18nProvider>
      <SimpleBar
        passFrom={null}
        onPassStart={onPassStart}
        onPassCancel={() => {}}
        onAdvanced={() => {}}
      />
    </I18nProvider>
  );
  return onPassStart;
};

const passButton = () => screen.getByRole('button', { name: 'Passe à…' });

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
    expect(passButton()).toBeDisabled();
    expect(passButton()).toHaveAccessibleDescription('Au fond pour passer');
  });

  it('au fond sans le palet, grisé aussi : avec le palet pour passer', () => {
    act(() => boardStore.getState().setSurface(W1, false));
    monter();
    expect(passButton()).toBeDisabled();
    expect(passButton()).toHaveAccessibleDescription(
      'Avec le palet pour passer'
    );
  });

  it('le porteur passe : « Passe à… » attend le receveur', async () => {
    act(() => boardStore.getState().setCarrier(W1));
    const onPassStart = monter();
    expect(passButton()).toBeEnabled();
    expect(screen.queryByText('Au fond pour passer')).toBeNull();
    expect(screen.queryByText('Avec le palet pour passer')).toBeNull();
    await userEvent.click(passButton());
    expect(onPassStart).toHaveBeenCalledWith(W1);
  });

  it('un porteur qui remonte lâche le palet : la passe se grise', () => {
    act(() => boardStore.getState().setCarrier(W1));
    monter();
    act(() => boardStore.getState().setSurface(W1, true));
    expect(passButton()).toBeDisabled();
    expect(screen.getByText('Au fond pour passer')).toBeInTheDocument();
  });
});
