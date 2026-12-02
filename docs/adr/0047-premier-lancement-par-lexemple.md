# 0047 — Un premier lancement par l'exemple, « Plus » rangé par usage

## Contexte

L'application sert à préparer une phase de jeu, à la montrer au bord du
bassin, puis à la transmettre aux joueurs. Relevé du 02/12/2026, sur ce que
voit celui qui l'ouvre pour la première fois, et sur ce qu'il trouve ensuite
sous « Plus ».

- **Le premier lancement demandait de choisir un mode avant tout geste.**
  Au téléphone, sur un tableau vide, à l'engagement, une carte disait « Mode
  simple : six contre six, des pions, l'essentiel au doigt. Le mode complet
  garde tout le reste. », avec « Garder le mode simple » et « Mode complet »
  (ADR 0020). Celui qui arrive ne sait pas encore ce que fait l'application :
  on lui demandait de choisir entre deux façons de s'en servir.
- **Les treize exemples étaient deux écrans plus loin** : « Schémas », puis
  « Exemples ». Ce sont eux qui montrent ce que l'application sait faire
  (ADR 0038).
- **Sur grand écran, rien** : pas de carte, et les mêmes exemples au même
  endroit.
- **« Plus » rangeait sept entrées à plat** : Notes du coach, Mon effectif,
  Match, Lexique, Réglages, Compte, À propos. Le chrono de match, un outil du
  bord du bassin (ADR 0033), y était au même rang qu'« À propos ». Le rail du
  bureau les montrait dans le même ordre, tous en pied (ADR 0017).
- **« Compte » y annonçait** « Connexion, quand une synchronisation est
  configurée ». La production a un backend Supabase : la phrase décrivait
  l'installation, pas ce qu'on trouve derrière l'entrée.

Le préchargé était à 252,1 kB pour une borne de 271, le total à 804,0 kB pour
830, mesurés en local sur `a7fa361`.

## Décision

### L'accueil du premier lancement

**Une carte sur le tableau, à la place de celle du choix du mode** : une
phrase, deux gestes, une ligne.

- **La phrase** dit ce que fait l'application : « Préparez une phase de jeu,
  montrez-la au bord du bassin, envoyez-la à vos joueurs. »
- **« Ouvrir un exemple »** ouvre un panneau ancré à son bouton (`Popover`,
  celui du choix de la bibliothèque) : trois exemples en vedette, chacun avec
  son nom et ce qu'il montre, un toucher chacun, puis « Tous les exemples ».
- **« Commencer sur un tableau vide »** retire la carte. Le tableau est déjà
  là, dessous.
- **Sur le téléphone comme sur grand écran** : les exemples étaient aussi
  loin de l'un que de l'autre.

**Elle est posée SUR le terrain, au centre** (revu à l'intégration, le
02/12/2026). La première version la mettait dans le flux, au-dessus du
terrain, comme les autres cartes de l'accueil :

| Fenêtre     | La carte | Le terrain, carte dans le flux | Carte sur le terrain |
| ----------- | -------- | ------------------------------ | -------------------- |
| 375 × 812   | 210 px   | 325 px                         | inchangé             |
| 390 × 664   | 210 px   | 177 px                         | inchangé             |
| 1 280 × 800 | 70 px    | 472 px                         | inchangé (550 px)    |

À 390 × 664, il restait 177 px au terrain : il se couchait à l'horizontale,
puis se redressait à la réponse, sous le doigt — le défaut que le 21/11/2026
avait corrigé pour la barre du mode simple. Posée sur le terrain, rien ne
change de taille ni de sens.

- Un voile laisse voir le terrain et dit qu'une réponse est attendue.
  « Commencer sur un tableau vide » en est une.
- **Le terrain est neutralisé (`inert`) tant que la carte attend.** C'était
  l'objection à une carte posée par-dessus : elle recouvre des jetons que le
  clavier atteint encore (WCAG 2.4.11). Neutralisé, le terrain n'est atteint
  ni au clavier ni au lecteur d'écran, et la carte est la seule chose à
  faire. La barre du haut, la frise et la navigation restent actives.
- Une colonne à toutes les tailles, 24 rem au plus.

### Les trois exemples en vedette

