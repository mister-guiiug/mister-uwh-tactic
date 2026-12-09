# 0050 — Le bilan dans la séance, privé ; les notes libres restent

## Contexte

Les « Notes du coach » sont l'écran d'exemple du squelette (ADR 0018) : une
liste de textes libres, rangée sous « Plus », rattachée à rien
(`src/features/notes/`, table `notes`). Leur indice le dit encore : « Une
consigne, un retour de séance, ce qu'il faudra dire au prochain
entraînement ».

Le retour de séance est justement ce que l'entraîneur veut noter : ce qui a
marché, ce qui reste à travailler. Écrit dans une note, il perd la séance
qu'il commente — laquelle, quel jour, quelles phases. Rien ne mène de l'une à
l'autre.

Et une séance voyage : par le compte (ADR 0018, suivi du 20/11/2026), par
le lien pour modifier, par le lien pour les joueurs (ADR 0040), sur papier.
Un bilan dit des choses sur les joueurs (« Romain décroche trop tôt ») qu'on
ne montre pas au bord du bassin.

## Décision

**Le bilan est un champ du document de la séance, facultatif, borné à 2 000
caractères, et privé.**

### Dans le document

- `seanceSchema` (`seances/model.ts`) gagne `bilan` (2 000 caractères,
  `SEANCE_LIMITS.bilan`) et `bilanAt` (l'instant de sa dernière retouche,
  ISO 8601). Les deux sont **facultatifs** : une séance enregistrée avant
  eux reste valide, sur l'appareil comme dans la table.
- **Pas de migration SQL.** La table `seances` (0007) range le document
  entier dans `data` (`jsonb`), et `createDocumentSync` y écrit la séance
  telle quelle. Le bilan suit donc le compte, s'écrit hors ligne, et attend
  le réseau, sans rien de neuf. Le plafond de la colonne (64 Ko) laisse la
  place : vingt consignes et un bilan pleins restent sous 50 Ko au pire,
  caractères échappés compris.
  `supabase-seances.test.ts` le prouve : écrit sur un appareil, il revient
  sur un autre.
- **`SEANCE_VERSION` ne bouge pas** : l'ajout est additif, toute ligne
  d'avant se lit telle quelle.
- **Une seconde date, `bilanAt`, plutôt que `updatedAt`** : retoucher une
  consigne ne doit pas faire remonter un vieux bilan en tête des Notes, ni
  dire « modifié » d'un bilan qu'on n'a pas touché. Vidé, le bilan quitte le
  document avec sa date (`withBilan`).
- Il s'écrit à la frappe, comme une consigne : la même demi-seconde de calme
  avant l'écriture (`SAVE_DELAY_MS`), et tout de suite quand l'éditeur se
  ferme ou que la page se cache.

### Où il s'écrit

- **Dans l'éditeur de la séance**, sous la liste des phases : « Bilan de la
  séance », un champ de plusieurs lignes, son libellé, une phrase qui dit
  qu'il reste à l'entraîneur, et « Bilan modifié le … » une fois écrit.
- **À la fin de la présentation** : à la dernière phase, la barre de séance
  offre « Écrire le bilan ». La présentation s'arrête (plein écran compris)
  et l'éditeur de la séance rouvre. Pas pour une séance reçue par le lien
  pour les joueurs : elle n'est pas rangée (ADR 0040), il n'y a pas
  d'éditeur où écrire.
- **La mesure** dit qu'un bilan a été écrit — `creation`, `objet: 'bilan'`,
  une fois par session —, jamais ce qu'il dit.

### Privé

- **Le lien pour les joueurs ne le porte jamais.** Il se scanne au bord du
  bassin, chaque semaine, par toute l'équipe.
- **Le lien pour modifier ne le porte pas non plus.** Il sert à donner la
  séance à un autre entraîneur (ADR 0040) — et un lien se transfère : rien
  ne garantit qu'il n'arrive pas, par un groupe de messagerie, chez les
  joueurs dont parle le bilan. L'entraîneur qui veut retrouver ses bilans sur
  un autre appareil a le compte, qui les emporte. Le porter aurait aussi
  ajouté jusqu'à 2 000 caractères à un lien que le QR code ne tient déjà
  qu'à trois ou quatre phases (ADR 0018 : 2 953 octets).
  - Concrètement : `toCompactSeance` nomme un à un les champs qui partent.
    Le bilan n'en fait pas partie, et le lien d'une séance avec bilan est,
    octet pour octet, celui de la même séance sans (`share.test.ts`).
