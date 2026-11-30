# 0042 — Qui est au fond, d'un coup d'œil

## Contexte

Au hockey subaquatique, savoir **qui est au fond** est l'information
tactique première : qui remonte respirer laisse un trou au fond (ADR 0014).
Le tableau 2D le disait mal. Relevé du 30/11/2026 :

- **Seul le joueur en surface était marqué**, d'un cercle pointillé blanc
  de 4 cm de trait (6 cm pour le pion du mode simple). Sur l'eau claire du
  terrain, ce blanc à 90 % fait **1,4:1** : on le devine plus qu'on ne le
  lit.
- **À l'engagement, les vingt jetons le portaient**, les huit remplaçants
  compris : du bruit, sur des joueurs hors du jeu.
- **Au fond, rien ne distinguait le jeton** : l'accent était sur la surface,
  là où le jeu ne se passe pas.
- Le compte des joueurs au fond par équipe existait déjà
  (`apneaTable(tactic).bottom`), mais **seulement dans la frise d'apnée**,
  une feuille qu'on ouvre exprès.
- **Le bouton de profondeur disparaissait** dès que plusieurs joueurs
  étaient sélectionnés : pour faire plonger une ligne, il fallait reprendre
  les joueurs un à un.

## Décision

**L'accent passe au fond, le compte se pose sur le terrain, et le geste se
fait à plusieurs.**

### Le jeton (`Board2D.tsx`)

- **Au fond** : le jeton est plein et net, posé sur une **ombre douce** —
  la lumière vient de la surface, l'ombre est dessous. Six ellipses
  concentriques à l'encre du bassin (`DEPTH.shadow`), chacune à 11 % : elles
  se cumulent à 37 % au bord du jeton et fondent à 11 % sur le dernier cran.
  - Pion : 0,95 m de rayon, pour un corps de 0,62 m.
  - Nageur : 1,38 × 0,44 m, centrée sous le corps, palmes comprises.
- **En surface** : le corps s'éclaircit (opacité **0,6**) et **une onde**
  l'entoure, deux ronds dans l'eau à l'encre du tracé (`DEPTH.ripple`) :
  - le premier à 60 % — **3:1** sur l'eau, le seuil d'un élément graphique
    (WCAG 1.4.11) ; le second, plus large, à moitié moins ;
  - pion : 0,76 et 0,92 m, trait de 6 cm ; nageur : 0,9 et 1,05 m, trait de
    5 cm — sous l'anneau de la sélection (1,15 m).
- **Le remplaçant n'a pas d'onde** : hors du jeu, rien ne le signale. Il
  reste éclairci, puisqu'il est en surface.
- **Les équipes restent lisibles** :
  - à 0,6, le numéro blanc des Noirs garde **5,9:1** sur l'eau ; à 0,5, il
    tombait à 4,3:1 ;
  - le corps blanc devient bleu pâle, cerné de son liseré sombre ;
  - l'eau ne change pas avec le thème : clair et sombre se lisent pareil.
- **Pendant un canard**, l'ombre et l'onde se fondent l'une dans l'autre
  avec `surfaceness`, au lieu de basculer d'un coup.
- Le jeton porte `data-depth` (`surface` ou `bottom`) : l'e2e lit ce que
  l'écran dessine.
- Les couleurs et opacités ont un nom, `DEPTH` dans `design/tokens.ts`.

**La 3D n'est pas touchée** : elle montre déjà la profondeur par la hauteur,
et rien n'y contredit le tableau.

### Le compteur « Au fond » (`workspace/DepthCounter.tsx`)

- **Une pastille sur le terrain** : « Au fond », puis un petit pion par
  équipe, à ses couleurs, qui porte le nombre. On reconnaît l'équipe sans
  lire de lettre. Une équipe sans personne dans l'eau n'a pas de pastille.
- **Partout où est le terrain** : posée dans les vues de la scène, elle se
  lit sur la 2D comme sur la 3D, en mode simple comme complet, en
  présentation aussi.
- **Le compte de ce qui est à l'écran** (`bottomCount`, `depth.ts`) : les
  joueurs dans l'eau dont le jeton est dessiné au fond. À l'arrêt, c'est
  exactement `apneaTable(tactic).bottom[step]` (un test le croise). En
  lecture, la pastille change quand le jeton change d'aspect, au lieu de
  garder le compte de l'étape de départ.
- **Où** : en bas à droite, le coin le plus libre — la plage côté Noirs,
  loin de l'arbitre de bord et des zones de remplacement.
  - Au téléphone tenu droit, le terrain se range à droite
    (`dockCorner`) : la pastille passe **en bas à gauche**, dans la place
    libre. À droite, elle recouvrait les palmes des Noirs contre leur mur.
  - Une barre posée en bas du terrain (gestes du jeton, consigne d'un outil,
    joueur suivi au téléphone) la fait monter au-dessus d'elle.
- **Elle ne prend aucun geste** (`pointer-events: none`) : un jeton dessous
  reste touchable.
- **Au lecteur d'écran**, la phrase de la frise d'apnée :
  « Au fond à cette étape : Blancs 3, Noirs 2. » Le dessin lui est caché.
  - Pas de région vivante : en lecture, la phrase changerait à chaque image.
  - L'étape racontée (ADR 0030) dit déjà qui plonge.
- **Masquable dans « Calques »** : `display.bottomCount`, facultatif — absent,
  le compteur se voit. Ni migration ni version ; le lien partagé ne le porte
  pas, comme les nages de la phase (ADR 0036).

### Plonger ou remonter à plusieurs

