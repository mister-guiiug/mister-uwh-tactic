// Suite a11y (axe-core + Playwright) : les quatre écrans, dans les deux thèmes.
//
// Le tag @a11y permet de filtrer en CI : `playwright test --grep @a11y`.
import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { expectNoA11yViolations } from '@mister-guiiug/dev-pwa-config/playwright-a11y';
import { ouvrirOnglet } from './panneau.ts';
import { nouveauSchema, ouvrirPartager } from './gestes.ts';

/*
 * CHAQUE ÉCRAN, ET PAS SEULEMENT L'ACCUEIL. Jusqu'au 06/11/2026, axe ne voyait
 * que l'accueil et À propos : Réglages (dialogue de confirmation, panneau
 * « Vos données », contrôles segmentés) et Compte (formulaire de connexion)
 * n'étaient jamais audités, alors que ce sont eux qu'une application étend.
 *
 * Chaque écran attend d'abord ce que SEUL React rend (le lien d'évitement et
 * le titre de la coquille) : le socle sert aux robots un contenu statique qui
 * a les mêmes mots, et un audit lancé dessus passerait sur une app morte.
 */
const ECRANS: {
  chemin: string;
  nom: string;
  pret: (page: Page) => Promise<void>;
}[] = [
  {
    chemin: '/',
    nom: 'accueil (tableau)',
    pret: async page => {
      await expect(
        page.getByRole('group', { name: /Terrain de hockey subaquatique/ })
      ).toBeVisible();
    },
  },
  {
    chemin: '/schemas',
    nom: 'Schémas',
    pret: async page => {
      await expect(page.getByText('Aucun schéma enregistré.')).toBeVisible();
    },
  },
  {
    chemin: '/notes',
    nom: 'Notes',
    pret: async page => {
      await expect(page.getByLabel('Nouvelle note')).toBeVisible();
    },
  },
  {
    chemin: '/reglages',
    nom: 'Réglages',
    pret: async page => {
      await expect(
        page.getByRole('heading', { level: 1, name: 'Réglages', exact: true })
      ).toBeVisible();
    },
  },
  {
    chemin: '/compte',
    nom: 'Compte',
    pret: async page => {
      await expect(
        page.getByRole('heading', { level: 1, name: 'Compte', exact: true })
      ).toBeVisible();
    },
  },
  {
    chemin: '/plus',
    nom: 'Plus',
    pret: async page => {
      await expect(
        page.getByRole('heading', { level: 1, name: 'Plus', exact: true })
      ).toBeVisible();
    },
  },
  {
    chemin: '/effectif',
    nom: 'Mon effectif',
    pret: async page => {
      // Un numéro nommé : sa main et son apnée paraissent, et sont auditées.
      const blanc1 = page.getByRole('group', { name: 'Blanc 1', exact: true });
      await blanc1.getByLabel('Prénom').fill('Paul');
      await expect(blanc1.getByLabel('Apnée (s)')).toBeVisible();
    },
  },
  {
    chemin: '/match',
    nom: 'Match',
    pret: async page => {
      // Lancé, avec une exclusion : le chrono, les équipes, les temps morts
      // et un compte à rebours sont audités.
      await page.getByRole('button', { name: 'Démarrer le match' }).click();
      await page.getByRole('button', { name: 'Exclure un joueur' }).click();
      const feuille = page.getByRole('dialog', { name: 'Exclure un joueur' });
      await feuille.getByLabel('Numéro').fill('4');
      await feuille
        .getByRole('button', { name: 'Exclure', exact: true })
        .click();
      await expect(
        page.getByRole('timer', { name: /^N° 4 des Blancs/ })
      ).toBeVisible();
    },
  },
  {
    chemin: '/lexique',
    nom: 'Lexique',
    pret: async page => {
      await expect(page.getByLabel('Chercher un mot')).toBeVisible();
    },
  },
  {
    chemin: '/seances',
    nom: 'Séances',
    pret: async page => {
      await expect(
        page.getByRole('button', { name: 'Nouvelle séance', exact: true })
      ).toBeVisible();
    },
  },
  {
    chemin: '/a-propos',
    nom: 'À propos',
    pret: async page => {
      await expect(page.locator('[data-dwc="family-about"]')).toBeVisible();
      await expect(page.locator('[data-dwc="app-footer"]')).toBeVisible();
    },
  },
];