| Exemple             | Pourquoi lui                                                                                                                                         |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Engagement en 3-2-1 | La phase que tout joueur connaît, et celle que le tableau vide montre déjà : on reconnaît le départ, puis on le voit bouger. Plonger, nager, passer. |
| Changement d'aile   | Une phase de jeu ouverte, celle qu'on peine à expliquer avec les mains. Son aile libre est une zone ombrée (ADR 0038).                               |
| Deux contre un      | Un exercice, à trois joueurs : l'application prépare aussi l'entraînement, pas seulement le match.                                                   |

Un départ, une phase, un exercice : les trois choses qu'un entraîneur vient
dessiner. Le coup franc montre les variantes, mais le mode simple ne les crée
pas (ADR 0027), et son nom tient mal sur une ligne.

- **« Tous les exemples » mène au choix de la bibliothèque, ouvert.** Le lien
  porte une demande dans l'état du routeur (`examples`, `schemas/request.ts`),
  comme les demandes faites au tableau (ADR 0039). L'écran l'efface de
  l'historique, puis ouvre son panneau (`openRequest` de `ui/Popover.tsx`).
- **Un seul geste pour ouvrir un exemple**, d'où qu'on le demande :
  `useOpenExample` (`schemas/useOpenExample.ts`), extrait de l'écran des
  schémas ; et une seule rangée, `ExampleItem`. Depuis l'accueil, on est déjà
  sur le tableau : pas de page de plus dans l'historique.
- **En mode simple, un exemple s'ouvre en six contre six**, comme un schéma
  neuf (ADR 0020) : ni remplaçants, ni arbitres (`lite` de `buildExample`).
  Vu le 02/12/2026 : au téléphone, l'engagement arrivait avec huit
  remplaçants et quatre arbitres, 25 jetons, l'écran trop chargé que ce mode
  évite. Ils existent toujours dans le schéma, masqués, et la phase est la
  même, jeton pour jeton.

### Le mode n'est plus une question

- **La règle de `mode.ts` ne change pas** : sans mode retenu, le téléphone
  part en simple et le grand écran en complet.
- **La carte le dit en une ligne discrète** : « Mode simple. Le mode complet
  est dans « ⋯ ». », ou l'inverse sur grand écran.
- **Le choix reste où il était** : le menu « ⋯ » du tableau, Réglages, et
  « Tous les réglages » dans la barre du mode simple. Il n'est retenu que
  quand on le fait.

### Qui la voit

**Le nouveau venu, et lui seul, jusqu'à sa réponse.** Décidé une fois, à la
première lecture de la page (`createWelcome`, `home/welcome.ts`), comme
« Quoi de neuf » et pour la même raison : la session écrit, et ses propres
écritures feraient passer le nouveau venu pour un habitué.

- **Le signal de « Quoi de neuf » se réutilise** (ADR 0039). Son verdict
  « nouveau venu » — ni lot réglé, ni trace d'usage — n'avait pas de
  destinataire ; `useNews` le rend désormais (`newcomer`).
- **Il ne suffit pas seul** : « Quoi de neuf » marque le nouveau venu en le
  voyant passer. Un rechargement, ou l'application installée puis rouverte,
  en ferait un habitué. Une clé, `mister-uwh-tactic:accueil`, dit que
  l'accueil est dû ; elle part à la réponse.
- **Ce qui l'arrête**, à la lecture :
  - **une trace d'usage** (`usedBefore`), posée depuis ;
  - **un mode retenu** (`:mode`). Il ne fait pas un habitué pour « Quoi de
    neuf », mais il compte ici : la carte que celle-ci remplace l'écrivait à
    chaque réponse, et qui y a répondu a déjà eu son premier lancement ;
  - **un lien partagé** dans l'adresse. Un schéma, une séance ou un carnet
    reçus s'ouvrent, et c'est eux qu'on vient voir. L'application route par
    chemin (ADR 0001) : un fragment à l'arrivée est un lien partagé.
- **Elle se retire** à la réponse, ou quand une phase arrive sur le tableau
  (`board/written.ts`) : un exemple ouvert d'ici ou de la bibliothèque, un
  schéma, une séance. Elle proposait un tableau vide ou un exemple, et le
  tableau n'est plus vide.
