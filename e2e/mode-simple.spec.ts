import { expect, test, type Page } from '@playwright/test';
import { E2E_ORIGIN } from './origin.ts';
import { ouvrirOnglet, panneau } from './panneau.ts';

/**
 * LE MODE SIMPLE (ADR 0020), choisi par le test lui-même : la suite tourne
 * en mode complet par défaut (`playwright.config.ts`).
 *
 * UN MODE RETENU, C'EST AUSSI UN APPAREIL QUI A EU SON PREMIER LANCEMENT
 * (ADR 0047) : pas d'accueil ici, le guide de la première phase est là
 * d'emblée. Le premier lancement lui-même, sans mode retenu, est dans
 * `premier-lancement.spec.ts`.
 */
test.use({
  storageState: {
    cookies: [],
    origins: [
      {
        origin: E2E_ORIGIN,
        localStorage: [
          { name: 'mister-uwh-tactic:mode', value: JSON.stringify('simple') },
        ],
      },
    ],
  },
});

const tokens = (page: Page, name: RegExp) => page.getByRole('button', { name });

test.describe('@critical le mode simple', () => {
  test('six contre six et le palet ; ni outils, ni onglets, ni vitesse', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(tokens(page, /^Blanc 1,/)).toBeVisible();
    await expect(tokens(page, /^Blanc \d+,/)).toHaveCount(6);
    await expect(tokens(page, /^Noir \d+,/)).toHaveCount(6);
    await expect(tokens(page, /remplaçant/)).toHaveCount(0);
    await expect(tokens(page, /^Arbitre/)).toHaveCount(0);
    await expect(page.getByRole('tab', { name: 'Passe' })).toHaveCount(0);
    await expect(page.getByRole('tab', { name: /^Étape/ })).toHaveCount(0);
    await expect(panneau(page)).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: /^Vitesse de lecture/ })
    ).toHaveCount(0);
    await expect(
      page.getByText(
        'Touchez un joueur pour le régler ; glissez-le pour le déplacer.'
      )
    ).toBeVisible();
  });

  test('un joueur se règle en toutes lettres, et la passe se trace en deux touchers', async ({
    page,
  }) => {
    await page.goto('/');
    await tokens(page, /^Blanc 1,/).click();
    // TOUS LES GESTES TIENNENT DANS L'ÉCRAN : la barre faisait 688 px dans
    // 341 au téléphone, « Sa nage » et la croix un écran plus loin.
    const barre = page.getByRole('group', { name: /^Blanc 1/ });
    expect(
      await barre.evaluate(el => el.scrollWidth <= el.clientWidth + 1)
    ).toBe(true);
    await expect(
      barre.getByRole('button', { name: 'Sa nage', exact: true })
    ).toBeInViewport({ ratio: 1 });
    await page.getByRole('button', { name: 'Plonger', exact: true }).click();
    await page.getByRole('button', { name: 'Donner le palet' }).click();
    await expect(
      page.getByRole('button', { name: 'Palet, porté par Blanc 1' })
    ).toBeVisible();

    await page.getByRole('button', { name: 'Passe à…' }).click();
    const consigne = page.getByText('Touchez le joueur qui reçoit la passe.');
    await expect(consigne).toBeVisible();
    // ENTIÈRE, au téléphone aussi : elle était coupée à 96 px, « Touchez le
    // joueur qui reç… », sous la classe du nom du joueur (02/12/2026).
    expect(
      await consigne.evaluate(el => el.scrollHeight <= el.clientHeight + 1)
    ).toBe(true);
    await tokens(page, /^Blanc 3,/).click();
    // Le palet change de mains (ADR 0041) : Blanc 3 le porte à l'étape 2.
    await expect(
      page.getByText(
        'Passe de Blanc 1 à Blanc 3, qui plonge pour la recevoir : il porte le palet à l’étape 2.'
      )
    ).toBeVisible();
  });

  test('la première phase guidée avance à chaque geste, puis s’efface', async ({
    page,
  }) => {
    await page.goto('/');
    const guide = page.getByRole('region', { name: 'Votre première phase' });
    await expect(guide).toContainText('geste 1 sur 4');
    // Le doigt du guide : un anneau sur un joueur blanc, puis sur le bouton.
    const workspace = page.locator('.uwh-workspace');
    await expect(page.locator('.uwh-guide-ring')).toHaveCount(1);

    await tokens(page, /^Blanc 1,/).click();
    await expect(workspace).toHaveAttribute('data-guide', 'dive');
    await expect(page.locator('.uwh-guide-ring')).toHaveCount(0);
    await page.getByRole('button', { name: 'Plonger', exact: true }).click();
    await expect(guide).toContainText('geste 2 sur 4');
    await expect(workspace).toHaveAttribute('data-guide', 'puck');
    await page.getByRole('button', { name: 'Donner le palet' }).click();
    await expect(guide).toContainText('geste 3 sur 4');
    await expect(workspace).toHaveAttribute('data-guide', 'step');
    await page
      .getByRole('button', { name: 'Ajouter une étape' })
      .first()
      .click();
    await expect(guide).toContainText('geste 4 sur 4');
    await page.getByRole('button', { name: 'Lire', exact: true }).click();
    await expect(guide).toContainText('C’est une phase de jeu !');

    await guide.getByRole('button', { name: 'Terminer' }).click();
    await expect(guide).toHaveCount(0);
    await expect(workspace).not.toHaveAttribute('data-guide');
    await page.reload();
    await expect(tokens(page, /^Blanc 1,/)).toBeVisible();
    await expect(
      page.getByRole('region', { name: 'Votre première phase' })
    ).toHaveCount(0);
  });

  test('« Tous les réglages » passe en mode complet, et s’en souvient', async ({
    page,
  }) => {
    await page.goto('/');
    // Le panneau du mode complet : au téléphone, sa poignée ; ses onglets
    // ne paraissent qu'une fois la feuille ouverte (ADR 0046).
    await page.getByRole('button', { name: 'Tous les réglages' }).click();
    await expect(panneau(page)).toBeVisible();
    await page.reload();
    await expect(panneau(page)).toBeVisible();
    await ouvrirOnglet(page, 'Étape');
    await expect(page.getByRole('tabpanel')).toBeVisible();
  });

  test('un toucher entre deux jetons demande lequel', async ({ page }) => {
    await page.goto('/');
    const a = await tokens(page, /^Blanc 1,/)
      .locator('circle')
      .first()
      .boundingBox();
    const b = await tokens(page, /^Blanc 2,/)
      .locator('circle')
      .first()
      .boundingBox();
    // Au milieu des deux centres : dans la zone de toucher de chacun.
    await page.mouse.click(
      (a!.x + a!.width / 2 + b!.x + b!.width / 2) / 2,
      (a!.y + a!.height / 2 + b!.y + b!.height / 2) / 2
    );
    const choix = page.getByRole('group', {
      name: 'Plusieurs jetons ici : lequel ?',
    });
    await expect(choix).toBeVisible();
    await choix.getByRole('button', { name: 'Blanc 2' }).click();
    await expect(choix).toHaveCount(0);
    await expect(tokens(page, /^Blanc 2,/)).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });

  test('couché, le téléphone donne tout l’écran au tableau', async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, 'le paysage plein écran est celui du téléphone');
    await page.setViewportSize({ width: 915, height: 412 });
    await page.goto('/');
    await expect(tokens(page, /^Blanc 1,/)).toBeVisible();
    await expect(page.locator('[data-dwc="bottom-nav"]')).toBeHidden();
  });
});
