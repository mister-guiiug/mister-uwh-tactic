# 0048 — Quand la place manque sur l'appareil, l'écran le dit

## Contexte

Sans compte, la bibliothèque de schémas, les séances, le brouillon du
tableau et la file d'envoi vivent dans le `localStorage`, par les magasins
versionnés du socle (`src/backend/local.ts`, `casesOf` et `shelfIn` ;
ADR 0015, 0018).

Ce `localStorage` n'est pas à l'application. Il est à l'**origine**
`mister-guiiug.github.io`, et la vingtaine d'applications de la famille la
partagent : environ 5 Mo pour toutes. Relevé du 09/12/2026 :

- **Plein, il refuse l'écriture**, et rien ne le dit. `setItem` lève
  `QuotaExceededError` ; `storage.js` du socle l'attrape et `writeRaw` rend
  `false` ; `versioned-store.js` rend ce booléen depuis `save`, mais
  l'étagère de l'application (`casesOf`) ne le lisait pas, et le port local
  résolvait sa promesse comme si de rien n'était.
- **Le tableau affichait « « Sortie de mur » enregistré. »**
  (`board.saved`), et l'état sous le nom passait à « Enregistré » : la
  bibliothèque de l'écran avait le schéma, celle de l'appareil non. Au
  rechargement, il avait disparu.
- **Seules les versions d'un schéma ont un budget** (`VERSIONS_BUDGET`,
  ADR 0034). Le reste grossit sans borne, et une autre application de la
  famille peut remplir l'origine sans que celle-ci ait rien écrit.
- **Rien ne montrait la place occupée.**

## Décision

### Détecter : le retour de `save`

`save` du magasin versionné (`versioned-store.js`) rend déjà le booléen de
l'écriture : `store.set` → `writeJson` → `writeRaw`, `false` quand
`setItem` a levé. Le défaut était côté application, qui l'ignorait. Chaque
écriture qui compte — un schéma enregistré, une séance, le brouillon — le
lit désormais, et c'est tout : pas de relecture, pas de sonde.

**Ni relecture, ni sonde.** Relire la clé après écriture et comparer la
donnée était la première version de ce changement, écrite pour ne dépendre
d'aucun contrat du socle. Elle coûtait une sérialisation et une lecture de
plus à chaque enregistrement, dupliquait l'enveloppe `{ v, data }` du socle,
et ne prouvait rien de plus que le booléen, que le socle rend déjà et que sa
PR (voir plus bas) rend explicite. Une sonde — écrire une clé de test quand
la sauvegarde semble ne pas avoir pris — répond à une autre question :
« reste-t-il un octet ? ». Elle peut réussir quand l'écriture d'une
bibliothèque de 200 Ko vient d'échouer, et elle écrit elle-même dans un
stockage plein.

### Remonter sans casser

- **L'étagère rend le booléen de `save`** (`Shelf.save`, `shelfIn.save`),
  au lieu de rien.
- **Le port rejette** (`DeviceFullError`) quand le document n'a pas été
  écrit et qu'il n'a nulle part ailleurs où aller : le port local, et la
  synchronisation par compte **sans compte connecté**. C'est une promesse
  rejetée, pas une exception levée dans un magasin : `useSchemas.save`
  attrapait déjà les refus de son port, et restaure la bibliothèque d'avant
  — qui est, cette fois, la vérité de l'appareil. L'historique des versions
  n'est pas prévenu : rien n'a changé.
- **Avec un compte connecté**, la copie de l'appareil qui n'a pas pu être
  écrite ne bloque pas l'envoi : le serveur gardera ce que l'appareil n'a pas
  pu garder. C'est journalisé, pas affiché (voir les limites).
- **Le brouillon** n'a pas de port : le tableau l'écrit lui-même
  (`store.ts`, `saveDraft`), et le signale de la même façon.

### Le dire, juste

Le backend prévient (`onDeviceFull`) ; `DeviceFullAlert`, monté une fois
dans la coquille, le dit **par un toast du socle**, en erreur — sa région
vivante le fait lire, et le ton d'erreur le garde jusqu'à ce qu'on le ferme :

- un schéma : « Non enregistré : la place manque sur cet appareil. » ;
- une séance : « Séance non enregistrée : la place manque sur cet
  appareil. » ;
- le brouillon : « Brouillon non enregistré : la place manque sur cet
  appareil. »

**Deux gestes dans le message**, puisque le toast du socle n'en porte qu'un :

- **« Exporter »** télécharge le fichier de la bibliothèque — celui du
  bouton « Exporter mes schémas » des réglages, désormais écrit une fois
  (`features/stockage/exportLibrary.ts`) —, **avec le schéma qui n'a pas pu
  être écrit**, en tête. C'est lui qu'on ne veut pas perdre. Pour une
  séance, le fichier tient la bibliothèque : il n'y a pas d'export de
  séances aujourd'hui ;
- **« Créer un compte »** ouvre l'écran du compte, **seulement si le
  backend Supabase est là** (`coverage.kind === 'supabase'`) : sans lui, il
  n'y a pas de compte à créer.

Un seul message à la fois (identifiant stable) : le suivant remplace le
précédent. **Le brouillon n'alerte qu'une fois par épisode** : il s'écrit à
chaque geste du tableau, et un message à chaque geste serait du bruit.
L'épisode s'ouvre à la première alerte, se referme quand une écriture du
brouillon reprend ; un enregistrement qui vient de le dire tait aussi le
brouillon. Un schéma ou une séance, gestes voulus, alertent à chaque fois.

