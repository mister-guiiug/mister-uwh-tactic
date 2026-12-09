import { expect, test, type Page } from '@playwright/test';

/**
 * QUAND LA PLACE MANQUE SUR L'APPAREIL (ADR 0048). Le `localStorage` de
 * l'origine est partagé par toutes les applications de la famille : rempli
 * par les autres, il refuse l'écriture. « Enregistrer » ne dit plus
 * « Enregistré » ; le schéma n'est pas dans la bibliothèque au rechargement —
 * mais l'écran l'a dit. La place libérée, l'enregistrement reprend.
 */

/** Remplit l'origine jusqu'au refus, sous des clés d'une autre application. */
const remplir = (page: Page) =>
  page.evaluate(() => {
    let i = 0;
    let taille = 1024 * 1024;
    while (taille >= 16) {
      try {
        localStorage.setItem(`autre-app-remplissage-${i}`, 'x'.repeat(taille));
        i += 1;
      } catch {
        taille = Math.floor(taille / 2);
      }
    }
    return i;
  });

const vider = (page: Page) =>
  page.evaluate(() => {
    for (const cle of Object.keys(localStorage)) {
      if (cle.startsWith('autre-app-remplissage-'))
        localStorage.removeItem(cle);
    }
  });

const PLEIN = 'Non enregistré : la place manque sur cet appareil.';

test.describe('@critical la place manque sur l’appareil', () => {
  test('« Enregistrer » le dit, propose d’exporter, et reprend une fois la place libérée', async ({
    page,
  }) => {
    await page.goto('/');
    const nom = page.getByLabel('Nom du schéma');
    await nom.fill('Sortie de mur');
    // Le brouillon s'écrit après 300 ms de calme : qu'il soit écrit avant.
    await page.waitForTimeout(500);

    expect(await remplir(page)).toBeGreaterThan(0);
    await page
      .getByRole('button', { name: 'Enregistrer', exact: true })
      .click();

    const toast = page.locator('[data-dwc="toast"]', { hasText: PLEIN });
    await expect(toast).toBeVisible();
    await expect(toast).toHaveAttribute('data-tone', 'error');
    await expect(
      toast.getByRole('button', { name: 'Exporter', exact: true })
    ).toBeVisible();
    await expect(page.getByText('« Sortie de mur » enregistré.')).toHaveCount(
      0
    );
    await expect(page.locator('.uwh-bar__status')).not.toHaveText('Enregistré');

    // « Exporter » télécharge la bibliothèque, schéma non écrit compris.
    const telechargement = page.waitForEvent('download');
    await toast.getByRole('button', { name: 'Exporter', exact: true }).click();
    expect((await telechargement).suggestedFilename()).toMatch(
      /^schemas-.*\.json$/
    );

    // Les réglages disent la place occupée.
    await page.goto('/reglages');
    await expect(
      page.getByText(
        /^Sur cet appareil : [\d\s]+ Ko utilisés par l’application/
      )
    ).toBeVisible();

    // La place libérée, l'enregistrement reprend.
    await vider(page);
    await page.goto('/');
    await page
      .getByRole('button', { name: 'Enregistrer', exact: true })
      .click();
    await expect(page.getByText('« Sortie de mur » enregistré.')).toBeVisible();
  });
});
