# 0052 — Six effets de rendu pour la vue 3D, écrits à la main

## Contexte

La vue 3D (`scene3d.ts`, three.js nu, ADR 0014) montrait le bassin juste :
cotes, buts, nageurs, caustiques. Mais plate. Le carrelage était une couleur
unie, l'acier des buts sortait presque noir faute de rien à refléter, la
surface vue de dessous n'était qu'un voile, et l'image passait du rendu à
l'écran sans retouche.

Six effets ont été demandés : instanciation, textures PBR, reflets
planaires, halo (bloom), lumière volumétrique, étalonnage.

Deux contraintes mesurées :

- **le poids** : au 28/12/2026, le total gzip était de 811,7 kB pour une
  borne de 830 (`bundleBudget`). Les passes des exemples de three.js
  (`EffectComposer`, `UnrealBloomPass`, `OutputPass`, `Reflector`…) prenaient à
  elles seules l'essentiel des 18 kB restants ;
- **l'appareil** : l'application sert au bord du bassin, sur des téléphones.
  Le mode économie existe déjà (« Sans ombres ni reflets : pour un
  téléphone qui chauffe »).

## Décision

**Les six effets, écrits dans `src/features/board/rendu3d/`, branchés dans
`scene3d.ts`, éteints en mode économie.**

1. **Instanciation** (`bubbles.ts`) : les bulles que rejettent les nageurs
   restés au fond, 256 places dessinées en UN appel par un `InstancedMesh`.
   Des tableaux plats, une place recyclée à la surface. Pas de bulles quand
   le système demande moins de mouvement.
2. **Textures PBR** (`tiles.ts`, `environment.ts`) : couleur, relief
   (carte de normales) et rugosité du carrelage, CALCULÉS — aucun fichier
   d'image. Carreaux de 25 cm aux parois et au fond (le fond garde le tracé
   du terrain pour couleur), dalles de 50 cm sur la plage. Une carte
   d'environnement — une salle sombre, deux rangées de plafonniers — passée au
   `PMREMGenerator` : l'acier des buts redevient métallique.
3. **Reflets planaires** (`reflection.ts`) : une caméra miroir rend la scène
   à demi-résolution, l'eau la lit par projection, la houle la tord.
   Au-dessus, Fresnel (Schlick, F0 = 0,02) ; dessous, la **réflexion totale**
   au-delà de l'angle critique : la surface est un miroir des joueurs au fond,
   comme dans un vrai bassin. Les étiquettes, flèches et l'anneau de sélection
   ne s'y reflètent pas : ils annotent le tableau, ils ne sont pas dans l'eau.
4. **Halo** (`post.ts`) : seuil doux, puis une chaîne de cinq images divisées
   par deux (Kawase double), descendue puis remontée en additionnant.
5. **Lumière volumétrique** (`post.ts`) : à demi-résolution, une marche de 20
   pas le long du rayon de vue, DANS la boîte d'eau seulement, avec la
   profondeur de la scène. Chaque pas recueille la lumière entrée à la
   surface, au point où le rayon de soleil RÉFRACTÉ (Snell, n = 1,33) l'a
   traversée ; les points d'un même rayon partagent ce point : ce sont les
   rais. Diffusion vers l'avant (Henyey-Greenstein, g = 0,55).
6. **Étalonnage** (`look.ts`) : après le tonnage ACES — le même qu'avant —
   balance des blancs, lift/gamma/gain, saturation, contraste, vignettage.
   Deux réglages, fondus quand la caméra passe la surface : au-dessus presque
   neutre (le bleu de l'eau doit rester celui du tableau, un e2e le compte),
   dessous sarcelle, plus contrasté, vignetté comme un masque.

**Si l'appareil ne suit pas, la vue d'avant revient.** Passé une
demi-seconde de mise en route (les shaders se compilent), on mesure deux
secondes : si l'image moyenne dépasse 1/30 s, les effets s'éteignent pour la
séance. EN SECONDES, PAS EN IMAGES : la première version comptait 140 images,
et un appareil à deux secondes par image aurait attendu des minutes — c'est
ce qu'a montré le navigateur des tests, figé. Le temps passé onglet caché ne
compte pas.

**Pas d'effets en rendu logiciel** (`capability.ts`) : SwiftShader, llvmpipe,
le pilote de secours de Windows dessinent avec le processeur. Ni sans
`EXT_color_buffer_float`. Pour que l'e2e — qui rend toujours en logiciel —
compile quand même leurs shaders, la clé `mister-uwh-tactic:effets` =
`forces` du `localStorage` les force ; aucune interface ne la pose.

## Conséquences

- **+7,5 kB gzip**, tous dans le morceau de la vue 3D, chargé à la demande
  (154,8 → 162,3 kB). Total 819,2 kB pour 830 ; le préchargé ne bouge pas
  (254,6 kB pour 271). Il reste 10,8 kB de marge au total.
- Par image : deux rendus de la scène (le miroir à demi-résolution, sans
  recalcul d'ombre) et neuf passes plein écran, dont la volumétrique à
  demi-résolution.
- La vue sans effets reste celle du mode économie, et le texte du réglage
  le dit désormais : « Sans ombres, reflets ni effets de lumière ».
- La vidéo d'une phase filme le canevas : elle a les effets si la vue les a.
- Les calculs (bulles, carrelage, caméra miroir, réfraction, fondu
  d'étalonnage, rendu logiciel) sont testés sans carte graphique
  (`rendu3d/rendu3d.test.ts`). Les shaders, par un e2e qui FORCE les effets,
  guette les erreurs de compilation en console (elles ne lèvent rien) et
  compte le bleu de l'eau sur la photo de la vue.
- Les autres e2e de la vue 3D la voient désormais sans effets : leur
  navigateur rend en logiciel.

## Écarté

- **Les passes des exemples de three.js** : à peu près le double du poids,
  et une passe de sortie à régler pour retrouver le tonnage d'avant.
- **Des textures téléchargées** (carrelage, HDR) : plus lourdes que tout
  l'effet, et un réseau au bord du bassin n'est pas une promesse.
- **Instancier les nageurs** : chacun est un assemblage articulé (bras,
  palmes, tuba) qui s'anime par pièce ; les regrouper aurait réécrit la
  scène pour gagner quelques dizaines d'appels de dessin sur douze joueurs.
- **Un réglage « effets » à part du mode économie** : un interrupteur de
  plus pour la même question — le téléphone suit-il ? — à laquelle la mesure
  des deux secondes répond déjà.
