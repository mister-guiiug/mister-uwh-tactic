import { expect, test, type Locator, type Page } from '@playwright/test';

/**
 * « PLUS », RANGÉ PAR USAGE (ADR 0047) : trois groupes titrés au téléphone,
 * et le même rangement sur le rail du grand écran. Le chrono de match, un
 * outil du bord du bassin, n'est plus au rang d'« À propos ».
 */

/** Le titre de chaque entrée d'un groupe, dans l'ordre. */
const titres = (liste: Locator) => liste.locator('.uwh-entry__title');

const groupe = (page: Page, nom: string) =>
  page.getByRole('list', { name: nom, exact: true });

test.describe('@critical l’écran « Plus »', () => {
  test('trois groupes titrés : le bassin, le club, l’application', async ({
    page,
  }) => {
    await page.goto('/plus');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Plus', exact: true })
    ).toBeVisible();
    await expect(page.getByRole('heading', { level: 2 })).toHaveText([
      'Au bord du bassin',
      'Mon club',
      'Application',
    ]);
    await expect(titres(groupe(page, 'Au bord du bassin'))).toHaveText([
      'Match',
    ]);
    await expect(titres(groupe(page, 'Mon club'))).toHaveText([
      'Mon effectif',
      'Notes du coach',
    ]);
    await expect(titres(groupe(page, 'Application'))).toHaveText([
      'Réglages',
      'Compte',
      'Lexique',
      'À propos',
    ]);
  });

  test('« Compte » dit vrai : sans backend, les comptes ne sont pas activés', async ({
    page,
  }) => {
    // Le build des e2e n'a pas de backend : l'entrée le dit, et l'écran aussi.
    // Dans son groupe : sur grand écran, le rail a aussi son « Compte ».
    await page.goto('/plus');
    const compte = groupe(page, 'Application').getByRole('link', {
      name: /^Compte/,
    });
    await expect(compte).toContainText(
      'Les comptes ne sont pas activés sur cette installation.'
    );
    await compte.click();
    await expect(page).toHaveURL(/\/compte$/);
    await expect(page.getByText('Mode local')).toBeVisible();
  });

  test('au téléphone, la barre y mène, et le match en revient', async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, '« Plus » n’est une entrée qu’au téléphone');
    await page.goto('/');
    const barre = page.locator('[data-dwc="bottom-nav"]');
    await barre.getByRole('link', { name: /^Plus/ }).click();
    await page.getByRole('link', { name: /^Match/ }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Match', exact: true })
    ).toBeVisible();
    // « Plus » reste l'onglet courant, et le retour y ramène.
    await expect(barre.getByRole('link', { name: /^Plus/ })).toHaveAttribute(
      'aria-current',
      'page'
    );
    await page.goBack();
    await expect(
      page.getByRole('heading', { level: 2, name: 'Au bord du bassin' })
    ).toBeVisible();
  });

  test('sur grand écran, le rail suit le même rangement', async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'le rail est celui du grand écran');
    await page.goto('/match');
    const rail = page.locator('[data-dwc="bottom-nav"]');
    await expect(rail.locator('[data-dwc="bottom-nav-label"]')).toHaveText([
      'Tableau',
      'Schémas',
      'Séances',
      'Match',
      'Effectif',
      'Notes',
      'Lexique',
      'Réglages',
      'Compte',
      'À propos',
    ]);
    await expect(rail.getByRole('link', { name: /^Match/ })).toHaveAttribute(
      'aria-current',
      'page'
    );
    // Le pied du rail commence à l'application : le match est au-dessus, avec
    // les outils de l'entraîneur.
    await expect(rail.locator('.uwh-nav-foot')).toHaveText(/^Lexique/);
  });
});