- **La feuille imprimée ne le porte pas**, et aucune option ne l'y met. Elle
  se plastifie et s'affiche au bord du bassin (ADR 0018, suivi du
  20/11/2026) : c'est la feuille des joueurs. Une option « avec le bilan »
  ferait d'un oubli de case une fuite sur papier, pour un besoin — garder ses
  bilans sur papier — que personne n'a exprimé.
- **Une séance supprimée l'emporte** : sa pierre tombale (0008) vide `data`,
  bilan compris. Effacer son compte efface ses séances, donc ses bilans.

### Les Notes du coach

- **Elles gardent leurs notes libres**, telles quelles : ce qui ne se
  rattache à aucune séance (une idée pour la saison, un joueur à appeler) a
  toujours sa place, et leur table, leur file hors ligne et leur sursis
  « Annuler » ne bougent pas.
- **Elles gagnent une section « Bilans des séances »** : les séances qui ont
  un bilan, la plus récemment écrite d'abord (par `bilanAt`), avec la date
  et le début du texte ; le nom de la séance mène à son éditeur. La section
  **lit le magasin des séances** : rien n'est copié, rien ne peut diverger.
- « Plus » et le rail ne changent pas.

## Ce qui est écarté

- **Une table `bilans`**, ou une colonne à part. Une migration de plus, avec
  ses deux verrous, sa preuve pgTAP, sa place dans `delete_my_account()`, sa
  synchronisation et sa règle de fusion — pour un texte qui n'existe pas sans
  sa séance. Dans le document, il hérite de tout cela, pierres tombales
  comprises. Une table se justifierait si l'on voulait plusieurs bilans par
  séance (une séance rejouée chaque mardi) : voir plus bas.
- **Le bilan comme une note rattachée** (`notes.seance_id`). Il aurait fallu
  changer la table `notes`, faire suivre une note quand sa séance est
  supprimée, et le bilan n'aurait pas voyagé avec la séance d'un appareil à
  l'autre dans le même geste.
- **Fondre les notes libres dans les bilans**, ou les supprimer. Elles
  servent à autre chose, et des entraîneurs en ont déjà : les retirer
  perdrait leurs données.
- **Porter le bilan dans le lien pour modifier**, derrière une case : voir
  plus haut. À reprendre si deux entraîneurs d'un même club le demandent —
  le compte partagé d'un club serait alors la vraie réponse.

## Conséquences

- **Un bilan par séance.** Une séance rejouée chaque mardi garde un seul
  bilan, qu'on réécrit ; l'historique n'est pas tenu. Les versions d'un
  schéma (ADR 0034) n'ont pas d'équivalent pour les séances.
- **Une application pas encore mise à jour efface le bilan qu'elle
  retouche.** Le schéma zod d'avant ne connaît pas `bilan` : il le retire à
  la lecture, et la tablette restée sur l'ancienne version, si l'on y change
  une consigne, renvoie une séance sans bilan — la plus récente, qui gagne
  partout. La mise à jour est proposée, pas imposée (ADR 0005) ; le risque
  dure le temps qu'elle soit acceptée. Faire de `seanceSchema` un objet qui
  garde les champs inconnus protégerait le prochain ajout, pas celui-ci :
  écarté tant qu'aucun autre champ n'est prévu.
- **Le bilan d'une séance reçue** par le lien pour modifier est vide : chez
  qui la reçoit, la séance commence sans.
- **Le poids**, mesuré en local contre `2a5a189` :
  - préchargé : 254,0 → 254,4 kB, sur une borne de 271 — les textes
    français, langue de repli, et les fonctions du modèle ;
  - total : 805,8 → 807,4 kB, sur une borne de 830 — les quatre autres
    catalogues, la section des Notes, et le magasin des séances que l'écran
    des Notes partage désormais avec celui des Séances.
- Les tests figent :
  - le schéma avec et sans bilan, la borne, `withBilan`, l'ordre des bilans
    (`seances/model.test.ts`) ;
  - le bilan dans `data`, retrouvé sur un autre appareil
    (`backend/supabase-seances.test.ts`) ;
  - les deux liens sans bilan, octet pour octet (`seances/share.test.ts`) ;
  - le champ, sa date, sa mesure, et la feuille imprimée sans bilan
    (`SeancesScreen.test.tsx`) ;
  - « Écrire le bilan » à la dernière phase seulement, jamais pour une
    séance reçue (`SeanceNav.test.tsx`) ;
  - la section des Notes (`notes/BilansSection.test.tsx`).
- L'e2e (`e2e/bilan.spec.ts`) présente une séance jusqu'à sa dernière phase,
  écrit le bilan, le retrouve dans les Notes, relit les deux liens, et ouvre
  le lien pour les joueurs dans un autre navigateur : le bilan n'est ni à
  l'écran, ni dans ce que l'appareil garde.
