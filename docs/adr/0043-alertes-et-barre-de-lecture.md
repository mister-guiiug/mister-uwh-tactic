# 0043 — Les alertes ont leur entrée, la barre de lecture se lit

## Contexte

L'ADR 0019 a ajouté la vitesse et ce que voient les arbitres à l'apnée,
sans déplacer le compteur ni les mots qui les annonçaient. Relevé du
30/11/2026 :

- **La pastille d'alertes était posée sur « Apnée ».** L'étape 2 de
  l'exemple « Engagement en 3-2-1 » montrait « 5 » sur « Apnée » quand ses
  cinq alertes portaient toutes sur la vitesse.
- **Chaque puce alertée s'appelait « Étape N, apnée au-delà du seuil »**,
  quelle que soit l'alerte : vrai pour une famille sur trois.
- **Le mode simple montrait un point rouge, sans rien d'autre** : ni
  onglet, ni liste, ni phrase. Il n'y avait aucun moyen de savoir pourquoi.
- **La barre de lecture du mode complet n'avait que des icônes au
  bureau** : « + », une branche, un rond vide, « ×1 », un minuteur, « ▶ ».
  - « Apnée » n'avait son texte qu'au-delà de 768 px de fenêtre ET de
    640 px de frise. À 1 024 × 768, à côté du panneau, la frise fait 528 px :
    deux rangs, icônes seules.
  - Le rond vide de l'enregistrement en direct (ADR 0025) ne se lisait pas
    comme un bouton d'enregistrement.

## Décision

**Les alertes ont leur entrée dans la frise ; leurs mots disent la
famille.**

- **Un indicateur « Alertes (N) » dans la frise, à côté d'« Apnée »**, en
  mode complet.
  - Il ne paraît que si l'étape montrée en porte, à l'arrêt.
  - Il ouvre au-dessus de lui un panneau ancré (`Popover`) avec la liste par
    famille : Apnée, Vitesse, Arbitres. L'onglet « Étape » montre la même
    liste. Elle s'écrit une fois : les phrases dans `alertText.ts`, la liste
    dans `StepAlertGroups`.
  - « Apnée » n'a plus de pastille : il ouvre la frise d'apnée, rien
    d'autre.
- **Où il vit.** Dans la frise plutôt que dans l'en-tête du panneau :
  - l'alerte appartient à l'étape, que la frise montre et marque déjà d'un
    point ;
  - le mode simple n'a pas de panneau ;
  - au téléphone, l'en-tête de la feuille porte déjà sa poignée et cinq
    onglets, et ouvrir la feuille couvrirait le terrain.
- **Sa place selon la largeur.**
  - Au bureau, il est au rang des gestes, entre « Apnée » et « Lire ».
  - Au téléphone (deux rangs, icônes seules), il rejoint le rang des
    pastilles, après « Étape suivante ». Au second rang, sept gestes de
    44 px ne tenaient pas dans les 343 px d'un écran de 375 : un troisième
    rang prenait 48 px au terrain.
- **Les puces nomment la famille.**
  - « Étape N, apnée au-delà du seuil », « …, vitesse au-delà du maximum »,
    « …, palet hors de vue des arbitres ».
  - Mêlées : « Étape N, K alertes ».
  - Le `title` reprend le nom, les familles mêlées (« Apnée · Vitesse »),
    puis la consigne de l'étape.
- **Le mode simple dit l'alerte en une phrase.** Toucher la puce alertée
  de l'étape courante la donne dans un message du socle (`useToast`, 7 s,
  annoncé par `role="status"`).
  - L'alerte la plus parlante d'abord : l'apnée, puis le nageur le plus
    rapide, puis les arbitres. Ensuite, combien il en reste.
  - Exemple : « AC nage trop vite : 3,7 m/s, pour 2 au plus. Et 4 autres
    alertes. »
  - Le prénom seul quand personne d'autre ne le porte ; sinon « Blanc 2
    (AC) ».
  - Toucher une autre puce ne fait que mener à son étape.
- **La barre de lecture se lit.**
  - Un libellé sous chaque icône quand la frise a la place : Étape,
    Variantes, En direct, Vitesse, Apnée, Alertes, Lire.
  - La place se mesure sur la frise, pas sur l'écran : 500 px sur deux
    rangs, 760 px sur un rang. En deçà, l'icône seule et son nom
    accessible, comme au téléphone.
  - Les deux seuils sont mesurés en néerlandais, la langue la plus longue
    (« Waarschuwingen »).
  - Sous l'icône plutôt qu'à côté : la largeur manque, mais une cible de
    44 px loge les deux. La frise garde sa hauteur.
  - Le libellé visible est contenu dans le nom accessible (WCAG 2.5.3) :
    « Étape » dans « Ajouter une étape », « En direct » dans
    « Enregistrement en direct ».
