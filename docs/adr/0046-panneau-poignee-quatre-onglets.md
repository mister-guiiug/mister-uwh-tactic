# 0046 — Le panneau par usage : une poignée au téléphone, quatre onglets

## Contexte

L'ADR 0017 a donné au mode complet un panneau « Réglages du schéma » à cinq
onglets : à côté du terrain au bureau, en feuille du bas au téléphone.
Relevé du 02/12/2026, Chromium, tableau neuf :

- **Au téléphone, deux barres d'onglets étaient empilées en bas.** La
  feuille fermée montrait ses cinq onglets (Étape, Jeton, Équipes, Règles,
  Bassin), posés sur les quatre entrées de la navigation (Tableau, Schémas,
  Séances, Plus) : neuf cibles voisines qui se ressemblent, et 70 px pris au
  terrain.
- **L'onglet « Étape » faisait 1 253 px pour 669 visibles** à 1 280 × 800. La
  consigne, le texte que l'entraîneur présente, venait après la carte
  « Premiers pas » (254 px), « Ajouter une étape », « Supprimer l'étape », les
  flèches de déplacement et la durée.
- **L'onglet « Équipes » faisait 1 536 px**, 2,3 écrans, avec cinq sections
  sans rapport entre elles : Mon effectif, Composition, L'adversaire qui
  réagit, Plonger ou remonter, Effectifs. « Plonger ou remonter » prenait
  342 px pour deux gestes : deux boutons « Toute l'équipe plonge » ne
  tiennent pas côte à côte dans 326 px.
- **« Règles » et « Bassin » étaient deux onglets pour douze contrôles** :
  huit dans le premier, quatre dans le second.

## Décision

**Le panneau se range par usage : ce qui sert à chaque phase se voit, le
reste est à un geste.**

### Au téléphone, une seule barre en bas

- **Fermée, la feuille n'est plus qu'une poignée d'une ligne** : l'étape en
  cours et le début de sa consigne, « Étape 3 / 5 · Le pivot droit
  transmet… ». Sans consigne : « Étape 3 / 5 · Ajouter une consigne ».
  - La consigne est coupée à un mot vers 80 caractères (`noteExcerpt`) ; la
    feuille de style coupe encore ce que l'écran ne loge pas.
  - 48 px de haut sur toute la largeur, sous le trait qui dit qu'une feuille
    se tire, avec un chevron qui dit dans quel sens elle ira.
- **La toucher ouvre la feuille à mi-hauteur, sur « Étape »**, quel que soit
  l'onglet resté ouvert : la poignée dit l'étape, et « Ajouter une consigne »
  doit mener à la consigne. Les onglets ne paraissent qu'alors.
- **Un bouton, nommé par ce qu'il affiche** (WCAG 2.5.3), sans `aria-label`.
  `aria-expanded` dit si la feuille est ouverte ; le nom ne change pas, comme
  le bouton d'enregistrement de l'ADR 0043. Elle se glisse toujours, un cran
  par geste, et Échap la referme en lui rendant le focus.
- **Fermée, les onglets et leur contenu sont `inert`** et retirés de ce qui
  se lit (`visibility: hidden`, après le repli). Ils restent montés : la
  composition choisie dans « Équipes » ne se perd pas en refermant.
- **Un jeton choisi mène toujours à ses réglages d'un geste** : « Détails du
  jeton », sur la barre posée sur le terrain, ouvre la feuille sur « Jeton ».
- **Le mode simple n'a pas ce panneau** (ADR 0020) : rien n'y change.

### L'onglet « Étape », autour de la consigne

Dans l'ordre :

1. la consigne, avec les mots du lexique qu'elle contient et, tant qu'elle
   est vide, « Écrire à partir du tableau » (ADR 0030) collé dessous ;
2. la durée et l'arrêt de jeu ;
3. les gestes sur l'étape — ajouter, supprimer, déplacer —, sous son rang
   dans la phase (« Étape 2 / 3 · 3 étapes ») ;