- **Pas quand on touche le tableau.** La carte partirait sous le doigt, et
  le terrain changerait de taille au milieu d'un glisser : c'est le défaut
  que le suivi du 21/11/2026 de l'ADR 0020 a mesuré sur la barre du mode
  simple.

### Une carte à la fois

Au-dessus du terrain, dans cet ordre, chacune attendant la précédente :

1. l'accueil du premier lancement ;
2. le guide de la première phase, en mode simple ;
3. « Quoi de neuf » (ADR 0039) ;
4. l'avis sur le mode simple.

`BoardScreen` reçoit l'accueil en `welcome` et « Quoi de neuf » en `notice`,
et tient la file. Le nouveau venu ne voit jamais « Quoi de neuf » : les deux
premières cartes sont les siennes.

### Ce que devient le guide

**Sur une phase arrivée déjà écrite, le guide attend ; il n'en reste que le
doigt, sur « Lire ».**

- **Ses quatre gestes sont ceux d'une première phase** : plonger, donner le
  palet, ajouter une étape, lire. Sur un exemple, il lisait sa progression
  sur une phase qu'un autre a écrite, et concluait « C'est une phase de
  jeu ! Enregistrez-la » sans qu'on ait rien fait.
- **« Lire » est le seul des quatre qui ait un sens là** : c'est ce qui fait
  bouger l'exemple. Le bouton porte l'anneau ambre du guide (`data-guide`),
  sans carte ni phrase, jusqu'à la première lecture.
- **Les quatre gestes reviennent au premier tableau vide**, au premier.
- **Une phase « arrive écrite »** quand le tableau change de document et que
  celui-ci porte un nom, plusieurs étapes ou des variantes
  (`board/written.ts`). Un tableau remis à neuf n'en est pas une. Son
  identifiant est gardé sur l'appareil (`mister-uwh-tactic:phase-recue`) : le
  téléphone met l'onglet en veille, et le guide ne doit pas reparaître sur
  l'exemple au rechargement. Ce n'est pas une trace d'usage : un exemple
  regardé ne fait pas un habitué.
- **La règle vaut pour toute phase arrivée écrite**, pas seulement
  l'exemple de l'accueil : un schéma de la bibliothèque, un lien reçu. Le
  guide y avait le même défaut.
- **La lecture se compte par document.** Un exemple joué ne vaut plus pour
  la phase qu'on écrit ensuite : le guide y sautait son dernier geste.

### « Plus » rangé par usage

**Trois groupes titrés**, chacun un vrai titre (`h2`) et la liste qu'il
nomme :

| Groupe            | Entrées                             |
| ----------------- | ----------------------------------- |
| Au bord du bassin | Match                               |
| Mon club          | Mon effectif, Notes du coach        |
| Application       | Réglages, Compte, Lexique, À propos |

- **Le rail du bureau suit le même rangement** : Tableau, Schémas, Séances,
  puis Match, Effectif, Notes, puis Lexique, Réglages, Compte, À propos.
- **Le pied du rail garde sa séparation, et elle dit quelque chose** :
  au-dessus, ce avec quoi l'entraîneur travaille ; dessous, l'application
  elle-même. Il commençait aux notes, et rangeait le chrono avec
  « À propos ». Il commence au lexique.
- **Le pied garde l'ordre qu'on lui connaît**, le lexique d'abord. Sous
  « Plus », les réglages et le compte passent devant : on y lit les titres,
  et ce sont eux qu'on vient chercher.
- **« Compte » dit vrai dans les deux cas** (`coverage` de
  `backend/index.ts`) :
  - avec un backend : « Retrouvez vos schémas, vos séances et vos notes sur
    chaque appareil. » ;
  - sans : « Les comptes ne sont pas activés sur cette installation. », les
    mots de l'écran « Compte » lui-même.

### La mesure

Le choix fait à l'accueil, sous le geste `consultation` du socle et l'objet
`accueil`, par `app/usage.ts` : `choix` vaut `exemple` (avec `exemple` :
`kickoff`, `wing_switch` ou `two_on_one`), `tous_les_exemples` ou
`tableau_vide`. Rien de personnel, rien sans consentement (ADR 0012).
`mode_choisi` ne porte plus l'origine `accueil`.

### Le poids

Mesuré avec `vite build` puis `pwa-bundle-budget`, sur le même code :