- **Une action du magasin**, `setSurfaces(ids, surface)` : un seul pas à
  défaire. Elle ne touche que les joueurs affichés, dans l'eau, posés à
  l'étape (`divers`, `depth.ts`) : **les remplaçants, les arbitres et le
  palet sont ignorés**. Quand rien ne change, l'historique ne bouge pas.
- **Un porteur qui remonte lâche le palet**, en groupe comme seul : la règle
  de `carry.ts` passe après chaque édition, et le palet reste au fond où il
  était.
- **La sélection** (`workspace/GroupDepthButton.tsx`) : « Plonger » dès
  qu'un joueur est en surface, « Remonter » s'ils sont tous au fond, en
  toutes lettres.
  - Il est dans la barre posée sur le terrain (téléphone) et dans
    l'inspecteur du groupe (grand écran), là où étaient déjà les rotations
    du groupe.
  - Il ne paraît pas quand la sélection n'a personne à faire plonger
    (arbitres, remplaçants, palet).
- **Toute une équipe**, dans l'onglet « Équipes »
  (`panels/TeamDepthSection.tsx`) : « Toute l'équipe plonge » et « Toute
  l'équipe remonte », pour chaque équipe, sur l'étape en cours.
  - Mêmes règles que la sélection. Un bouton qui ne changerait rien est
    grisé.
  - Le nom du bouton se termine par l'équipe (« Toute l'équipe plonge
    (Blancs) ») : dans la liste des boutons d'un lecteur d'écran, hors de
    son groupe, il dit laquelle.

## Le poids

Relevé local du 30/11/2026, `vite build` puis `pwa-bundle-budget` :

- **Préchargé** : 248,7 → 249,9 kB, sur une borne de 271. Le compteur, le
  bouton de groupe, l'ombre et l'onde vivent avec le tableau, dans
  l'accueil, avec les textes français.
- **Total** : 799,2 → 801,0 kB, sur une borne de 830. La section des
  équipes vient avec les onglets secondaires.

## Ce qui est écarté

- **Un filtre SVG (`feDropShadow`) ou un dégradé** pour l'ombre : un
  identifiant à rendre unique par tableau, et un flou recalculé à chaque
  image de la vidéo de phase (`stepImage.tsx`), qui sérialise le SVG.
  Des ellipses superposées n'ont ni l'un ni l'autre.
- **Une onde ondulée**, un cercle à lobes : essayée dans l'aperçu, elle se
  lisait comme une roue dentée à 24 px. Deux ronds dans l'eau se lisent
  comme ce qu'ils sont.
- **Un joueur en surface plus effacé encore** (0,4) : le corps blanc se
  fondait dans l'eau, et le numéro des Noirs passait sous 4,5:1.
- **Le compte de la frise seul** : juste à l'arrêt, en retard d'une étape
  pendant la lecture, quand les jetons, eux, ont déjà plongé.
- **Le compteur dans la frise**, à côté du bouton « Apnée » : le mode simple
  n'a pas ce bouton, et on regarde le terrain, pas la frise.
- **Un seul bouton par équipe** qui basculerait : son état ne dit rien
  quand l'équipe est à moitié au fond.

Le vocabulaire « En surface » / « Au fond », « Plonger » / « Remonter », est
celui de tout le tableau depuis le même lot : inspecteur, barre du jeton seul,
mode simple, clavier et étape racontée l'emploient tous.

## Conséquences

- L'engagement se lit d'un coup d'œil : douze joueurs dans l'eau, éclaircis
  et cernés de leur onde, huit remplaçants nus sur le banc ; à l'étape
  suivante, ceux qui ont plongé ressortent, pleins, sur leur ombre.
- **Les images d'étape, la fiche imprimée et la vidéo** dessinent l'ombre et
  l'onde : elles passent par `Board2D`. Le compteur, lui, n'y est pas : il
  vit sur la scène, pas dans le tableau.
- **Désagréable** : au téléphone tenu droit (375 × 812), la bande libre à
  gauche du bassin fait 76 px, la pastille 104. Elle déborde d'une trentaine
  de pixels sur le mètre de bassin derrière le mur des Noirs, sans toucher
  le terrain ; barre du jeton ouverte, elle monte au coin du terrain, côté
  Noirs, loin de l'engagement. Un jeton qui s'y trouverait resterait
  touchable, mais en partie caché.
- **Désagréable, et hérité** : un remplaçant entré en jeu par « Faire
  entrer » garde son numéro, de 7 à 10, donc `isSubstitute`. Le compteur,
  l'onde et le geste de groupe l'ignorent, comme la frise d'apnée
  (`apnea.ts`) et le porteur du palet (`carry.ts`) l'ignoraient déjà. Le
  compte peut sous-estimer une phase avec remplacement : la règle est à
  reprendre dans le modèle, pas ici.
- **Le mode simple** n'a pas de geste de groupe : sa barre parle d'un joueur
  à la fois, et une sélection multiple n'y naît qu'à Maj + clic, sur grand
  écran.
- Les tests figent :
  - le compte : celui de la frise à chaque étape, et la bascule en lecture
    (`depth.test.ts`) ;
  - le geste de groupe : un pas à défaire, remplaçants et arbitres exclus,
    rien dans l'historique quand rien ne change, le porteur qui lâche le
    palet, l'équipe entière (`depth.test.ts`) ;
  - le rendu, pion et nageur : l'ombre au fond, l'onde et l'éclaircissement
    en surface, le remplaçant sans onde ; le compteur, sa phrase, son
    masquage ; la barre et l'onglet « Équipes » (`Board2D.depth.test.tsx`).
- L'e2e (`e2e/qui-est-au-fond.spec.ts`) ouvre le tableau sur le build :
  l'engagement en surface, l'équipe qui plonge depuis « Équipes » puis
  « Annuler », une sélection qui plonge et remonte, « Calques » qui masque
  le compteur.