4. ce qu'elle porte : ses alertes (ADR 0043), ses flèches, ses zones et ses
   mots (ADR 0026) ;
5. ce qui la rejoue autrement : retourner la phase, replacer à l'engagement.

**La carte « Premiers pas » quitte le panneau**, avec ses textes. Ses trois
conseils se disent ailleurs, ou vont changer : toucher un joueur et « + »
ajoute une étape sont ceux que le guide du mode simple montre du doigt
(ADR 0020) ; le partage est écrit sur la barre dès 768 px ; le premier
lancement est revu à part. Sa clé, `mister-uwh-tactic:premiers-pas`, n'est
plus écrite ; elle reste une trace d'usage pour « Quoi de neuf » (ADR 0039)
sur l'appareil qui l'a fermée.

### Quatre onglets : « Règles » et « Bassin » deviennent « Terrain »

Étape, Jeton, Équipes, Terrain. « Terrain » est rangé **par fréquence
d'usage** :

1. **les situations du règlement** replacent l'étape en cours : à chaque
   phase qui part d'un arrêt de jeu. Ouvertes ;
2. **les officiels** : leur nombre et ce qu'on dessine d'eux par schéma, les
   replacer autour du palet par étape ;
3. **le bassin** : une fois par club, retenu pour les schémas neufs, puis à
   chaque bassin qu'on ne connaît pas ;
4. **le palet** : la hauteur d'un flick, presque jamais.

Les trois dernières se déplient.

