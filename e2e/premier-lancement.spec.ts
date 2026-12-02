import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { expectNoA11yViolations } from '@mister-guiiug/dev-pwa-config/playwright-a11y';

/**
 * LE PREMIER LANCEMENT, DE BOUT EN BOUT (ADR 0047) : un appareil qui n'a
 * jamais servi. Rien n'est rangé d'avance — pas même le mode que pose le
 * reste de la suite (`playwright.config.ts`), et qui suffit à dire qu'un
 * appareil a déjà eu son premier lancement.
 *
 * Le téléphone y part en mode simple, le grand écran en mode complet : les
 * deux projets voient le même accueil, et ce qui les distingue est dit.
 */
test.use({ storageState: { cookies: [], origins: [] } });

const accueil = (page: Page) =>
  page.getByRole('region', { name: 'Bienvenue', exact: true });

const guide = (page: Page) =>
  page.getByRole('region', { name: 'Votre première phase' });

async function ouvrir(page: Page) {
  await page.goto('/');
  // Ce que SEUL React rend : le tableau, pas le contenu servi aux robots.
  await expect(
    page.getByRole('group', { name: /Terrain de hockey subaquatique/ })
  ).toBeVisible();
}

test.describe('@critical le premier lancement', () => {
  test('dit ce que fait l’application, sans demander de mode', async ({
    page,
    isMobile,
  }) => {
    await ouvrir(page);
    const carte = accueil(page);
    await expect(carte).toBeVisible();
    await expect(carte).toContainText(
      'Préparez une phase de jeu, montrez-la au bord du bassin, envoyez-la à vos joueurs.'
    );
    await expect(carte.getByRole('button')).toHaveText([
      'Ouvrir un exemple',
      'Commencer sur un tableau vide',
    ]);
    // Le mode est dit, en une ligne ; la question d'avant n'est plus posée.
    await expect(carte).toContainText(
      isMobile
        ? 'Mode simple. Le mode complet est dans « ⋯ ».'
        : 'Mode complet. Le mode simple est dans « ⋯ ».'
    );
    await expect(
      page.getByRole('button', { name: 'Garder le mode simple' })
    ).toHaveCount(0);
    // Une carte à la fois : le guide attend la réponse.
    await expect(guide(page)).toHaveCount(0);

    // Et le choix est bien là où la ligne le dit.
    await page.getByRole('button', { name: 'Plus d’actions' }).click();
    await expect(
      page
        .getByRole('dialog', { name: 'Actions du schéma' })
        .getByRole('button', {
          name: isMobile ? /^Mode complet/ : /^Mode simple/,
        })
    ).toBeVisible();
  });

  test('un exemple s’ouvre en un toucher, et l’accueil ne revient pas', async ({
    page,
    isMobile,
  }) => {
    await ouvrir(page);
    await accueil(page)
      .getByRole('button', { name: 'Ouvrir un exemple' })
      .click();
    const choix = page.getByRole('dialog', { name: 'Ouvrir un exemple' });
    await expect(choix.getByRole('button')).toHaveCount(3);
    await choix.getByRole('button', { name: /^Engagement en 3-2-1/ }).click();

    await expect(page.getByLabel('Nom du schéma')).toHaveValue(
      'Engagement en 3-2-1'
    );
    await expect(
      page.getByText('Exemple ouvert dans le tableau.')
    ).toBeVisible();
    await expect(accueil(page)).toHaveCount(0);
    // Trois étapes : une phase, pas une position.
    await expect(page.getByRole('button', { name: /^Étape 3/ })).toBeVisible();

    const espace = page.locator('.uwh-workspace');
    if (isMobile) {
      // En mode simple : six contre six, comme un schéma neuf.
      await expect(
        page.getByRole('button', { name: /remplaçant/ })
      ).toHaveCount(0);
      await expect(page.getByRole('button', { name: /^Arbitre/ })).toHaveCount(
        0
      );
      // Le guide des quatre gestes attend son premier tableau vide ; il n'en
      // reste que le doigt, sur « Lire ».
      await expect(guide(page)).toHaveCount(0);
      await expect(espace).toHaveAttribute('data-guide', 'play');
      await page.getByRole('button', { name: 'Lire', exact: true }).click();
      await expect(espace).not.toHaveAttribute('data-guide');
    } else {
      await expect(
        page.getByRole('button', { name: /^Arbitre/ }).first()
      ).toBeVisible();
    }

    // Le brouillon s'écrit avec un délai : on lui laisse le temps, puis on
    // rouvre. L'exemple est là, l'accueil non, et le guide attend toujours.
    await page.waitForTimeout(500);
    await page.reload();
    await expect(page.getByLabel('Nom du schéma')).toHaveValue(
      'Engagement en 3-2-1'
    );
    await expect(accueil(page)).toHaveCount(0);
    await expect(guide(page)).toHaveCount(0);
  });

  test('« Commencer sur un tableau vide » : la carte part, le guide suit au téléphone', async ({
    page,
    isMobile,
  }) => {
    await ouvrir(page);
    // POSÉ SUR LE TERRAIN, qui attend dessous : neutralisé, pour que le
    // clavier n'atteigne pas un jeton que la carte cache (WCAG 2.4.11).
    const terrain = page.locator('.uwh-stage');
    const vues = page.locator('.uwh-stage__views');
    await expect(vues).toHaveAttribute('inert', '');
    const avant = await terrain.boundingBox();
    await accueil(page)
      .getByRole('button', { name: 'Commencer sur un tableau vide' })
      .click();
    await expect(accueil(page)).toHaveCount(0);
    await expect(vues).not.toHaveAttribute('inert');
    await expect(page.getByRole('button', { name: /^Blanc 1,/ })).toBeVisible();
    // LE TERRAIN NE CHANGE PAS DE TAILLE À LA RÉPONSE. Dans le flux, la carte
    // lui prenait 210 px au téléphone : à 390 × 664 il se couchait, puis se
    // redressait sous le doigt. Le guide du téléphone, lui, tient en une
    // ligne au-dessus : sa hauteur est tolérée.
    const apres = await terrain.boundingBox();
    expect(apres!.width).toBe(avant!.width);
    expect(Math.abs(apres!.height - avant!.height)).toBeLessThanOrEqual(
      isMobile ? 80 : 1
    );
    if (isMobile) await expect(guide(page)).toContainText('geste 1 sur 4');
    else await expect(guide(page)).toHaveCount(0);

    await page.reload();
    await expect(page.getByRole('button', { name: /^Blanc 1,/ })).toBeVisible();
    await expect(accueil(page)).toHaveCount(0);
  });

  test('sans réponse, il attend à l’ouverture suivante', async ({ page }) => {
    await ouvrir(page);
    await expect(accueil(page)).toBeVisible();
    await page.reload();
    await expect(
      page.getByRole('group', { name: /Terrain de hockey subaquatique/ })
    ).toBeVisible();
    await expect(accueil(page)).toBeVisible();
  });

  test('« Tous les exemples » ouvre le choix de la bibliothèque', async ({
    page,
  }) => {
    await ouvrir(page);
    await accueil(page)
      .getByRole('button', { name: 'Ouvrir un exemple' })
      .click();
    await page.getByRole('link', { name: 'Tous les exemples' }).click();
    await expect(page).toHaveURL(/\/schemas$/);
    const choix = page.getByRole('dialog', { name: 'Ouvrir un exemple' });
    await expect(choix.getByRole('button')).toHaveCount(13);
    await choix.getByRole('button', { name: /^Le chat au milieu/ }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByLabel('Nom du schéma')).toHaveValue(
      'Le chat au milieu'
    );
    await expect(accueil(page)).toHaveCount(0);
  });
});