- **Un vrai bouton d'enregistrement.** Un point rouge plein, au repos
  déjà. En direct, le bouton entier passe au rouge (la paire
  `--dwc-danger` / `--dwc-surface`, celle des pastilles) et le point bat,
  sauf sous `prefers-reduced-motion`. `aria-pressed` dit l'état ; le nom ne
  change pas.
- **Un panneau ancré sans contrôle prend le focus lui-même**
  (`tabIndex={-1}`). Rendu au bout de la page, il serait sinon hors
  d'atteinte d'un lecteur d'écran.

## Mesures

Relevé local du 30/11/2026, Chromium, à l'étape 2 de l'exemple
« Engagement en 3-2-1 ». Le terrain est la boîte `.uwh-stage`.

| Fenêtre     | Mode    | Frise     | Rangs | Libellés | Terrain   |
| ----------- | ------- | --------- | ----- | -------- | --------- |
| 1 024 × 768 | complet | 528 × 106 | 2     | oui      | 528 × 470 |
| 1 280 × 800 | complet | 784 × 58  | 1     | oui      | 784 × 550 |
| 375 × 812   | complet | 343 × 106 | 2     | non      | 343 × 433 |
| 375 × 812   | simple  | 343 × 58  | 1     | non      | 343 × 473 |
| 390 × 664   | complet | 358 × 106 | 2     | non      | 358 × 285 |
| 390 × 664   | simple  | 358 × 58  | 1     | non      | 358 × 325 |

- La frise garde sa hauteur d'avant à chaque taille : le terrain ne perd
  rien. À 390 × 664, il mesure 285 px avec ou sans l'indicateur.
- Tous les boutons gardent 44 px de haut, sur une ligne.

## Conséquences

- **Désagréable** : à 1 280 × 800, les pastilles passent de 324 à 283 px
  en français, 218 en néerlandais : cinq étapes visibles, quatre en
  néerlandais, avant de défiler.
- **Désagréable** : au téléphone, l'indicateur prend la place d'une
  pastille (252 → 204 px à 390 de large).
- **Désagréable** : entre 640 et 760 px de frise (une fenêtre d'environ
  1 140 à 1 250 px, panneau ouvert), la barre reste en icônes. Un rang avec
  libellés n'y laisserait que deux ou trois pastilles.
- **Désagréable** : les seuils sont des constantes. Une traduction plus
  longue que le néerlandais pousserait un geste au troisième rang, et rien
  ne le dirait. Ce sont des seuils de frise, `NARROW_BELOW` en avait déjà
  un.
- En mode simple, l'alerte se découvre en touchant la puce. Rien ne
  l'annonce, que le point rouge et le nom de la puce.
- La clé `board.stepChipWarn` disparaît : `alerts.chip.*` la remplace,
  une par famille.
- Le poids : relevé local du 30/11/2026, préchargé 250,0 kB (borne 271),
  total 801,1 kB (borne 830). Tout vit dans l'accueil, avec la frise.

## Écarté

- **L'en-tête du panneau** : absent en mode simple, déjà plein au
  téléphone, et la feuille ouverte couvre le terrain.
- **Ouvrir l'onglet « Étape » au toucher de l'indicateur.** La section
  aurait servi telle quelle, mais au téléphone la feuille monte sur le
  terrain. Le panneau ancré lit la même liste.
- **L'indicateur en mode simple aussi** : un bouton de plus dans une frise
  qui tient de justesse. La puce de l'étape suffit.
- **Une feuille ou un panneau en mode simple** : le mode simple reste
  simple (ADR 0020). Une phrase dans un message se lit et s'entend.
- **Les libellés à côté de l'icône** : environ 250 px de plus au rang des
  gestes. À 1 280, la frise serait passée sur deux rangs.
- **Changer le nom du bouton en direct (« Arrêter »)** : un bouton bascule
  garde son nom, `aria-pressed` dit l'état.
- **Mesurer le débordement réel** au lieu de seuils. La boucle (libellés,
  débordement, sans libellés, place retrouvée, libellés) demanderait un
  amortissement ; deux constantes se relisent.
