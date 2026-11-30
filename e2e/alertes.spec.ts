import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { expectNoA11yViolations } from '@mister-guiiug/dev-pwa-config/playwright-a11y';

/**
 * LES ALERTES ONT LEUR ENTRÉE (ADR 0043). L'étape 2 de l'engagement en 3-2-1
 * porte cinq alertes, toutes de vitesse : elles s'affichaient en « 5 » sur
 * le bouton « Apnée », et la pastille disait « apnée au-delà du seuil ».
 */
async function ouvrirEngagement(page: Page) {
  await page.goto('/schemas');
  await page.getByRole('button', { name: 'Exemples' }).click();
  await page
    .getByRole('dialog', { name: 'Ouvrir un exemple' })
    .getByRole('list', { name: 'Phases de jeu' })
    .getByRole('button', { name: /^Engagement en 3-2-1/ })
    .click();
  await expect(page.getByLabel('Nom du schéma')).toHaveValue(
    'Engagement en 3-2-1'
  );
}

/** La pastille de l'étape 2 : son nom dit la famille de ses alertes. */
const etape2 = (page: Page) =>
  page.getByRole('button', {
    name: 'Étape 2, vitesse au-delà du maximum',
    exact: true,
  });

test.describe('@critical les alertes de l’étape', () => {
  test('@a11y « Alertes (5) » range les alertes par famille ; « Apnée » ne compte plus', async ({
    page,
  }) => {
    await ouvrirEngagement(page);
    // Aucune alerte à l'étape 1 : pas d'indicateur.
    await expect(page.getByRole('button', { name: /^Alertes \(/ })).toHaveCount(
      0
    );

    await etape2(page).click();
    const apnee = page.getByRole('button', { name: 'Apnée', exact: true });
    await expect(apnee).toBeVisible();
    await expect(apnee).not.toContainText(/\d/);

    await page
      .getByRole('button', { name: 'Alertes (5)', exact: true })
      .click();
    const liste = page.getByRole('dialog', { name: 'Alertes de l’étape 2' });
    await expect(liste).toBeVisible();
    await expect(
      liste.getByRole('list', { name: 'Vitesse' }).getByRole('listitem')
    ).toHaveCount(5);
    await expect(liste.getByRole('list', { name: 'Apnée' })).toHaveCount(0);
    await expect(liste).toContainText(/Blanc 2 \(AC\)\s:\s3,7\sm\/s/);
    await expectNoA11yViolations(page, AxeBuilder, expect);

    await page.keyboard.press('Escape');
    await expect(liste).toBeHidden();
  });

  test('l’enregistrement en direct est un point rouge, et se voit en cours', async ({
    page,
  }) => {
    await page.goto('/');
    const bouton = page.getByRole('button', {
      name: 'Enregistrement en direct',
      exact: true,
    });
    const point = bouton.locator('.uwh-record__dot');
    await expect(point).toBeVisible();
    const rouge = await point.evaluate(
      p => getComputedStyle(p).backgroundColor
    );
    await bouton.click();
    await expect(bouton).toHaveAttribute('aria-pressed', 'true');
    // En direct, le bouton entier prend le rouge du point.
    await expect(bouton).toHaveCSS('background-color', rouge);
  });
});

test.describe('@critical les alertes en mode simple', () => {
  test.use({
    storageState: {
      cookies: [],
      origins: [
        {
          origin: 'http://localhost:4173',
          localStorage: [
            {
              name: 'mister-uwh-tactic:mode',
              value: JSON.stringify('simple'),
            },
          ],
        },
      ],
    },
  });

  test('toucher la pastille alertée de l’étape courante dit l’alerte en une phrase', async ({
    page,
  }) => {
    await ouvrirEngagement(page);
    await expect(page.getByRole('button', { name: /^Alertes \(/ })).toHaveCount(
      0
    );
    // Le premier toucher mène à l'étape ; le second dit pourquoi.
    await etape2(page).click();
    await expect(etape2(page)).toHaveAttribute('aria-current', 'step');
    await etape2(page).click();
    await expect(
      page.getByText(
        /^AC nage trop vite\s:\s3,7\sm\/s, pour 2 au plus\. Et 4 autres alertes\.$/
      )
    ).toBeVisible();
  });
});
