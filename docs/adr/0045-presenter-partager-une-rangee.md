# 0045 — « Présenter » d'un geste, « Partager » en une feuille, une rangée rendue au terrain

## Contexte

L'application sert à trois moments : PRÉPARER une phase chez soi, la MONTRER
au bord du bassin, la TRANSMETTRE aux joueurs. Relevé du 02/12/2026 :

- **« Présenter » était caché.** C'est le geste du bord du bassin, et il
  était au troisième groupe du menu « ⋯ », sous le pli au téléphone. Depuis
  la bibliothèque, il fallait ouvrir le schéma, ouvrir « ⋯ », faire défiler,
  puis toucher. Aucune vignette ne le proposait.
- **Le menu « ⋯ » portait treize actions en six groupes**, sur deux écrans
  de téléphone : le partage (lien, lien pour les joueurs, images, vidéo, QR
  code, fiche), « À toi de jouer », la vidéo de la 3D, « Présenter »,
  l'adversaire qui réagit, le mode, « Voir en 3D », « Nouveau schéma ».
- **Au bureau, 176 px de barres passaient avant le terrain.** À
  1 280 × 800, la vue (« 2D / 3D / Côte à côte ») avait sa rangée, 54 px à
  elle seule, au-dessus de celle des outils. Le terrain faisait 784 × 550.
  À 1 024 × 768, il faisait 528 × 470, et les six outils (622 px) défilaient
  déjà dans leurs 528.
- **Au téléphone, la rangée d'outils défilait** : 430 px dans 343, à 375 px
  de large. « Zone » et « Mot » étaient hors de l'écran.

## Décision

### 1. « Présenter », d'un geste

**Un bouton « Présenter » dans la barre du schéma**, en mode simple comme en
mode complet, à toutes les tailles (`workspace/WorkspaceBar.tsx`).

- **Dès 768 px**, une icône et le mot, entre « Rétablir » et « Partager ».
- **Au téléphone**, l'icône seule, dans un carré de 44 px. Son nom reste
  « Présenter » (`aria-label`), et le mot masqué est le même (WCAG 2.5.3).
- **La place, mesurée.** À 375 px, la barre a 343 px. Le titre en garde
  151 : c'est ce qu'il avait, et il n'est pas tronqué davantage. Il reste
  192 px, soit quatre cibles de 44 px et leurs écarts, pas cinq. Les quatre
  places vont à : annuler, « Présenter », enregistrer, « ⋯ ».
  - **« Présenter » prend la place de « Rétablir »**, le geste le plus rare
    de la barre. Au téléphone, « Rétablir » passe sous « ⋯ », et n'y paraît
    que s'il y a de quoi rétablir. « Annuler » reste à un toucher.
  - **« Partager » n'a pas de place non plus** : au téléphone, il est la
    première entrée de « ⋯ », et ouvre sa feuille.

**Un bouton « Présenter » sur chaque vignette de la bibliothèque**, à côté
d'« Ouvrir » (`SchemasScreen.tsx`).

- Il charge le schéma au tableau, puis demande la présentation par le chemin
  du lien pour les joueurs et des séances :
  `navigate('/', { state: { present: true } })` (ADR 0018, 0035).
- **Le brouillon non enregistré se rend**, comme à l'ouverture
  (`replaceDraft`, ADR 0008) : l'avis et son « Annuler » se lisent
  par-dessus la présentation.
- L'effectif n'est pas proposé : on vient montrer, pas préparer (ADR 0028).
- Les marges des deux boutons sont serrées (12 px au lieu de 16) et le menu
  « ⋯ » se range au bord de la vignette. Avec les marges ordinaires, le menu
  passait à la ligne en allemand et en néerlandais sur une vignette de
  278 px (quatre colonnes à 1 280 px).

**La mesure** (`app/usage.ts`) : `consultation`, `objet: presentation`,
`origine: tableau` ou `bibliotheque`. Une fois par session et par origine,
comme le reste. Une séance et le lien pour les joueurs gardent leurs propres
compteurs ; la palette n'en a pas.

### 2. « Partager » a sa feuille, et « ⋯ » devient court

**Une feuille « Partager »** (`workspace/ShareSheet.tsx`) : le lien, le lien
pour les joueurs, l'image de l'étape, celle de la phase, la phase en vidéo,
le QR code, la fiche à imprimer. Chaque entrée garde sa phrase.

- **Dès 768 px, le bouton « Partager » de la barre l'ouvre.** Il partageait
  le lien d'un geste, et faisait double emploi avec la première entrée du
  menu. De 768 à 1 024 px, il se réduit à son icône : « Présenter » garde
  son mot, c'est la tablette du bord du bassin.
