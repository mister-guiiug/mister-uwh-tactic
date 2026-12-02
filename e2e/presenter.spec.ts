import { expect, test, type Page } from '@playwright/test';
import { nouveauSchema, presenter } from './gestes.ts';
import { E2E_ORIGIN } from './origin.ts';

/**
 * « PRÉSENTER » EN UN GESTE, ET UN TABLEAU QUI REND DE LA PLACE AU TERRAIN
 * (ADR 0045), de bout en bout : le bouton de la barre, celui d'une vignette
 * de la bibliothèque, la 3D posée sur le terrain, et les mesures qui ont
 * fondé la décision — le titre du téléphone, la rangée d'outils du bureau.
 */
const enregistrer = async (page: Page, nom: string) => {
  await page.getByLabel('Nom du schéma').fill(nom);
  await page
    .getByRole('button', { name: /^Enregistrer/ })
    .first()
    .click();
  await expect(page.getByText(/Enregistré/).first()).toBeVisible();
};

const modeSimple = {
  cookies: [],
  origins: [
    {
      origin: E2E_ORIGIN,
      localStorage: [
        { name: 'mister-uwh-tactic:mode', value: JSON.stringify('simple') },
      ],
    },
  ],
};

test.describe('@critical présenter en un geste', () => {
  test('depuis la barre du tableau, un toucher', async ({ page }) => {
    await page.goto('/');
    await page
      .getByRole('button', { name: 'Ajouter une étape' })
      .first()
      .click();
    const presentation = await presenter(page);
    // La présentation tourne les pages ; un jeton ne s'y saisit pas.
    await expect(
      presentation.getByRole('button', { name: /^Blanc 1,/ })
    ).toHaveCount(0);
    await presentation.getByRole('button', { name: 'Étape 1' }).click();
    await presentation.getByRole('button', { name: 'Étape suivante' }).click();
    await expect(
      presentation.locator('.uwh-timeline__step[aria-current="step"]')
    ).toHaveText('2');
    await presentation
      .getByRole('button', { name: 'Quitter la présentation' })
      .click();
    await expect(presentation).toHaveCount(0);
    // Revenu au tableau, le bouton est toujours là.
    await expect(
      page.getByRole('button', { name: 'Présenter', exact: true })
    ).toBeVisible();
  });

  test('depuis une vignette de la bibliothèque : le schéma s’ouvre et se présente', async ({
    page,
  }) => {
    await page.goto('/');
    await page
      .getByRole('button', { name: 'Ajouter une étape' })
      .first()
      .click();
    await enregistrer(page, 'Sortie de mur');
    await nouveauSchema(page);
    await enregistrer(page, 'Relais au fond');

    await page
      .locator('[data-dwc="bottom-nav"]')
      .getByRole('link', { name: 'Schémas' })
      .click();
    const vignette = page
      .getByRole('listitem')
      .filter({ has: page.getByRole('heading', { name: 'Sortie de mur' }) });
    await vignette
      .getByRole('button', { name: 'Présenter', exact: true })
      .click();

    // Le tableau, en présentation, sur le schéma de la vignette.
    const presentation = page.getByRole('dialog', { name: 'Présenter' });
    await expect(presentation).toBeVisible();
    await expect(presentation.getByText('Sortie de mur')).toBeVisible();
    await expect(presentation.locator('.uwh-timeline__step')).toHaveCount(2);
    // Le tableau était enregistré : rien à rendre, aucun avis.
    await expect(page.getByText(/brouillon du tableau/)).toHaveCount(0);

    await presentation
      .getByRole('button', { name: 'Quitter la présentation' })
      .click();
    await expect(page.getByLabel('Nom du schéma')).toHaveValue('Sortie de mur');
  });

  test('un brouillon non enregistré se rend, comme à l’ouverture', async ({
    page,
  }) => {
    await page.goto('/');
    await enregistrer(page, 'Sortie de mur');
    // Un autre travail en cours sur le tableau, jamais enregistré.
    await nouveauSchema(page);
    await page.getByLabel('Nom du schéma').fill('Phase en cours');

    await page
      .locator('[data-dwc="bottom-nav"]')
      .getByRole('link', { name: 'Schémas' })
      .click();
    await page.getByRole('button', { name: 'Présenter', exact: true }).click();
    const presentation = page.getByRole('dialog', { name: 'Présenter' });
    await expect(presentation.getByText('Sortie de mur')).toBeVisible();
    // L'avis se lit par-dessus la présentation (ADR 0008) : huit secondes.
    await page
      .locator('[data-dwc="toast"]', { hasText: 'brouillon du tableau' })
      .getByRole('button', { name: 'Annuler' })
      .click();
    await expect(presentation.getByText('Phase en cours')).toBeVisible();
    await presentation
      .getByRole('button', { name: 'Quitter la présentation' })
      .click();
    await expect(page.getByLabel('Nom du schéma')).toHaveValue(
      'Phase en cours'
    );
  });

  test('un retour en arrière ne relance pas la présentation', async ({
    page,
  }) => {
    await page.goto('/');
    await enregistrer(page, 'Sortie de mur');
    await page.goto('/schemas');
    await page.getByRole('button', { name: 'Présenter', exact: true }).click();
    const presentation = page.getByRole('dialog', { name: 'Présenter' });
    await expect(presentation).toBeVisible();
    await presentation
      .getByRole('button', { name: 'Quitter la présentation' })
      .click();
    // La demande a quitté l'historique en arrivant : recharger ne la rejoue
    // pas. Le brouillon s'écrit en différé : laisser passer l'écriture.
    await page.waitForTimeout(500);
    await page.reload();
    await expect(page.getByLabel('Nom du schéma')).toHaveValue('Sortie de mur');
    await expect(presentation).toHaveCount(0);
  });
});

