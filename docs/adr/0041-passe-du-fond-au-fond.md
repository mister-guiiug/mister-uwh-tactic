# 0041 — Une passe part du fond et y arrive : le palet change de mains

## Contexte

La règle du sport tient en deux phrases : **le palet est toujours au fond,
et seul un joueur au fond le joue.** L'ADR 0019 la tient pour le porteur
(`step.carrier`) : un porteur qui remonte lâche le palet, « Donner le
palet » fait descendre le joueur. La passe, elle, y échappait. Relevé le
30/11/2026 :

- **En mode simple**, « Passe à… » était proposé à un joueur en surface. La
  flèche partait de lui quand il ne portait pas le palet, et le receveur
  pouvait rester en surface.
- **En mode complet**, les outils « Passe » et « Flick » traçaient depuis
  n'importe quel point. Une flèche tracée à moins de 1,5 m du palet s'y
  accrochait déjà (`addArrow`), mais son arrivée ne désignait personne.
- **Et la passe ne transmettait rien.** À l'étape suivante, le palet était
  resté où il était, sans nouveau porteur : la lecture le montrait immobile
  pendant que la flèche disait le contraire, et l'étape racontée
  (ADR 0030) ne disait pas « Blanc 1 passe à Blanc 3 ».

## Décision

### Une passe transmet le palet

- **Elle part du palet**, au bout de la crosse du porteur de l'étape.
- **Elle finit là où le palet arrive** : au bout de la crosse du receveur,
  à l'étape suivante. La flèche dit ainsi le chemin exact que la lecture
  fait suivre au palet, et la parabole du flick (`flickHeight`) la
  reconnaît sans réglage.
- **Le receveur devient le porteur de l'ÉTAPE SUIVANTE** de la ligne
  affichée :
  - si la passe part de la dernière étape, celle-ci est créée : une copie
    de la courante, sans consigne ni flèches, comme « Ajouter une étape » ;
  - sinon, l'étape suivante existante reçoit le porteur. Rien d'autre n'y
    bouge.
- **Le receveur en surface est mis au fond, à cette étape-là.** Il plonge
  au début de l'étape (le canard de l'ADR 0019, dans la première seconde),
  le palet arrive à la fin : il est au fond pour le recevoir. À l'étape de
  la passe, il est encore en surface.
- **Le palet suit par `settleStep`**, la règle de l'ADR 0019, sans rien de
  neuf.
- **On reste sur l'étape de la passe**, où se voit la flèche qu'on vient de
  tracer. La frise montre l'étape créée.
- **Un seul geste à défaire** : la flèche, le porteur, la plongée et
  l'étape créée partent d'un seul Ctrl+Z. Tout passe par une action du
  magasin (`passTo`, `addArrow`), qui rend le document ; rien ne touche
  `tactic` à la main.
- **L'écran le dit**, d'un même message en mode simple et à l'outil du mode
  complet : « Passe de Blanc 1 à Blanc 3 : il porte le palet à l'étape 2. »,
  ou « …, qui plonge pour la recevoir : … » quand il a fallu le mettre au
  fond.

### Le passeur sans le palet : la passe est refusée

- « Passe à… » n'est actif que pour le porteur.
  - En surface, il est grisé : « Au fond pour passer ».
  - Au fond sans le palet, il est grisé aussi : « Avec le palet pour
    passer ».
  - La raison est écrite juste après le bouton, et le décrit pour un
    lecteur d'écran (`aria-describedby`).
- Un porteur est au fond par construction (`settleStep`) : « au fond, avec
  le palet » se réduit à « porteur ».
