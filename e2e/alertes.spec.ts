import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { expectNoA11yViolations } from '@mister-guiiug/dev-pwa-config/playwright-a11y';
import { speedOnly } from '../src/features/board/alertFixtures.ts';
import { encodeTactic } from '../src/features/board/share.ts';
import { E2E_ORIGIN } from './origin.ts';

/** La pastille de l'étape 2 : son nom dit la famille de ses alertes. */
const etape2 = (page: Page) =>
  page.getByRole('button', {
    name: 'Étape 2, vitesse au-delà du maximum',
    exact: true,
  });

/**
 * LES ALERTES ONT LEUR ENTRÉE (ADR 0043). Une phase de deux étapes, ouverte
 * par son lien : Blanc 1 (3 m/s) et Blanc 2 (3,3 m/s) nagent trop vite pour
 * rejoindre l'étape 2. Ces alertes s'affichaient en chiffre sur le bouton
 * « Apnée », et la pastille disait « apnée au-delà du seuil ».
 *
 * Pas un exemple : aucun n'en porte plus (ADR 0044, `examples.test.ts`).
 */
async function ouvrirPhase(page: Page) {
  await page.goto(`/#s=${encodeTactic(speedOnly())}`);
  await expect(etape2(page)).toBeVisible();
}

test.describe('@critical les alertes de l’étape', () => {
  test('@a11y « Alertes (2) » range les alertes par famille ; « Apnée » ne compte plus', async ({
    page,
  }) => {
    await ouvrirPhase(page);
    // Aucune alerte à l'étape 1 : pas d'indicateur.
    await expect(page.getByRole('button', { name: /^Alertes \(/ })).toHaveCount(
      0
    );

    await etape2(page).click();
    const apnee = page.getByRole('button', { name: 'Apnée', exact: true });
    await expect(apnee).toBeVisible();
    await expect(apnee).not.toContainText(/\d/);

    await page
      .getByRole('button', { name: 'Alertes (2)', exact: true })
      .click();
    const liste = page.getByRole('dialog', { name: 'Alertes de l’étape 2' });
    await expect(liste).toBeVisible();
    await expect(
      liste.getByRole('list', { name: 'Vitesse' }).getByRole('listitem')
    ).toHaveCount(2);
    await expect(liste.getByRole('list', { name: 'Apnée' })).toHaveCount(0);
    await expect(liste).toContainText(/Blanc 2\s:\s3,3\sm\/s/);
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
          origin: E2E_ORIGIN,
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
    await ouvrirPhase(page);
    await expect(page.getByRole('button', { name: /^Alertes \(/ })).toHaveCount(
      0
    );
    // Le premier toucher mène à l'étape ; le second dit pourquoi.
    await etape2(page).click();
    await expect(etape2(page)).toHaveAttribute('aria-current', 'step');
    await etape2(page).click();
    await expect(
      page.getByText(
        /^Blanc 2 nage trop vite\s:\s3,3\sm\/s, pour 2,5 au plus\. Et 1 autre alerte\.$/
      )
    ).toBeVisible();
  });
});