test.describe('@critical présenter et voir en 3D, en mode simple', () => {
  test.use({ storageState: modeSimple });

  test('« Présenter » est dans la barre, comme en mode complet', async ({
    page,
  }) => {
    await page.goto('/');
    const presentation = await presenter(page);
    await presentation
      .getByRole('button', { name: 'Quitter la présentation' })
      .click();
    await expect(presentation).toHaveCount(0);
  });

  test('la 3D se trouve d’un geste, sur le terrain, et l’on en revient', async ({
    page,
  }) => {
    await page.goto('/');
    // Ni rangée d'outils ni menu : un bouton à côté de « Calques ».
    await expect(page.getByRole('tablist', { name: 'Vue' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Voir en 3D' }).click();
    await expect(
      page
        .getByRole('img', { name: /Vue 3D du bassin/ })
        .or(page.getByText(/La 3D n’est pas disponible/))
    ).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: 'Revenir en 2D' }).click();
    await expect(
      page.getByRole('group', { name: /Terrain de hockey subaquatique/ })
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Voir en 3D' })
    ).toBeVisible();
  });

  test('le menu « ⋯ » tient sans défiler à 375 × 812', async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, 'la mesure est celle du téléphone');
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    await page.getByRole('button', { name: 'Plus d’actions' }).click();
    const menu = page.getByRole('dialog', { name: 'Plus d’actions' });
    await expect(
      menu.getByRole('button', { name: 'Placer les Blancs en défense' })
    ).toBeInViewport();
    const corps = menu.locator('[data-dwc="sheet-body"]');
    expect(
      await corps.evaluate(el => el.scrollHeight - el.clientHeight)
    ).toBeLessThanOrEqual(0);
  });
});

/*
 * LES MESURES DE LA DÉCISION, GARDÉES. Avant (relevé du 02/12/2026) : à
 * 1 280 × 800, la vue avait sa rangée, 54 px au-dessus des outils, et le
 * terrain faisait 550 px de haut ; à 375 px, le titre avait 151 px et la
 * rangée d'outils en demandait 430 dans 343.
 */
test.describe('le terrain et le titre gardent leur place', () => {
  test('au bureau, la vue et les outils tiennent sur une rangée', async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'la mesure est celle du bureau');
    for (const [width, height, terrain] of [
      [1280, 800, 600],
      [1024, 768, 520],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.goto('/');
      const rangee = page.locator('.uwh-toolbar');
      await expect(rangee.getByRole('tablist', { name: 'Vue' })).toBeVisible();
      await expect(
        rangee.getByRole('tablist', { name: 'Outil' })
      ).toBeVisible();
      // Une rangée de segments : 46 px, pas 100.
      expect((await rangee.boundingBox())!.height).toBeLessThan(60);
      expect(
        await rangee.evaluate(el => el.scrollWidth - el.clientWidth)
      ).toBeLessThanOrEqual(0);
      const stage = (await page.locator('.uwh-stage').boundingBox())!;
      expect(stage.height).toBeGreaterThanOrEqual(terrain);
    }
  });

  test('au téléphone, le titre garde ses 151 px et les outils ne défilent plus', async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, 'la mesure est celle du téléphone');
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    const titre = (await page.getByLabel('Nom du schéma').boundingBox())!;
    expect(titre.width).toBeGreaterThanOrEqual(151);
    // Quatre boutons à côté du titre, chacun de 44 px au moins.
    const boutons = page.locator('.uwh-bar > button:visible');
    await expect(boutons).toHaveCount(4);
    for (const bouton of await boutons.all()) {
      const box = (await bouton.boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
    // Les six outils tiennent dans la rangée : plus rien hors de l'écran.
    const rangee = page.locator('.uwh-toolbar');
    await expect(rangee.getByRole('tab')).toHaveCount(6);
    expect(
      await rangee.evaluate(el => el.scrollWidth - el.clientWidth)
    ).toBeLessThanOrEqual(0);
  });
});