**Aucun onglet n'était mémorisé, aucun lien n'y menait** (vérifié le
02/12/2026 : l'onglet est un `useState('step')` de `BoardScreen`, les
demandes au tableau de `request.ts` n'en nomment pas, aucun terme du lexique
n'y pointe). Il n'y a donc rien à replier de « Règles » ou « Bassin » vers
« Terrain ». Le jour où un onglet se mémorise ou se vise, `rules` et `pool`
devront y être lus comme `pitch`.

### « Équipes », par usage

- **Composition**, puis **Plonger ou remonter** : ouvertes, ce sont les
  gestes de chaque phase.
  - La liste des compositions et « Placer l'équipe » partagent une rangée.
    Le titre de la section nomme déjà la liste ; son libellé reste pour qui
    ne voit pas.
  - Une ligne par équipe : son nom, « Plonger », « Remonter ». Le nom
    accessible reprend le texte visible, puis l'équipe : « Plonger (Blancs) ».
  - Leurs aides tiennent sur une ligne.
- **L'adversaire qui réagit, Mon effectif, Effectifs** : repliées, dans cet
  ordre.

**Les replis** (`PanelSection`) sont des `<details className="uwh-details">`
dont le titre reste un `h3`. L'appareil retient ceux qu'on a ouverts
(`mister-uwh-tactic:replis`, un objet par identifiant de section, commun à
« Équipes » et à « Terrain ») ; une valeur illisible les rend repliés.

## Mesures

Relevé local du 02/12/2026, Chromium, mode complet. Le terrain est la boîte
`.uwh-stage` ; un onglet est mesuré par le défilement de son contenu, pied
du panneau compris (221 px en français).

| Fenêtre     | Mesure                         | Avant | Après |
| ----------- | ------------------------------ | ----- | ----- |
| 375 × 812   | Feuille fermée                 | 70    | 49    |
| 375 × 812   | Terrain                        | 433   | 454   |
| 390 × 664   | Terrain                        | 285   | 306   |
| 375 × 812   | Terrain, mode simple           | 473   | 473   |
| 390 × 664   | Terrain, mode simple           | 325   | 325   |
| 1 280 × 800 | « Étape », tableau neuf        | 1 253 | 971   |
| 1 280 × 800 | « Étape », exemple à l'étape 2 | 1 581 | 1 299 |
| 1 280 × 800 | « Équipes »                    | 1 536 | 792   |
| 1 280 × 800 | « Règles », puis « Terrain »   | 1 195 | 718   |
| 1 024 × 768 | Terrain                        | 470   | 470   |
| 1 280 × 800 | Terrain                        | 550   | 550   |

- « Équipes » tient en 1,18 écran (792 px pour 669 visibles), contre 2,3.
  Ses cinq titres se voient sans défiler.
- Son contenu propre fait 539 px dans les cinq langues. En espagnol, le pied
  du panneau est plus haut (241 px) : 836 px, 1,25 écran.
- « Terrain » tient en 1,07 écran.

## Conséquences

- **Désagréable** : au téléphone, atteindre « Équipes » ou « Terrain »
  demande deux gestes — la poignée, puis l'onglet — là où un toucher sur
  l'onglet suffisait. « Jeton » garde son chemin direct.
- **Désagréable** : la poignée rouvre toujours sur « Étape ». Qui referme la
  feuille pour voir le terrain depuis « Équipes » doit y revenir.
- **Désagréable** : les aides raccourcies ne disent plus comment se lit une
  composition (« 3-2-1, ce sont trois avants, deux pivots, un arrière »), ni
  qu'un porteur qui remonte lâche le palet. Le lexique nomme les postes ;
  l'inspecteur du jeton dit la règle du porteur.
- **Désagréable** : un repli fermé cache ses contrôles à l'audit. `a11y.spec`
  audite « Équipes » et « Terrain » tels qu'ils s'ouvrent, puis toutes leurs
  sections dépliées.
- **Désagréable** : les officiels et le bassin sont à un geste de plus, une
  fois par appareil.
- Les clés `panel.rules`, `panel.pool`, `panel.expand`, `panel.collapse`,
  `board.tip*`, `depth.teamDive` et `depth.teamUp` disparaissent ;
  `panel.pitch` et `panel.addNote` arrivent.
- En mode simple, la marge sous le pied de page perd 21 px : elle se réglait
  sur la hauteur de la feuille fermée, que ce mode n'a pas.
- **Reste à faire** : à 390 × 664, la feuille à mi-hauteur ne laisse que
  23 px au terrain, avant comme après. La poignée n'y change rien.
- Au téléphone, le pied de page de la famille, au bas du panneau, sort de
  ce qui se lit tant que la feuille est fermée. Elle le coupait déjà ;
  `smoke.spec` l'ouvre avant de le chercher.
- Le poids : relevé local du 02/12/2026, préchargé 252,0 kB (borne 271),
  total 802,9 kB (borne 830). La poignée est dans l'accueil, avec le
  panneau ; la carte « Premiers pas » en sort.

## Écarté

- **Garder les onglets sur la feuille fermée, en plus petits** : neuf cibles
  restent neuf cibles, sous les 44 px.
- **Rouvrir la feuille sur le dernier onglet** : le panneau passe à
  « Jeton » dès qu'on touche un joueur (ADR 0017). La poignée aurait dit
  « Ajouter une consigne » et ouvert l'inspecteur.
- **Mémoriser l'onglet ouvert** : « Étape » est l'onglet d'arrivée
  (ADR 0017), et la poignée y ramène.
- **« Réduire le panneau » sur la poignée ouverte** : un bouton bascule
  garde son nom, `aria-expanded` dit l'état.
- **Un accordéon uniforme, « Composition » comprise** : une ligne de repli
  fait 44 px, un titre 20. Deux sections ouvertes de plus de 24 px chacune,
  et l'onglet repassait 1,2 écran.
- **« Plonger » et « Remonter » en icônes seules** : c'est ce que l'ADR 0043
  a retiré de la barre de lecture.
- **Replier aussi « Plonger ou remonter »** : c'est un geste de chaque
  étape, et l'onglet tient sans cela.
- **Reprendre les trois conseils dans le panneau, en plus court** : un
  conseil qu'on voit à chaque ouverture ne se lit plus, et le guide les
  montre là où ils servent.
