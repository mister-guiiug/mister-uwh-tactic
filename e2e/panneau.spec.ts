import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { expectNoA11yViolations } from '@mister-guiiug/dev-pwa-config/playwright-a11y';
import { deplier, ouvrirOnglet, panneau, poignee, repli } from './panneau.ts';

/**
 * LE PANNEAU « RÉGLAGES DU SCHÉMA » (ADR 0046).
 *
 * Au téléphone, la feuille fermée empilait cinq onglets sur les quatre
 * entrées de la barre basse. Elle n'est plus qu'une poignée d'une ligne, qui
 * dit l'étape et sa consigne ; les onglets ne paraissent qu'une fois la
 * feuille ouverte. Ils sont quatre : « Règles » et « Bassin » sont réunis
 * dans « Terrain », et les sections moins fréquentes se déplient.
 */
test.describe('@critical le panneau du schéma', () => {
  test('@a11y au téléphone, la feuille fermée est une poignée d’une ligne', async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, 'la feuille et sa poignée n’existent qu’au téléphone');
    await page.goto('/');
    const bouton = poignee(page);
    const feuille = page.locator('.uwh-panel');

    // UNE LIGNE, UNE CIBLE : l'étape, et l'invitation à écrire sa consigne.
    await expect(bouton).toBeVisible();
    await expect(bouton).toHaveAccessibleName(
      'Étape 1 / 1 · Ajouter une consigne'
    );
    await expect(bouton).toHaveAttribute('aria-expanded', 'false');
    await expect(feuille).toHaveAttribute('data-sheet', 'peek');
    // Aucun onglet tant qu'elle est fermée : une seule barre en bas.
    await expect(panneau(page).getByRole('tab')).toHaveCount(0);
    await expect(page.getByRole('tabpanel')).toHaveCount(0);
    const cible = (await bouton.boundingBox())!;
    const fermee = (await feuille.boundingBox())!;
    const barre = (await page
      .locator('[data-dwc="bottom-nav"]')
      .boundingBox())!;
    expect(cible.height).toBeGreaterThanOrEqual(44);
    expect(cible.width).toBeGreaterThan(300);
    // Une ligne : la feuille fermée ne dépasse pas sa poignée et son filet.
    expect(fermee.height).toBeLessThan(56);
    expect(fermee.y + fermee.height).toBeLessThanOrEqual(barre.y + 1);
    await expectNoA11yViolations(page, AxeBuilder, expect);

    // LA TOUCHER OUVRE LA FEUILLE, sur « Étape » ; les onglets paraissent.
    await bouton.click();
    await expect(bouton).toHaveAttribute('aria-expanded', 'true');
    await expect(feuille).toHaveAttribute('data-sheet', 'half');
    await expect(panneau(page).getByRole('tab')).toHaveText([
      'Étape',
      'Jeton',
      'Équipes',
      'Terrain',
    ]);
    await expect(
      page.getByRole('tab', { name: 'Étape', exact: true })
    ).toHaveAttribute('aria-selected', 'true');
    await expectNoA11yViolations(page, AxeBuilder, expect);

    // LA CONSIGNE EST EN TÊTE, et la poignée la reprend.
    const consigne = page.getByLabel('Consigne de l’étape 1');
    await expect(consigne).toBeVisible();
    await consigne.fill('Le pivot droit transmet au centre.');
    await expect(bouton).toHaveAccessibleName(
      'Étape 1 / 1 · Le pivot droit transmet au centre.'
    );

    // Échap la referme et rend le focus à la poignée ; rien ne reste à lire.
    await consigne.press('Escape');
    await expect(bouton).toHaveAttribute('aria-expanded', 'false');
    await expect(bouton).toBeFocused();
    await expect(panneau(page).getByRole('tab')).toHaveCount(0);
  });

  test('au téléphone, un jeton choisi mène à ses réglages d’un geste', async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, 'sur grand écran, l’inspecteur est à côté du tableau');
    await page.goto('/');
    await page.getByRole('button', { name: /^Blanc 2,/ }).focus();
    await page
      .getByRole('group', { name: /^Blanc 2/ })
      .getByRole('button', { name: 'Détails du jeton' })
      .click();
    await expect(page.locator('.uwh-panel')).toHaveAttribute(
      'data-sheet',
      'half'
    );
    await expect(
      page.getByRole('tab', { name: 'Jeton', exact: true })
    ).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByLabel('Nom', { exact: true })).toBeVisible();

    // La poignée dit l'étape : refermée puis rouverte, elle mène à l'étape,
    // pas à l'onglet resté ouvert.
    await poignee(page).click();
    await expect(poignee(page)).toHaveAttribute('aria-expanded', 'false');
    await poignee(page).click();
    await expect(
      page.getByRole('tab', { name: 'Étape', exact: true })
    ).toHaveAttribute('aria-selected', 'true');
  });

  test('« Terrain » réunit « Règles » et « Bassin », et retient ses replis', async ({
    page,
  }) => {
    await page.goto('/');
    await ouvrirOnglet(page, 'Terrain');
    const onglet = page.getByRole('tabpanel');
    await expect(onglet.getByRole('heading', { level: 3 })).toHaveText([
      'Situations du règlement',
      'Officiels',
      'Bassin',
      'Le palet',
    ]);
    await expect(
      page.getByRole('tab', { name: /^(Règles|Bassin)$/ })
    ).toHaveCount(0);
    // Ce qui sert à chaque phase est ouvert ; le reste se déplie.
    await expect(onglet.getByLabel('Situation', { exact: true })).toBeVisible();
    await expect(onglet.getByLabel('Longueur (m)')).toBeHidden();

    const bassin = await deplier(page, 'Bassin');
    await bassin.getByLabel('Longueur (m)').fill('21');
    await expect(bassin.getByLabel('Longueur (m)')).toHaveValue('21');
    const officiels = await deplier(page, 'Officiels');
    await expect(officiels.getByLabel('Arbitres dans l’eau')).toBeVisible();

    // L'appareil s'en souvient : au rechargement, les mêmes sont ouverts.
    // L'écriture suit l'événement `toggle`, qui arrive un instant après le
    // clic : recharger aussitôt la devançait (vu à l'intégration, 02/12/2026).
    await expect
      .poll(() =>
        page.evaluate(() => {
          const replis = JSON.parse(
            localStorage.getItem('mister-uwh-tactic:replis') ?? '{}'
          ) as Record<string, unknown>;
          return Object.values(replis).filter(v => v === true).length;
        })
      )
      .toBe(2);
    await page.reload();
    await ouvrirOnglet(page, 'Terrain');
    await expect(repli(page, 'Bassin')).toHaveAttribute('open', '');
    await expect(repli(page, 'Officiels')).toHaveAttribute('open', '');
    await expect(repli(page, 'Le palet')).not.toHaveAttribute('open', '');
  });

  test('« Équipes » montre la composition et la profondeur, et replie le reste', async ({
    page,
  }) => {
    await page.goto('/');
    await ouvrirOnglet(page, 'Équipes');
    const onglet = page.getByRole('tabpanel');
    await expect(onglet.getByRole('heading', { level: 3 })).toHaveText([
      'Composition',
      'Plonger ou remonter',
      'L’adversaire qui réagit',
      'Mon effectif',
      'Effectifs',
    ]);
    await expect(
      onglet.getByRole('button', { name: 'Placer l’équipe' })
    ).toBeVisible();
    await expect(
      onglet.getByRole('button', { name: 'Plonger (Blancs)' })
    ).toBeVisible();
    await expect(onglet.getByLabel('Joueurs blancs dans l’eau')).toBeHidden();

    // Un joueur de moins, depuis la section dépliée.
    const effectifs = await deplier(page, 'Effectifs');
    await effectifs.getByLabel('Joueurs blancs dans l’eau').selectOption('5');
    await expect(page.getByRole('button', { name: /^Blanc 6,/ })).toHaveCount(
      0
    );
  });
});