- **Pourquoi pas « il le reçoit d'abord ».** Donner le palet en silence le
  déplacerait au bout de la crosse du passeur, à l'étape même où l'on passe.
  Un palet posé exprès, dans la cuvette d'une pénalité, sauterait : l'ADR
  0019 le refuse (« on le donne d'un geste »). Le geste est juste à côté,
  « Donner le palet », et il fait plonger. Un toucher de plus, rien de
  caché.

### Le mode complet : l'accroche au palet

- **Le rayon d'accroche reste 1,5 m** (`PASS.snap`, `carry.ts`). C'est celui
  que tenait déjà `addArrow`, et celui que lit la parabole du flick.
  - Le porteur tient son palet à 1,25 m de son centre : un glisser parti de
    lui s'y accroche.
  - Le trait s'accroche dès le premier point : l'aperçu part du palet, pas
    du doigt.
- **L'arrivée désigne le joueur dans l'eau le plus proche, à moins de
  1,15 m** (`PASS.reach`) : la zone où un toucher atteint un jeton. Les deux
  sont désormais la même constante (`HIT.player`, `Board2D.tsx`).
  - Ni un remplaçant ni un arbitre ne reçoivent : ils ne jouent pas le
    palet.
  - Une arrivée sur le porteur lui-même ne passe rien.
- **Seulement si l'étape a un porteur** : la passe part du porteur, au fond.
  Un palet libre (les exemples n'en nomment pas, ADR 0019) accroche la
  flèche, sans rien transmettre — comme avant.
- **Une flèche tracée loin du palet reste un dessin libre**, comme avant :
  aucune flèche existante ne change de sens. Un déplacement ne transmet
  jamais.
- **Le flick suit la même règle que la passe** : il part du porteur, au
  fond, et retombe au bout de la crosse du receveur.

### Les variantes (ADR 0027)

- Le transfert se fait sur la ligne affichée.
  - L'étape suivante existe : deux étapes retouchées, que `writeLine` range
    à leur place.
  - Elle n'existe pas : `insertStep` l'insère dans la variante après son
    embranchement, dans la principale avant.
- À l'embranchement, la flèche est sur une étape commune : les deux lignes
  la voient, mais le porteur ne change que sur la ligne affichée. Deux
  passes tracées depuis l'embranchement, une par ligne, disent ainsi les
  deux suites.
- Annuler rend le document et la ligne de la passe.

### Les schémas déjà enregistrés

**Rien ne migre.** Les flèches d'avant restent des dessins : aucune ne se
réécrit, aucun porteur n'apparaît. Seule une passe tracée désormais
transmet. Ni version du schéma, ni version du lien : la passe n'écrit que des
champs qui existent déjà (la flèche, le porteur, la profondeur, l'étape).

### La mesure

`creation` avec `objet: passe` (`src/app/usage.ts`), une fois par session,
en mode simple comme complet : rien ne comptait la passe du mode complet.
L'événement `passe` de l'ADR 0020 (tracée, annulée) reste : il mesure
l'entonnoir du mode simple, pas l'usage.

## Conséquences

- **Le palet reste dans ses nouvelles mains** (revu à l'intégration, le
  30/11/2026). Dans une phase faite d'étapes copiées où Blanc 1 porte
  partout, une passe à l'étape 1 donnait le palet à Blanc 3 à l'étape 2, puis
  Blanc 1 le reprenait à l'étape 3 : le palet revenait au passeur sans que
  personne le lui rende. Désormais, les étapes d'après qui donnaient encore
  le palet au passeur, d'un seul tenant, le donnent au receveur, au fond. La
  suite s'arrête au premier autre porteur, qui reste voulu.
- **Deux passes depuis la même étape**, hors embranchement : la dernière
  transmet, la première reste un dessin. « Annuler » corrige.
- **Une passe dans le vide**, arrivée sur personne, ne déplace pas le palet
  à l'étape suivante.
- **Une ligne de trente étapes** : « Passe à… » refuse au bout de la ligne,
  et le dit ; l'outil y trace un dessin accroché au palet.
- **L'étape racontée** (ADR 0030) dit désormais « Blanc 1 passe à Blanc 3.
  Blanc 3 descend au fond. » sans une ligne de plus : elle lit le
  changement de porteur.
- **Le poids** : relevé local du 30/11/2026 sur la branche, 249,5 kB
  préchargés (borne 271) et 800,3 kB au total (borne 830). La règle vit
  dans `carry.ts` et le magasin, déjà dans l'accueil ; les cinq textes
  s'ajoutent à chaque catalogue.

## Écarté

- **Donner le palet au passeur en silence** : voir plus haut.
- **Une passe dans le vide qui pose le palet au bout de la flèche**, libre,
  à l'étape suivante. Utile, mais pas demandé, et un palet libre qui se
  déplace seul d'une étape à l'autre est une règle à trancher à part.
- **Propager le receveur aux étapes suivantes** : voir les conséquences.
- **Remplacer la passe précédente de l'étape** : à un embranchement, elle
  dit l'autre suite.
- **Aller à l'étape suivante après la passe** : la flèche quitterait
  l'écran, et le mode complet trace souvent plusieurs flèches d'affilée.
- **Un rayon d'arrivée propre à la passe** : deux zones différentes pour
  « toucher un joueur » et « lui passer » se contrediraient sous le doigt.
- **Mettre le receveur au fond dès l'étape de la passe** : ce geste
  changerait l'étape d'avant (sa plongée, son apnée) pour une passe qui
  regarde l'étape d'après.

## Ce que les tests figent

- le magasin : le transfert, l'étape créée ou reçue, un seul geste à
  défaire, les refus, la phase pleine, l'accroche et le dessin libre, le
  flick, les variantes (`store.pass.test.ts`) ;
- la barre du mode simple : grisée en surface ou sans le palet, avec sa
  raison (`workspace/SimpleBar.test.tsx`) ;
- l'outil « Passe » : l'aperçu accroché au palet, le transfert annoncé, le
  dessin libre loin du palet (`Board2D.pass.test.tsx`) ;
- de bout en bout, les deux modes (`e2e/passe.spec.ts`).