- **Au téléphone, elle s'ouvre depuis « ⋯ »** (voir plus haut).
- **La vidéo de la vue 3D n'y paraît qu'avec la 3D.** En 2D, l'entrée était
  grisée et renvoyait à une vue qu'on n'avait pas sous les yeux. La phase en
  vidéo (ADR 0021) sort du tableau 2D et ne demande rien.
- « Quoi de neuf » (ADR 0039) ouvre cette feuille pour le lien des joueurs :
  la demande s'appelle `share`, et plus `menu` (`board/request.ts`).

**Un menu « ⋯ » court** (`workspace/ActionsMenu.tsx`) garde ce qui n'a pas
d'autre place :

- « À toi de jouer » (ADR 0022) ;
- le changement de mode (ADR 0020) ;
- en mode simple seulement, l'adversaire qui réagit, avec sa phrase
  (ADR 0032) : le mode complet l'a dans l'onglet « Équipes ».

Soit deux entrées en mode complet, quatre en mode simple. Au téléphone,
« Partager » s'y ajoute, et « Rétablir » quand il y a lieu : cinq entrées
en mode simple, six après une annulation, sans défilement à 375 × 812 (492
puis 548 px de contenu, pour un écran de 812).

**Ce qui en part trouve sa place :**

- **« Présenter »** : son bouton.
- **« Nouveau schéma »** quitte le tableau. La bibliothèque a « Créer un
  schéma », et la palette (Ctrl+K) reçoit la commande, qu'elle n'avait pas.
  Les deux rendent le brouillon par `replaceDraft` : l'avis propre au menu
  (« Tableau vierge, à l'engagement ») disparaît.
- **« Voir en 3D »** : un bouton posé sur le terrain, à côté de « Calques »
  (`workspace/ViewToggle.tsx`). Il nomme la vue où il mène, « Voir en 3D »
  puis « Revenir en 2D ». Au téléphone, il se réduit à « 3D » ou « 2D »,
  deux lettres qui figurent dans son nom.

### 3. Une rangée au lieu de deux

**Le choix de la vue rejoint la rangée d'outils**
(`workspace/BoardToolbar.tsx`), et la rangée prend la forme la plus lisible
qui tient dans sa largeur :

1. le mot entier à côté de l'icône ;
2. le mot court (« Choisir », « Déplacer »), des marges serrées ;
3. le mot court sous l'icône, la forme du téléphone ;
4. l'icône seule, qui garde son nom et le dit au survol.

- **La forme se mesure, elle ne se devine pas.** La rangée essaie chaque
  forme avant la peinture et garde la première qui ne déborde pas
  (`scrollWidth`). Mesurée sur la rangée, pas sur l'écran : à côté du
  panneau, une tablette la rend aussi étroite qu'un téléphone, et les cinq
  langues n'ont pas la même largeur.
- **Quand rien ne tient** (l'outil « Zone » et ses deux formes au
  téléphone, les deux vues côte à côte sur un écran juste assez large), la
  rangée garde le mot sous l'icône. Elle défile au téléphone, comme avant,
  et se replie sur grand écran.
- **Sous 1 024 px, la vue quitte la rangée** pour le bouton posé sur le
  terrain, en mode complet aussi. Il n'y a là que deux vues (« Côte à
  côte » demande 1 100 px), et c'est ce qui rend ses 87 px à la rangée du
  téléphone.
- **Au téléphone, tenu droit ou couché, « Calques » et le bouton de vue
  sont deux carrés de 36 px**, avec 44 px au doigt. Couché en mode complet,
  le terrain ne fait que 123 px de haut à 812 × 375 : en toutes lettres,
  les deux boutons en couvraient le tiers.

## Ce que ça donne, mesuré

Le terrain (`.uwh-stage`), en mode complet, avant puis après :

| Fenêtre     | Avant     | Après     | Rendu au terrain |
| ----------- | --------- | --------- | ---------------- |
| 1 280 × 800 | 784 × 550 | 784 × 604 | 54 px            |
| 1 024 × 768 | 528 × 470 | 528 × 524 | 54 px            |
| 375 × 812   | 343 × 433 | 343 × 433 | 0                |
| 390 × 664   | 358 × 285 | 358 × 285 | 0                |

- Les mêmes hauteurs dans les cinq langues, à 1 280 comme à 1 024 px. À
  1 280 px, le français, l'espagnol, le néerlandais et l'allemand prennent
  le mot court ; l'anglais garde le mot entier. À 1 024 px, tous prennent
  le mot sous l'icône.