Le tableau ne dit plus « Enregistré » : son toast de succès ne part pas, et
l'état sous le nom se lit sur la bibliothèque restaurée — « Brouillon non
enregistré » ou « Modifié depuis l'enregistrement ».

### La place occupée, visible

Les réglages, section « Vos données », portent une ligne : « Sur cet
appareil : 120 Ko utilisés par l'application, 4 812 Ko par toutes les
applications de la famille. » Elle somme clé et valeur, à deux octets par
unité UTF-16, sur les clés `mister-uwh-tactic…` puis sur toute l'origine.
Les navigateurs ne comptent pas leur quota tout à fait de la même façon :
l'ordre de grandeur, et la part de l'application dans le total, sont ce qui
sert. Sans autre application sur l'origine, la seconde moitié se tait.

### Mesure

`operation`, `nom: 'enregistrement_appareil'`, `etape: 'echouee'`, et
`objet` parmi `schema`, `seance`, `brouillon` — une fois par session et par
sorte. Combien de sessions s'y heurtent dira s'il faut aller plus loin.

## Pourquoi la bibliothèque ne passe pas encore dans IndexedDB

C'est la vraie réponse au partage de l'origine : IndexedDB a un quota sans
commune mesure, et `idb.js` du socle est déjà là (la copie de lecture des
notes, ADR 0013). Mais ce n'est **pas** un changement de rangement anodin :

- **Les données existantes sont dans le `localStorage`.** Il faut les
  migrer, une fois, sur chaque appareil : lire, écrire dans IndexedDB,
  vérifier, puis seulement effacer — et savoir quoi faire d'une migration
  interrompue par un onglet fermé, ou d'un appareil qui a les deux.
- **Le risque est la perte**, précisément ce que cette décision combat :
  une migration fausse efface la bibliothèque de quelqu'un qui n'a pas de
  compte, donc pas de copie.
- **Tout devient asynchrone** : les étagères, le brouillon relu au
  démarrage, les versions, la synchronisation par compte qui les lit.
- **Les copies de côté du magasin versionné** (`.backup-…`) n'ont pas
  d'équivalent dans `idb.js`.

Cette décision est à prendre à part, avec son plan de migration et ses
tests. Celle-ci rend le défaut visible, et donne de quoi ne rien perdre en
attendant.

## Le lien avec le socle

Le socle a corrigé ce qui restait à corriger (dev-pwa-config#563, publié en
6.42.0) : `import()` lève quand son écriture finale est refusée, et une
option `onWriteError({ key, cause? })` prévient de chaque écriture refusée —
l'instantané, la copie de côté d'une migration, l'import.

**Monté le 11/12/2026, adopté en partie, exprès.** Les étagères (schémas,
séances, versions) et le brouillon gardent leur signalement par l'appelant :
lui seul connaît le schéma que l'export doit emporter, et l'historique des
versions RACCOURCIT sa liste tant que l'écriture est refusée — un refus
attendu, qu'il ne faut pas crier. Passer `onWriteError` à ces magasins
aurait dit deux fois le même refus, la seconde sans le schéma.

`onWriteError` va aux magasins dont personne ne lisait `save` : les notes
sans compte (`note`, à chaque fois, comme un schéma : c'est un geste voulu),
l'effectif, le match, la file d'envoi et les reçus d'un compte, « Quoi de
neuf », le rappel d'export et le bassin par défaut (`donnees`, une fois par
épisode, comme le brouillon). Un import de notes refusé lève, et l'écran
des réglages le dit en plus de l'alerte.

**Un épisode ne s'ouvre que si quelqu'un écoute.** « Quoi de neuf » règle son
lot à l'import du module, avant que la coquille ne monte l'alerte : un refus
à ce moment-là, que personne n'entend, aurait ouvert l'épisode et fait taire
la première alerte du brouillon.

## Conséquences

- Plus de « Enregistré » quand rien n'est écrit, pour un schéma, une
  séance ou le brouillon, sans compte.
- L'écran des séances (hors de ce changement) affiche aussi l'erreur de son
  port dans son bandeau, en français : c'est le message de
  `DeviceFullError`, comme les autres refus du backend.
- `deviceUsage()` parcourt le `localStorage` à l'ouverture des réglages, et
  après un import ou un effacement — pas à chaque rendu.
- Préchargé 255,1 kB pour une borne de 271, total 807,4 kB pour 830,
  mesurés en local.

### Limites connues

- **Avec un compte, la copie de l'appareil peut manquer sans le dire** :
  l'envoi part, et un envoi hors ligne mis en file peut lui-même ne pas
  s'écrire. La file d'envoi (`schemas-sync`) n'est pas vérifiée.
- **Les notes, le bassin par défaut, l'effectif, le match** ne sont pas
  vérifiés : leur perte coûte moins, et chacun aurait son message.
- **Les textes nouveaux sont traduits sans relecture** en espagnol, en
  néerlandais et en allemand (ADR 0024).

## Écarté

- **Une sonde d'écriture, ou une relecture de la clé** : voir plus haut ;
  la première répond à côté, la seconde ne dit rien de plus que `save`.
- **Lever dans le magasin** (`throw` depuis `Shelf.save`) : la
  synchronisation par compte appelle les étagères en plein milieu de ses
  fusions, et une exception y laisserait un état à moitié écrit.
- **Attendre la PR du socle** : le défaut perd des schémas aujourd'hui.
- **Un message dans la barre du schéma** à la place du toast : il n'aurait
  couvert ni les séances ni le brouillon hors du tableau, et un toast du
  socle est déjà lu par les lecteurs d'écran.
- **Effacer d'autorité les copies de côté ou les versions** pour faire de la
  place : ce sont des filets contre la perte, et la décision revient à
  l'utilisateur.