/*
 * LE THÈME SOMBRE AUSSI. Playwright ouvre en clair, et la palette sombre, que
 * chaque application repeint à la main, n'était gardée nulle part. Le choix
 * est posé dans le stockage AVANT le chargement, sous la clé de
 * `ThemeProvider` ; le test vérifie ensuite que le fond est bien celui du
 * thème sombre, sinon un audit « sombre » mesurerait en silence le clair.
 */
const THEMES = [
  { nom: 'clair', valeur: 'light' },
  { nom: 'sombre', valeur: 'dark' },
] as const;

for (const theme of THEMES) {
  test.describe(`@a11y accessibilité, thème ${theme.nom}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(valeur => {
        localStorage.setItem('dwc_theme', valeur);
      }, theme.valeur);
    });

    for (const ecran of ECRANS) {
      test(`${ecran.nom} sans violation WCAG A/AA`, async ({ page }) => {
        await page.goto(ecran.chemin);
        await expect(
          page.locator('[data-dwc="app-shell-skip"]')
        ).toBeAttached();
        await ecran.pret(page);
        await expect(page.locator('html')).toHaveAttribute(
          'data-theme',
          theme.valeur
        );
        // L'attribut ne suffit pas : sans palette sombre derrière lui, le fond
        // resterait clair. On mesure donc la luminance du fond peint.
        const luminance = await page.evaluate(() => {
          const [r, g, b] = getComputedStyle(document.body)
            .backgroundColor.match(/\d+/g)!
            .slice(0, 3)
            .map(c => Number(c) / 255);
          return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
        });
        if (theme.valeur === 'dark') expect(luminance).toBeLessThan(0.2);
        else expect(luminance).toBeGreaterThan(0.8);
        await expectNoA11yViolations(page, AxeBuilder, expect);
      });
    }

    /*
     * CHAQUE ONGLET DU PANNEAU, LA FRISE D'APNÉE, « CALQUES », LE MENU « ⋯ »
     * ET LA FEUILLE « PARTAGER » (ADR 0045).
     * L'accueil ne montre qu'un onglet à la fois (ADR 0016) : un audit de la
     * page ouverte n'en voyait qu'un. Un jeton est sélectionné d'abord, pour
     * que l'inspecteur montre ses champs. Au téléphone, la poignée ouvre la
     * feuille à mi-hauteur, et les onglets paraissent (ADR 0046).
     *
     * UN REPLI FERMÉ CACHE SES CONTRÔLES À L'AUDIT : « Équipes » et
     * « Terrain » sont audités tels qu'ils s'ouvrent, puis toutes leurs
     * sections dépliées.
     */
    test('panneau du tableau : chaque onglet, le menu, le partage', async ({
      page,
    }) => {
      await page.goto('/');
      await page.getByRole('button', { name: /^Blanc 1,/ }).focus();
      for (const onglet of ['Jeton', 'Étape', 'Équipes', 'Terrain']) {
        await ouvrirOnglet(page, onglet);
        const contenu = page.getByRole('tabpanel');
        await expect(contenu).toBeVisible();
        await expectNoA11yViolations(page, AxeBuilder, expect);
        const replis = contenu.locator(
          'details.uwh-section:not([open]) > summary'
        );
        const fermes = await replis.count();
        for (let i = 0; i < fermes; i++) await replis.first().click();
        if (fermes > 0) {
          await expect(replis).toHaveCount(0);
          await expectNoA11yViolations(page, AxeBuilder, expect);
        }
      }
      await page.getByRole('button', { name: /^Apnée/ }).click();
      await expect(page.getByRole('dialog', { name: 'Apnée' })).toBeVisible();
      await expectNoA11yViolations(page, AxeBuilder, expect);
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: 'Calques' }).click();
      await expect(page.getByRole('dialog', { name: 'Calques' })).toBeVisible();
      await expectNoA11yViolations(page, AxeBuilder, expect);
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: 'Plus d’actions' }).click();
      await expect(
        page.getByRole('dialog', { name: 'Plus d’actions' })
      ).toBeVisible();
      await expectNoA11yViolations(page, AxeBuilder, expect);
      await page.keyboard.press('Escape');
      await ouvrirPartager(page);
      await expectNoA11yViolations(page, AxeBuilder, expect);
    });

    /*
     * LES EXEMPLES DE LA BIBLIOTHÈQUE, EN DEUX GROUPES. Le panneau ne s'ouvre
     * que sur un geste : l'audit de l'écran des schémas ne le voyait pas. Il
     * a trouvé, à sa première passe, un `aria-label` réduit au nom de
     * l'exemple sur des boutons qui affichent le nom ET l'aide
     * (`label-content-name-mismatch`, WCAG 2.5.3) : le bouton se nomme
     * désormais par ce qu'il affiche, comme le menu « ⋯ ».
     */
    test('exemples de la bibliothèque, ouverts', async ({ page }) => {
      await page.goto('/schemas');
      await expect(page.getByText('Aucun schéma enregistré.')).toBeVisible();
      await page.getByRole('button', { name: 'Exemples' }).click();
      const panneau = page.getByRole('dialog', { name: 'Ouvrir un exemple' });
      await expect(
        panneau.getByRole('list', { name: 'Exercices' })
      ).toBeVisible();
      await expectNoA11yViolations(page, AxeBuilder, expect);
    });

    /*
     * « CES N SCHÉMAS NE VIVENT QUE DANS CE NAVIGATEUR » (ADR 0049) : la
     * ligne ne paraît qu'à cinq schémas, et l'audit de la bibliothèque n'en
     * voit qu'un. Son texte et ses boutons, dans les deux thèmes.
     */
    test('ligne « ne vivent que dans ce navigateur »', async ({ page }) => {
      await page.goto('/');
      for (let i = 1; i <= 5; i++) {
        if (i > 1) await nouveauSchema(page);
        await page.getByLabel('Nom du schéma').fill(`Phase ${i}`);
        await page
          .getByRole('button', { name: /^Enregistrer/ })
          .first()
          .click();
        await expect(page.getByText(/Enregistré/).first()).toBeVisible();
      }
      await page.goto('/schemas');
      await expect(
        page.getByText('Ces 5 schémas ne vivent que dans ce navigateur.')
      ).toBeVisible();
      await expectNoA11yViolations(page, AxeBuilder, expect);
    });

    /*
     * LE CARNET DE JEU (ADR 0023) : la sélection et sa barre, la feuille de
     * partage ne paraissent que sur un geste, l'avis d'arrivée qu'à
     * l'ouverture d'un lien. L'audit de l'écran des schémas n'en voyait rien.
     */
    test('carnet de jeu : sélection, feuille, arrivée', async ({ page }) => {
      await page.goto('/');
      await page.getByLabel('Nom du schéma').fill('Sortie de mur');
      await page
        .getByRole('button', { name: /^Enregistrer/ })
        .first()
        .click();
      await expect(page.getByText(/Enregistré/).first()).toBeVisible();

      await page.goto('/schemas');
      // La vignette et ses gestes d'abord — « Ouvrir », « Présenter », le
      // menu (ADR 0045) : en sélection, ils sont masqués.
      await expect(
        page.getByRole('button', { name: 'Présenter', exact: true })
      ).toBeVisible();
      await expectNoA11yViolations(page, AxeBuilder, expect);
      await page
        .getByRole('button', { name: 'Sélectionner', exact: true })
        .click();
      await page
        .getByRole('checkbox', { name: 'Sélectionner « Sortie de mur »' })
        .check();
      await expect(page.getByText('1 schéma sélectionné')).toBeVisible();
      await expectNoA11yViolations(page, AxeBuilder, expect);

      await page.getByRole('button', { name: 'Partager la sélection' }).click();
      const feuille = page.getByRole('dialog', { name: 'Partager le carnet' });
      const champ = feuille.getByLabel('Lien du carnet');
      await expect(champ).toHaveValue(/#zc=/);
      await expect(
        feuille.getByAltText('QR code du lien vers ce carnet')
      ).toBeVisible();
      await expectNoA11yViolations(page, AxeBuilder, expect);

      await page.goto(await champ.inputValue());
      await expect(page.getByText(/1 schéma reçu/)).toBeVisible();
      await expectNoA11yViolations(page, AxeBuilder, expect);
    });
  });
}