for (const theme of ['light', 'dark'] as const) {
  test.describe(`@a11y premier lancement, thème ${theme === 'light' ? 'clair' : 'sombre'}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(valeur => {
        localStorage.setItem('dwc_theme', valeur);
      }, theme);
    });

    test('l’accueil et ses exemples, sans violation WCAG A/AA', async ({
      page,
      isMobile,
    }) => {
      await ouvrir(page);
      await expect(accueil(page)).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await expectNoA11yViolations(page, AxeBuilder, expect);

      // Le choix ouvert : les noms, les aides et « Tous les exemples ».
      const bouton = accueil(page).getByRole('button', {
        name: 'Ouvrir un exemple',
      });
      await bouton.click();
      await expect(
        page.getByRole('dialog', { name: 'Ouvrir un exemple' })
      ).toBeVisible();
      await expectNoA11yViolations(page, AxeBuilder, expect);

      // Au doigt, 44 px : les deux gestes de la carte, et chaque exemple.
      if (!isMobile) return;
      for (const cible of [
        bouton,
        accueil(page).getByRole('button', {
          name: 'Commencer sur un tableau vide',
        }),
        page.getByRole('link', { name: 'Tous les exemples' }),
        page.getByRole('button', { name: /^Changement d’aile/ }),
      ]) {
        const boite = await cible.boundingBox();
        expect(boite!.height).toBeGreaterThanOrEqual(44);
      }
    });
  });
}
