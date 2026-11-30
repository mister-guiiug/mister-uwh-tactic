import { expect, test, type Page } from '@playwright/test';

/**
 * QUI EST AU FOND (ADR 0042), de bout en bout, en mode complet : le jeton
 * dit sa profondeur, le compteur posé sur le terrain la compte, et l'on fait
 * plonger ou remonter une équipe ou une sélection d'un geste.
 *
 * La profondeur se lit dans `data-depth` du jeton, et son dessin dans ses
 * enfants marqués (`data-depth-shadow`, `data-depth-ripple`) : c'est ce que
 * l'écran dessine, pas l'état du magasin.
 */
const token = (page: Page, id: string) => page.locator(`[data-token="${id}"]`);

/** La pastille d'une équipe dans le compteur : le nombre qu'elle porte. */
const chip = (page: Page, team: 'blanc' | 'noir') =>
  page.locator(`[data-depth-counter] .uwh-depth__team[data-team="${team}"]`);

test.describe('@critical qui est au fond', () => {
  test('à l’engagement, tout le monde est en surface ; l’onde épargne les remplaçants', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(token(page, 'blanc-1')).toHaveAttribute(
      'data-depth',
      'surface'
    );
    await expect(
      token(page, 'blanc-1').locator('[data-depth-ripple]')
    ).toHaveCount(1);
    await expect(
      token(page, 'blanc-7').locator('[data-depth-ripple]')
    ).toHaveCount(0);
    await expect(chip(page, 'blanc')).toHaveText('0');
    await expect(chip(page, 'noir')).toHaveText('0');
    // Le lecteur d'écran entend la phrase, pas les pastilles.
    await expect(
      page.getByText('Au fond à cette étape : Blancs 0, Noirs 0.', {
        exact: true,
      })
    ).toBeAttached();
  });

  test('toute l’équipe plonge depuis « Équipes », et « Annuler » la remonte', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('tab', { name: 'Équipes', exact: true }).click();
    await page
      .getByRole('button', { name: 'Toute l’équipe plonge (Blancs)' })
      .click();
    await expect(chip(page, 'blanc')).toHaveText('6');
    await expect(chip(page, 'noir')).toHaveText('0');
    await expect(token(page, 'blanc-1')).toHaveAttribute(
      'data-depth',
      'bottom'
    );
    await expect(
      token(page, 'blanc-1').locator('[data-depth-shadow]')
    ).toHaveCount(1);
    await expect(
      token(page, 'blanc-1').locator('[data-depth-ripple]')
    ).toHaveCount(0);
    // Le remplaçant reste sur le banc.
    await expect(token(page, 'blanc-7')).toHaveAttribute(
      'data-depth',
      'surface'
    );
    await expect(
      page.getByRole('button', { name: 'Toute l’équipe plonge (Blancs)' })
    ).toBeDisabled();

    await page.getByRole('button', { name: 'Annuler', exact: true }).click();
    await expect(chip(page, 'blanc')).toHaveText('0');
    await expect(token(page, 'blanc-1')).toHaveAttribute(
      'data-depth',
      'surface'
    );
  });

  test('une sélection plonge puis remonte d’un geste', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('tab', { name: 'Jeton', exact: true }).click();
    const panneau = page.getByRole('tabpanel');
    await panneau
      .getByRole('button', { name: 'Sélectionner les Noirs' })
      .click();
    await expect(panneau.getByText('6 jetons sélectionnés')).toBeVisible();

    await panneau.getByRole('button', { name: 'Plonger', exact: true }).click();
    await expect(chip(page, 'noir')).toHaveText('6');
    await expect(token(page, 'noir-4')).toHaveAttribute('data-depth', 'bottom');

    await panneau
      .getByRole('button', { name: 'Remonter', exact: true })
      .click();
    await expect(chip(page, 'noir')).toHaveText('0');
    await expect(token(page, 'noir-4')).toHaveAttribute(
      'data-depth',
      'surface'
    );
  });

  test('« Calques » masque le compteur', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-depth-counter]')).toBeVisible();
    await page.getByRole('button', { name: 'Calques', exact: true }).click();
    await page.getByRole('switch', { name: 'Le compteur « Au fond »' }).click();
    await expect(page.locator('[data-depth-counter]')).toHaveCount(0);
  });
});