| L'accueil du premier lancement | Préchargé          | Total    |
| ------------------------------ | ------------------ | -------- |
| avant (`a7fa361`)              | 252,1 kB           | 804,0 kB |
| **dans l'accueil (retenu)**    | 253,5 kB (+1,4 kB) | 805,6 kB |
| à la demande (`lazy()`)        | 255,6 kB (+3,5 kB) | 809,0 kB |

La carte partage tout avec la bibliothèque : l'exemple qu'on ouvre, sa
rangée, le panneau ancré. À part, elle ne pèse que 0,7 kB, et 0,4 kB de
feuille de style. Mais Rolldown sort alors du morceau principal ce qu'elles
ont en commun — le magasin, les notifications, les icônes —, en six
morceaux préchargés de plus. C'est l'inverse de « Quoi de neuf », qui ne
partageait rien (ADR 0039).

## Conséquences

- Celui qui arrive lit ce que fait l'application, et voit une phase bouger
  en deux touchers : « Ouvrir un exemple », un exemple.
- Le mode ne se demande plus. Il se change quand on sait pourquoi.
- Le chrono de match est le premier de « Plus », sous son titre, et monte
  sur le rail avec les outils.
- Le préchargé prend 1,4 kB, et il reste 17,5 kB sous la borne.
- **Désagréable** : le temps de répondre, le terrain ne se touche pas. La
  réponse la plus courte, « Commencer sur un tableau vide », est un toucher.
- **Désagréable** : deux touchers jusqu'à l'exemple, pas un. Les trois
  exemples posés dans la carte auraient demandé environ 280 px au téléphone
  (estimé, pas mesuré).
- **Désagréable** : le signal est façonné par la suite e2e autant que par
  l'usage, comme celui de « Quoi de neuf ». Elle pose le mode d'office
  (`playwright.config.ts`), et le mode retenu arrête l'accueil.
  `e2e/premier-lancement.spec.ts` part d'un appareil vide.
- **Désagréable** : sans stockage (navigation privée stricte), rien ne se
  garde. L'appareil revoit l'accueil à chaque ouverture, comme il revoyait
  la carte du choix du mode.
- **Désagréable** : la carte partie, le focus retourne au document, comme
  après les autres cartes de l'accueil.
- **Désagréable** : qui n'a jamais fini le guide ne le voit plus sur un
  schéma qu'il ouvre, seulement l'anneau sur « Lire ». Il le retrouve au
  premier tableau vide.
- **Désagréable** : le lexique n'a pas la même place sous « Plus » et sur le
  rail.
- **Un exemple ouvert en mode simple n'a ni remplaçants ni arbitres**, même
  repassé en mode complet : un réglage les fait paraître.
- **Les textes nouveaux sont traduits sans relecture** en espagnol, en
  néerlandais et en allemand (ADR 0024).

## Écarté

- **Les trois exemples dans la carte**, à un toucher du lancement : trois
  rangées de plus au téléphone, et une centaine de pixels pour le terrain à
  390 × 664 (estimé).
- **Une boîte de dialogue, ou un écran d'accueil à part** : elle bloque le
  tableau, que le nouveau venu peut déjà toucher, et un écran de plus est à
  tenir dans cinq langues.
- **Une carte dans le flux, au-dessus du terrain** : la première version.
  Le terrain rapetissait et se couchait le temps de répondre (voir plus
  haut). « Quoi de neuf » (ADR 0039) reste dans le flux : repliée, elle tient
  en une ligne.
- **Retirer la carte au premier geste sur le tableau** : le terrain
  changerait de taille sous le doigt.
- **La charger à la demande** : le préchargé monte de 2,1 kB, et elle
  paraîtrait après le premier rendu, devant celui qui arrive.
- **Garder la question du mode dans l'accueil**, à côté des exemples : c'est
  la question qu'on ne sait pas trancher en arrivant.
- **Laisser le guide sur l'exemple**, ou le tenir pour fait : le premier
  ment sur ce qu'on a fait, le second prive de guide celui qui commence par
  regarder.
- **Lire l'exemple tout seul à l'ouverture** : un mouvement que personne n'a
  demandé, et que `prefers-reduced-motion` refuserait.
- **Compter l'exemple ouvert comme une trace d'usage** : il ferait un
  habitué de celui qui a seulement regardé.
