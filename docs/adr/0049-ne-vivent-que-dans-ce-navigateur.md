# 0049 — « Ces N schémas ne vivent que dans ce navigateur », une fois par palier

## Contexte

Sans compte, la bibliothèque de schémas tient dans le `localStorage` de CE
navigateur (ADR 0015). Ce `localStorage` est celui de l'origine, que partagent
une vingtaine d'applications de la famille : effacer les données du
navigateur pour l'une, ou changer de téléphone, efface toute la bibliothèque.

Rien ne le disait à l'entraîneur. L'export de toute la bibliothèque existait
(« ⋯ » puis « Exporter la bibliothèque »), le compte aussi quand le backend
Supabase est configuré ; ni l'un ni l'autre n'était proposé au moment où ils
servent.

## Décision

### Une ligne dans la bibliothèque

**À partir de 5 schémas, sans compte**, une ligne paraît sous le compte des
schémas : « Ces N schémas ne vivent que dans ce navigateur. », avec
« Exporter » et, si le backend Supabase est là (`coverage.kind ===
'supabase'`), « Créer un compte ». Une croix la ferme.

- **« Exporter »** télécharge toute la bibliothèque, le même fichier que le
  menu « ⋯ » (`toLibraryFile`), puis une notification rappelle de garder le
  fichier ailleurs que dans ce navigateur.
- **« Créer un compte »** mène à l'écran Compte, où l'on se connecte — ou
  ouvre un compte — par un lien reçu par courriel. Sans backend, cet écran ne sait que dire « mode
  local » : y envoyer serait une promesse qu'il ne tient pas, et le bouton
  n'existe pas.
- **Une ligne, pas une carte** : la bibliothèque est un écran de travail. Un
  texte à la couleur du corps (c'est l'avertissement qu'on doit lire), entre
  deux filets, et des boutons discrets du socle. Au téléphone, les boutons
  passent sous le texte.

### Les paliers : 5, 15, 40, 100

**5, le seuil.** En dessous, on essaie encore l'application, et un schéma
perdu se redessine en une minute. À 5, c'est une bibliothèque : une heure
de travail, ou une saison de phases.

**Fermée, la ligne se tait jusqu'au palier suivant** : 15, 40, puis 100.
Chaque palier vaut deux à trois fois le précédent : ce qui serait perdu a
grandi d'autant, et la ligne revient de plus en plus rarement. Après 100,
elle ne revient plus : qui l'a fermée quatre fois a entendu.

**Un export la ferme aussi jusqu'au palier suivant**, qu'il parte de la
ligne ou du menu « ⋯ » : dans les deux cas, une copie existe hors du
navigateur. Le palier réglé ne recule jamais : des suppressions, puis un
export à 6 schémas, ne rouvrent pas le palier 15. Un palier sauté d'un coup
(un import de 20 schémas) ne fait paraître la ligne qu'une fois, au plus
haut atteint.

Le palier réglé est gardé par `createVersionedStore` du socle, sous
`mister-uwh-tacticrappel-export` : le préfixe de l'application, collé à la
clé, comme les autres magasins. La règle est dans
`src/features/schemas/keep.ts`.

### Le signal du compte

**La ligne ne paraît jamais quand la liste affichée est celle d'un compte.**
La bibliothèque le sait déjà : le backend choisit sa case — celle du compte
connecté, ou celle de l'appareil — en lisant la session rangée sous la case
de CE projet (`compteSurAppareil`), sans réseau ni SDK. Le magasin des
schémas pose la même question au moment où il lit la liste, et la garde à
côté d'elle (`account`). En local, la réponse est toujours non : une
session `sb-*` y serait celle d'une autre application de la famille.

C'est la liste qui compte, pas l'écran Compte : un compte connecté hors
ligne reste un compte, dont la liste partira au retour du réseau. À
l'entrée et à la sortie d'un compte, la bibliothèque se relit déjà
(`followAccount`), et la réponse avec elle. Avant que la liste soit lue, la
ligne ne paraît pas : elle pourrait être celle d'un compte qui n'a pas
encore répondu.

### Pourquoi la bibliothèque, et pas le tableau

- **C'est là que les schémas se comptent.** La ligne reprend le nombre que
  l'écran affiche juste au-dessus ; au tableau, « ces N schémas » n'ont pas
  de référent.
- **Le tableau est l'écran du bord du bassin** : son espace est compté
  (ADR 0016, 0046), et un rappel y prendrait la place du terrain au moment
  où l'on montre une phase.
- **L'export de toute la bibliothèque est déjà là**, sous « ⋯ » : la ligne
  le met en vue au lieu d'en écrire un second.

### La mesure

Trois gestes, dans le vocabulaire du socle (`src/app/usage.ts`) : la ligne
montrée (`consultation`, `objet: rappel_export`), l'export depuis elle
(`export`, `format: json`, `objet: bibliotheque`, `origine: rappel`), et le
compte depuis elle (`consultation`, `objet: compte`, `origine: rappel`).
Propriétés énumérées seulement. Le rapport des deux derniers au premier dira
si elle fait exporter, ou ouvrir un compte.

## Conséquences

- Le préchargé est à 254,9 kB pour une borne de 271, le total à 807,0 kB
  pour 830, mesurés en local. La ligne vit dans le morceau de la
  bibliothèque, chargé à la demande.
- La croix et l'export sont les seuls gestes qui la taisent : passer à côté
  sans rien toucher la laisse en place, à chaque visite de la bibliothèque,
  jusqu'au geste.
- Les schémas d'un compte que l'appareil n'a pas encore envoyés ne sont pas
  signalés : ils partent à la prochaine lecture en ligne (ADR 0015).
- **Les textes nouveaux sont traduits sans relecture** en anglais, en
  espagnol, en néerlandais et en allemand (ADR 0024).

## Écarté

- **Le rappel de sauvegarde du socle** (`backup-reminder`, `BackupCard`) :
  il revient tous les sept jours, quelle que soit la taille de ce qui
  serait perdu, et sous une clé non versionnée. Ici, c'est ce qui grandit
  — le nombre de schémas — qui doit faire revenir le rappel, pas le
  calendrier.
- **Une carte, ou un bandeau en haut de l'écran** : il pousserait les
  vignettes vers le bas à chaque visite, sur l'écran où l'on travaille.
- **Le signal de l'écran Compte (`useAuthContext`)** : il dit qu'une
  session existe, pas quelle liste est affichée, et la bibliothèque, rendue
  sans fournisseur d'authentification dans ses tests, n'en dépend pas.
- **Revenir à chaque nouveau schéma, ou tous les N jours** : la ligne
  serait vite fermée sans être lue.
- **Une ligne au tableau, à l'enregistrement** : voir plus haut.
