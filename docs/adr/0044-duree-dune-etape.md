# 0044 — La durée d'une étape est le temps pour y arriver

## Contexte

Une étape montre les nages qui y mènent (ses flèches, tracées depuis la
position de l'étape d'avant), et sa consigne les raconte : « Au signal,
l'avant-centre plonge droit sur le palet ». Sa durée, elle, n'avait pas le
même sens partout :

- **le contrôle de vitesse** (`checks.ts`) rapportait la nage qui mène à
  l'étape `i` à la durée de l'étape `i − 1` ;
- **le canard et la remontée** de l'animation (`frame.ts`) se réglaient sur
  la durée de l'étape de départ, avec la remontée à la FIN du trajet ;
- **l'apnée** (`apnea.ts`) comptait, pour l'étape `i`, la durée de l'étape `i`
  dans l'état de l'étape `i`.

Le 30/11/2026, l'exemple « Engagement en 3-2-1 » portait ainsi cinq alertes
de vitesse à son étape 2. Seul des treize exemples à en porter, il était écrit
dans le sens que l'écran suggère : 11 m pour l'avant-centre, « Durée de
l'étape 2 : 4 s ». Le contrôle les chronométrait pourtant sur les 3 s de
l'étape 1, soit 3,7 m/s.

La lecture (« Lire », 1,6 s par étape) et la vidéo (ADR 0021) ne lisent pas
les durées : elles ne sont pas concernées.

## Décision

**La durée d'une étape est le temps pour Y ARRIVER.** Ses flèches, sa
consigne et sa durée décrivent la même action. Décidé par le propriétaire le
30/11/2026.

- **Vitesse** : la nage qui mène à l'étape `i`, rapportée à la durée de
  l'étape `i`.
- **État pendant le trajet** : pendant la durée de l'étape `i`, chaque joueur
  est dans l'état de l'étape `i`. Il **plonge ou remonte au début du trajet**
  (1 s, `DIVE_SECONDS` / `ASCENT_SECONDS`), puis nage au fond ou en surface.
  Celui qui va respirer remonte d'abord, puis nage en surface.
- **Apnée** : son calcul ne change pas. Il était déjà juste dans ce sens, et
  c'est l'animation qui le rejoint. La remontée à la fin, d'avant, laissait
  au fond un joueur que l'apnée croyait déjà en train de respirer.
- **Première étape** : elle n'a pas de trajet. Sa durée est celle de la
  position de départ, et l'apnée la compte comme avant. Le champ le dit
  (« Le temps de la position de départ »).
- **Le champ de durée dit ce qu'il mesure** : « Le temps pour arriver à cette
  étape : chacun plonge ou remonte au début du trajet ».

**Le seuil de vitesse par défaut passe de 2 à 2,5 m/s**, décidé par le
propriétaire le même jour. Aucun document ne chiffre cette vitesse
(ADR 0019) : c'est un réglage, par schéma (`display.maxSpeed`). Un sprint
d'engagement reste possible si l'étape dure assez longtemps. L'exemple
d'engagement passe à 5 s : 11 m, soit 2,2 m/s.

**Un test l'interdit désormais** : aucun exemple ne porte d'alerte (apnée,
vitesse, arbitres), sur aucune de ses lignes (`examples.test.ts`).

## Conséquences

- Un schéma aux durées toutes égales (5 s par défaut) ne change pas.
- Un schéma aux durées différentes voit ses alertes de vitesse se décaler
  d'une étape : la nage qui mène à l'étape `i` se mesure désormais sur sa
  propre durée. Rien n'est migré ; les chiffres enregistrés gardent leur
  valeur, et c'est leur sens qui devient celui que l'écran montrait.
- La remontée se voit au début du trajet, en 2D comme en 3D, et non plus à
  la fin. Cela remplace la « remontée à la FIN » du suivi de l'ADR 0019.
- Plonger ou remonter coûte une seconde dans l'animation, pas dans le
  contrôle de vitesse : le joueur avance aussi pendant le canard. La
  profondeur ajoute moins de 0,2 m à une nage de 11 m. Ce n'est pas compté.
