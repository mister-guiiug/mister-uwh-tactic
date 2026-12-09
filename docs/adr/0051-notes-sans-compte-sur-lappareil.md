# 0051 — Sans compte, les notes restent sur l'appareil

## Contexte

Le backend Supabase est retenu dès que `VITE_SUPABASE_URL` et
`VITE_SUPABASE_ANON_KEY` sont posées au build (ADR 0004). Depuis le
23/11/2026, elles le sont en production : le backend distant sert donc
**tout le monde**, compte ou pas.

Les schémas et les séances le savaient : leur vérité reste l'appareil, et
Supabase ne fait que relier ceux d'un même compte (ADR 0015, 0018,
`supabase-documents.ts`). Sans session, ils lisent et écrivent la
bibliothèque de l'appareil.

Les notes, non. Leur port distant (la file d'ADR 0010 sur la copie d'ADR
0013, sur `createSupabaseNotes`) partait au serveur à chaque geste. Sans
session, la requête part avec la clé anonyme, et la base la refuse : la table
`notes` n'est ouverte qu'au rôle `authenticated` (0003). Relevé en ligne le
09/12/2026 :

- l'écran des notes affichait **« permission denied for table notes »** à
  chaque visiteur sans compte, et les réglages le journalisaient en console ;
- une note ajoutée n'allait qu'à la file d'envoi (« écriture sans session »),
  sans jamais pouvoir se relire.

## Décision

**Un port aiguille chaque geste des notes : vers l'appareil sans compte,
vers le compte quand une session est rangée sur l'appareil**
(`src/backend/notes-par-compte.ts`).

- **Le compte est relu à chaque appel** (`compteSurAppareil`, la même lecture
  que les schémas), pas capturé à la création : une connexion ou une
  déconnexion change la cible sans reconstruire le backend.
- **Le magasin des notes suit le compte** (`followNotes`) : il se relit à
  l'entrée et à la sortie d'un compte, comme les schémas et les séances —
  dès qu'une lecture a été lancée, même pas encore revenue.
- **Seule la dernière lecture fait foi.** Les lectures sont numérotées : une
  lecture partie avant un changement de compte, revenue après, ne remet pas à
  l'écran les notes du compte parti (relevé par Bugbot sur la #51).
- **Un geste différé aboutit là où il a été fait.** La suppression en sursis
  part huit secondes après le geste (ADR 0008) ; le port fige sa cible au
  geste (`pin()`), et un changement de compte la solde d'abord, vers cette
  cible. Sans cela, elle effaçait dans l'autre magasin, et « Annuler »
  remettait la note dans la liste de l'autre compte.
- **« Se déconnecter » solde le sursis AVANT la session**
  (`settleNotesBeforeSignOut`) : l'effacement est enfilé, la file a trois
  secondes pour être VIDE (`settled`) — pas seulement pour finir un drain, qui
  s'arrête sur une erreur serveur en laissant l'écriture en file —, puis la
  session s'en va. Soldé après, il partait
  sans session et la base le refusait (relevé par Bugbot sur la #52). Une
  session qui se termine autrement — jeton expiré, déconnexion dans un autre
  onglet — ne passe pas par ce bouton : l'effacement refusé est alors rangé
  en lettre morte, montré à la connexion suivante avec « Réessayer ». Hors
  ligne aussi : on ne retient pas quelqu'un qui veut partir.
- **L'état de la file et la copie datée ne s'affichent qu'avec un compte.**
  Sans compte, rien n'attend le réseau : « Synchronisé » serait du décor.

## Conséquences

- Sans compte, les notes se comportent comme avant l'allumage du backend :
  instantanées, hors ligne, dans le `localStorage` de l'appareil. Elles
  partagent donc la place de l'origine (ADR 0048).
- **Les notes écrites sans compte restent sur l'appareil à la connexion**, et
  reviennent à la déconnexion. Elles ne sont pas versées d'office dans le
  compte : sur un appareil partagé, ce serait faire passer les notes de l'un
  dans le compte de l'autre. Les schémas l'évitent par un geste explicite
  (« hors de votre compte », ADR 0015) ; les notes n'en ont pas encore.
- Les notes qu'un visiteur sans compte a ajoutées entre le 23/11 et ce
  correctif ont été refusées par la file, et rangées en lettres mortes
  (`queued-notes.ts`, `shouldRetry`). Elles ne repartent pas seules. Si un
  compte se connecte ensuite sur cet appareil, l'état de la file les montre
  « refusées », et « Réessayer » les enverrait dans ce compte : c'est un
  geste de l'utilisateur, pas un envoi d'office.

## Écarté

- **Ouvrir la table `notes` au rôle `anon`.** La RLS de 0003 ne laisserait
  rien lire, et des lignes sans propriétaire n'ont rien à faire en base.
- **Choisir le backend au moment de la connexion.** `createBackendSelector`
  décide une fois, au démarrage ; reconstruire le backend à chaque session
  défairait la file et la copie de lecture.
- **Verser les notes de l'appareil dans le compte à la connexion.** Voir
  ci-dessus : c'est un geste à proposer, pas à faire à la place de
  l'entraîneur.