- **Au téléphone, la rangée ne défile plus** : 343 px dans 343 à 375 px de
  large, dans les cinq langues, les six outils à l'écran et étiquetés. À
  360 px, le néerlandais passe à l'icône seule (334 px dans 328).
- **Le titre du téléphone** : 151 px à 375 px, 166 à 390, comme avant.
- **Le titre du bureau cède 149 px** à « Présenter » et à l'icône de
  « Partager » : 563 px à 1 280 (712 avant), 307 à 1 024 (456 avant), 183
  à 768. « Schéma sans titre » y tient encore.

## Conséquences

- **Le poids**, mesuré en local le 02/12/2026 sur la branche de départ puis
  avec ce changement : préchargé 252,1 → 252,5 kB (borne 271), total
  804,0 → 803,4 kB (borne 830). Le bouton de partage du socle quitte
  l'accueil ; les deux feuilles restent dans le morceau chargé à la
  demande. `pwa-doctor --strict` reste à 0/0/0.
- **Désagréable : au téléphone, partager le lien prend un toucher de plus**
  (« ⋯ », « Partager », « Partager le lien », contre deux). « Présenter »
  en perd deux ; la barre n'a pas la place des deux boutons.
- **Désagréable : « Rétablir » est à deux touchers au téléphone**, et
  absent du menu tant qu'il n'y a rien à rétablir.
- **Désagréable : le choix de la vue n'est pas au même endroit partout.**
  Dans la rangée d'outils en mode complet dès 1 024 px ; sur le terrain
  ailleurs. Un seul contrôle à la fois, mais deux places.
- **La feuille « Partager » défile sur un téléphone court** : sept entrées
  font 568 px, pour 508 à 390 × 664. Le menu d'avant défilait partout.
- **Revient sur l'ADR 0017** : « une carte de la bibliothèque = "Ouvrir" et
  un menu » devient « Ouvrir », « Présenter » et un menu ; « Partager »,
  dans la barre, ouvre une feuille au lieu de partager le lien ; le menu
  groupé (Partager, Montrer, Schéma) n'a plus de groupes.
- **Revient sur l'ADR 0020** : la 3D du mode simple ne se regarde plus
  depuis « ⋯ ».
- **Revient sur l'ADR 0035** : « Lien pour les joueurs » est dans
  « Partager », plus au menu « ⋯ ».
- **Les e2e ne cherchent plus les boutons eux-mêmes** : `e2e/gestes.ts`
  sait où sont « Présenter », « Partager », la 3D, « Rétablir » et
  « Nouveau schéma » au bureau et au téléphone.

## Écarté

- **« Présenter » dans la frise, près de « Lire ».** En mode simple, à
  375 px, la frise tient sur un rang : un bouton de plus n'y laisse plus
  la place d'une pastille d'étape. En mode complet, le rang des gestes
  porte déjà jusqu'à sept cibles de 44 px, qui ne tiennent pas dans les
  343 px de l'écran (ADR 0043).
- **Annuler et rétablir regroupés derrière un seul bouton.** Annuler est le
  geste de rattrapage du doigt qui a glissé : il serait passé à deux
  touchers.
- **Un cinquième bouton dans la barre du téléphone.** Il faudrait 391 px
  pour un titre de 151 : plus que l'écran.
- **Annuler et rétablir posés sur le terrain**, comme dans une application
  de dessin. Au téléphone, « Calques » y recouvrait déjà le coin du bassin
  (retour du 20/11/2026) ; le terrain se range pour lui faire une place
  (`dockCorner`), pas deux.
- **Un sélecteur « 2D | 3D » à deux segments sur le terrain.** Au doigt, il
  fait une centaine de pixels de large : à 390 × 664, où le terrain se
  range à droite et laisse 114 px, il mordrait sur le bassin avec
  « Calques ». Le bouton fait 36 px.
- **« Présenter » dans le menu « ⋯ » de la vignette.** Deux touchers au
  lieu d'un, pour le geste qu'on vient faire au bord du bassin.
- **Les icônes seules au téléphone.** Six cibles de 44 px et le choix de la
  vue font environ 400 px : la rangée défilerait encore. Sortir la vue de
  la rangée suffit, et les outils gardent leurs mots (ADR 0017).
- **Des seuils de largeur écrits dans la feuille de style** (requêtes de
  conteneur) : il en faudrait un par forme, par langue et par contenu de la
  rangée. La mesure n'en demande aucun.
