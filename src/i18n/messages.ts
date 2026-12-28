/**
 * Les dictionnaires de l'application, une entrée par locale et TOUTES DE MÊME
 * FORME : `createI18n` dérive le type des clés du dictionnaire de repli, et le
 * compilateur refuse ensuite `t('cle.qui.nexiste.pas')`.
 *
 * Deux locales seulement ici. En ajouter une se fait en copiant `fr` et en
 * traduisant : la forme, elle, est vérifiée à la compilation.
 *
 * CE FICHIER NE CONTIENT PAS LES LIBELLÉS DES COMPOSANTS DU SOCLE (« Fermer »,
 * « Réessayer », « Retour »…). Ils vivent dans `react/labels`, en sept langues,
 * et `I18nProvider` pose `LabelsProvider` avec la locale courante tout seul.
 * Les redéclarer ici, c'est le travail que sept apps ont fait dans huit
 * fichiers-pont d'environ quatre cents lignes, avant que le socle ne porte les
 * traductions.
 */
/**
 * PAS DE `as const` ICI, et c'est délibéré. Il figerait chaque chaîne
 * française comme son PROPRE type littéral, et le dictionnaire anglais devrait
 * alors contenir… les mêmes mots français. La forme est ce qui doit
 * correspondre, pas le contenu.
 */
const fr = {
  app: {
    name: 'Mister UWH Tactic',
    tagline:
      'Tableau tactique de hockey subaquatique : placez joueurs, arbitres et palet, partagez vos schémas et visualisez-les en 3D.',
    loadingScreen: 'Chargement de l’écran',
  },
  // LA PLACE SUR L'APPAREIL (ADR 0048).
  storage: {
    full: {
      schema: 'Non enregistré : la place manque sur cet appareil.',
      seance: 'Séance non enregistrée : la place manque sur cet appareil.',
      brouillon: 'Brouillon non enregistré : la place manque sur cet appareil.',
      note: 'Note non enregistrée : la place manque sur cet appareil.',
      donnees:
        'Une modification n’a pas été enregistrée : la place manque sur cet appareil.',
    },
    export: 'Exporter',
    createAccount: 'Créer un compte',
    used: 'Sur cet appareil : {app} Ko utilisés par l’application.',
    usedOrigin:
      'Sur cet appareil : {app} Ko utilisés par l’application, {origin} Ko par toutes les applications de la famille.',
  },
  nav: {
    more: 'Plus',
    home: 'Tableau',
    schemas: 'Schémas',
    seances: 'Séances',
    notes: 'Notes',
  },
  board: {
    workspace: 'Espace de travail',
    statusSaved: 'Enregistré',
    layers: 'Calques',
    share: 'Partager',
    shareHint: 'Lien, image, vidéo, QR code, fiche à imprimer.',
    toolSelectShort: 'Choisir',
    toolMoveShort: 'Déplacer',
    cameraPovShort: 'Joueur',
    cameraUnderwaterShort: 'Plongée',
    speedCycle: 'Vitesse de lecture : {speed}, changer',
    apneaOpen: 'Apnée',
    breadcrumb: 'Fil d’Ariane',
    statusDirty: 'Modifié depuis l’enregistrement',
    statusDraft: 'Brouillon non enregistré',
    more: 'Plus d’actions',
    presentHint: 'Plein écran, écran maintenu allumé.',
    steps: 'Étapes',
    stepChip: 'Étape {step}',
    stepWord: 'Étape',
    details: 'Détails du jeton',
    carryForward: 'Garder cette position aux étapes suivantes',
    carryForwardGroup: 'Garder ces positions aux étapes suivantes',
    carried: {
      one: 'Position recopiée sur l’étape suivante.',
      other: 'Position recopiée sur les {count} étapes suivantes.',
    },
    mirror: 'Retourner la phase : gauche ↔ droite',
    mirrorHint:
      'Les joueurs dans l’eau, le palet et les flèches changent de côté ; officiels et remplaçants restent en place.',
    mirrored: 'Phase retournée.',
    poolDefault:
      'Bassin des nouveaux schémas : {length} × {width} m, {depth} m de fond.',
    poolRemember: 'Retenir ce bassin pour les nouveaux schémas',
    poolRemembered: 'Ce bassin servira aux nouveaux schémas.',
    resetZoom: 'Vue entière',
    playback: 'Lecture',
    selectionNone: 'Aucun jeton sélectionné.',
    keyboard: 'Au clavier',
    shortcuts:
      'Espace : lire ou mettre en pause. Virgule et point : étape précédente, suivante. Ctrl+Z et Ctrl+Y : annuler, rétablir. Ctrl+S : enregistrer. Ctrl+K : la palette de commandes. Pincer, Ctrl et la molette, ou + et − sur un jeton : zoomer ; 0 : bassin entier ; glisser le fond pour se déplacer.',
    officials: 'Officiels',
    display: 'Affichage',
    squad: 'Effectifs',
    ecoHint:
      'Sans ombres, reflets ni effets de lumière : pour un téléphone qui chauffe.',
    playingLocked: 'Lecture en cours : mettez en pause pour modifier.',
    title: 'Tableau',
    view: 'Vue',
    view2d: '2D',
    view3d: '3D',
    camera: 'Caméra',
    cameraStand: 'Tribune',
    cameraTop: 'Dessus',
    cameraUnderwater: 'Immersion',
    cameraPov: 'Vue subjective',
    cameraPovHint:
      'Touchez un joueur ou un arbitre : la caméra prend son point de vue.',
    loading3d: 'Chargement de la vue 3D',
    pool3d:
      'Vue 3D du bassin : joueurs, arbitres et palet à leur profondeur. Le tableau 2D décrit la même position.',
    unavailable3d:
      'La 3D n’est pas disponible sur cet appareil (WebGL inactif). Le tableau 2D reste utilisable.',
    pitch: 'Terrain de hockey subaquatique, vu de dessus',
    help: 'Flèches : déplacer d’un demi-mètre (Maj : dix centimètres). Q et E : tourner. S : plonger ou remonter. Entrée : modifier. Échap : désélectionner.',
    puck: 'Palet',
    puckSelected: 'Palet sélectionné : faites-le glisser.',
    whitePlayer: 'Blanc {number}',
    blackPlayer: 'Noir {number}',
    referee: 'Arbitre {number}',
    undo: 'Annuler',
    redo: 'Rétablir',
    undoKeys: 'Annuler (Ctrl+Z)',
    redoKeys: 'Rétablir (Ctrl+Y)',
    viewBoth: 'Côte à côte',
    present: 'Présenter',
    stopPresenting: 'Quitter la présentation',
    tool: 'Outil',
    toolSelect: 'Sélectionner',
    toolHint:
      'Outil {kind} : faites glisser sur le terrain, depuis un jeton ou un point, pour tracer la flèche.',
    eco: 'Mode économie',
    groupSelected: '{count} jetons sélectionnés',
    rotateGroupLeft: 'Tourner la sélection à gauche',
    rotateGroupRight: 'Tourner la sélection à droite',
    deselect: 'Désélectionner',
    selectWhite: 'Sélectionner les Blancs',
    selectBlack: 'Sélectionner les Noirs',
    duration: 'Durée de l’étape {step} (s)',
    durationHint:
      'Le temps pour arriver à cette étape : chacun plonge ou remonte au début du trajet.',
    durationHintFirst: 'Le temps de la position de départ.',
    ghosts: 'Fantôme de l’étape précédente',
    paths: 'Les nages de toute la phase',
    substituteWith: 'Remplacer par',
    substituteNone: 'Aucun remplaçant affiché',
    substituteDo: 'Faire entrer',
    deckReferee: 'Arbitre de bord',
    substitute: 'remplaçant',
    whiteSubs: 'Remplaçants blancs',
    blackSubs: 'Remplaçants noirs',
    deckRefereeShown: 'Arbitre de bord, sur la plage',
    formation: 'Composition',
    formationHint: 'Place l’équipe dans sa moitié, sur l’étape en cours.',
    formationTeam: 'Équipe',
    formationPick: 'Composition',
    formationApply: 'Placer l’équipe',
    formationNames: 'Nommer les joueurs d’après leur poste',
    formationDone: '{team} en {formation}.',
    teamWhite: 'Blancs',
    teamBlack: 'Noirs',
    role: '{line}{side}',
    roleFront: 'A',
    roleMiddle: 'P',
    roleBack: 'AR',
    sideLeft: 'G',
    sideCentre: 'C',
    sideRight: 'D',
    surface: 'en surface',
    underwater: 'au fond',
    leftHanded: 'gaucher',
    leftHandedSwitch: 'Gaucher',
    depthSurface: 'En surface',
    depthBottom: 'Au fond',
    dive: 'Plonger',
    surfaceUp: 'Remonter',
    edit: 'Modifier',
    rotateLeft: 'Tourner à gauche',
    rotateRight: 'Tourner à droite',
    hint: 'Touchez un jeton pour le sélectionner, faites-le glisser pour le déplacer.',
    schemaName: 'Nom du schéma',
    untitled: 'Schéma sans titre',
    defaultName: 'Schéma du {date}',
    save: 'Enregistrer',
    saved: '« {name} » enregistré.',
    saveFailed: 'Enregistrement impossible : le stockage a refusé.',
    new: 'Nouveau schéma',
    sharedOpened: 'Schéma partagé ouvert. Enregistrez-le pour le garder.',
    sharedInvalid: 'Ce lien de partage est illisible ou incomplet.',
    previous: 'Étape précédente',
    next: 'Étape suivante',
    stepOf: 'Étape {step} / {total}',
    play: 'Lire',
    pause: 'Pause',
    speed: 'Vitesse de lecture',
    addStep: 'Ajouter une étape',
    playerOpened: 'Phase reçue : tournez les étapes du doigt.',
    marker: 'Feutre',
    markerClear: 'Effacer le feutre',
    record: 'Enregistrement en direct',
    recordTitle:
      'Glissez les joueurs comme vous racontez l’action : chaque pause ouvre l’étape suivante.',
    recordHint:
      'En direct : glissez les joueurs. Après une pause, le prochain glisser ouvre une étape.',
    removeStep: 'Supprimer l’étape',
    moveStepEarlier: 'Placer l’étape plus tôt',
    moveStepLater: 'Placer l’étape plus tard',
    kickoff: 'Replacer à l’engagement',
    givePuck: 'Donner le palet',
    whichToken: 'Plusieurs jetons ici : lequel ?',
    dropPuck: 'Lâcher le palet',
    carrying:
      'Il porte le palet : au bout de sa crosse, au fond. S’il remonte, il le lâche.',
    puckCarried: 'Palet, porté par {name}',
    playerApnea: 'Son apnée (s)',
    playerApneaHint: 'Vide : le seuil du schéma, {seconds} s.',
    decision: 'Arrêt de jeu',
    decisionNone: 'Aucun',
    decisionStage: 'Arrêt de jeu · {decision}',
    decisions: {
      free: 'Coup franc pour les {team}',
      goal: 'But des {team}',
      penalty: 'Tir de pénalité pour les {team}',
      timeout: 'Temps mort',
    },
    followPuck: 'Placer les arbitres autour du palet',
    flickHeight: 'Hauteur d’un flick (cm)',
    flickHeightHint:
      'Juste de quoi passer au-dessus d’un joueur allongé ; aucun document ne la chiffre.',
    puckSection: 'Le palet',
    followPuckHint:
      'Deux arbitres de part et d’autre du palet, à 3,5 m, face à lui ; le troisième en retrait, du côté où il y a le plus d’eau.',
    alertsTitle: 'Alertes de l’étape {step}',
    alertApnea: '{name} dépasse son apnée : {seconds} s pour {limit} s.',
    alertFast:
      '{name} : {speed} m/s pour rejoindre cette étape, au-delà de {limit} m/s.',
    alertBlind: 'Aucun arbitre de l’eau ne voit le palet.',
    alertMasked:
      '{referee} a le palet dans son champ, mais {player} le lui cache.',
    note: 'Consigne de l’étape {step}',
    notePlaceholder: 'Ce que chacun doit faire à ce moment de la phase',
    stepCount: {
      one: '{count} étape',
      other: '{count} étapes',
    },
    setup: 'Effectifs, arbitres et bassin',
    whiteCount: 'Joueurs blancs dans l’eau',
    blackCount: 'Joueurs noirs dans l’eau',
    refereeCount: 'Arbitres dans l’eau',
    refereeLine: 'Ligne entre arbitres',
    refereeLineNone: 'Aucune',
    refereeLinePair: 'Arbitres {a} et {b}',
    fieldOfView: 'Champ de vision des arbitres',
    labels: 'Noms sous les jetons',
    pool: 'Bassin',
    length: 'Longueur (m)',
    width: 'Largeur (m)',
    depthField: 'Profondeur (m)',
    poolHint:
      'Règlement international : 21 à 25 m de long, 12 à 15 m de large, 2 à 3,65 m de profondeur.',
    name: 'Nom',
    nameHint: 'Prénom ou poste (« AG », « PD »). Vaut pour tout le schéma.',
    depth: 'Profondeur à l’étape {step}',
    heading: 'Orientation : {angle}° (étape {step})',
    done: 'Terminé',
  },
  panel: {
    label: 'Réglages du schéma',
    loading: 'Chargement de l’onglet',
    token: 'Jeton',
    step: 'Étape',
    teams: 'Équipes',
    pitch: 'Terrain',
    addNote: 'Ajouter une consigne',
    alerts: {
      one: '{count} alerte',
      other: '{count} alertes',
    },
  },
  /**
   * Les alertes de l'étape, hors du panneau (ADR 0043) : l'indicateur de la
   * frise, la famille sur chaque puce, la phrase du mode simple.
   */
  alerts: {
    open: 'Alertes ({count})',
    short: 'Alertes',
    families: {
      apnea: 'Apnée',
      speed: 'Vitesse',
      referees: 'Arbitres',
    },
    chip: {
      apnea: 'Étape {step}, apnée au-delà du seuil',
      speed: 'Étape {step}, vitesse au-delà du maximum',
      referees: 'Étape {step}, palet hors de vue des arbitres',
      mixed: 'Étape {step}, {alerts}',
    },
    chipTitle: '{label} : {families}',
    simple: {
      apnea:
        '{name} reste trop longtemps au fond : {seconds} s, pour {limit} au plus.',
      fast: '{name} nage trop vite : {speed} m/s, pour {limit} au plus.',
      blind: 'Aucun arbitre ne voit le palet.',
      masked: '{player} cache le palet à {referee}.',
      more: {
        one: 'Et {count} autre alerte.',
        other: 'Et {count} autres alertes.',
      },
    },
  },
  /** Les libellés de la barre de lecture, au bureau (ADR 0043). */
  timeline: {
    add: 'Étape',
    variants: 'Variantes',
    record: 'En direct',
    speed: 'Vitesse',
  },
  lexique: {
    title: 'Lexique',
    intro:
      'Les mots du bord du bassin : les gestes, le jeu collectif, les postes et les règles, en cinq langues.',
    search: 'Chercher un mot',
    none: 'Aucun mot ne correspond à « {query} ».',
    definitionOf: 'Définition de « {term} »',
    open: 'Voir dans le lexique',
    inNote: 'Dans le lexique :',
    sources:
      'Définitions réécrites d’après les documents de formation : fiches du CIBPL-FFESSM (initiateur hockey subaquatique), « Fondamentaux techniques et tactiques », « Tactique de base du hockey subaquatique », guides de la Tasmanian et de la Wellington Underwater Hockey Association, et le règlement fédéral pour le but.',
    groups: {
      gestes: 'Les gestes',
      collectif: 'Le jeu collectif',
      postes: 'Les postes',
      regles: 'Les règles et l’arbitrage',
    },
  },
  plus: {
    title: 'Plus',
    groups: {
      pool: 'Au bord du bassin',
      club: 'Mon club',
      app: 'Application',
    },
    settingsHint: 'Apparence, langue, vos données, synchronisation.',
    accountHintOn:
      'Retrouvez vos schémas, vos séances et vos notes sur chaque appareil.',
    accountHintOff: 'Les comptes ne sont pas activés sur cette installation.',
    aboutHint: 'Ce que fait l’application, et ses sœurs de la famille.',
    lexiqueHint: 'Les mots du jeu, en cinq langues.',
    notesHint: 'Vos notes d’entraînement, au fil des séances.',
  },
  seances: {
    title: 'Séances',
    intro:
      'Enchaînez des schémas de la bibliothèque pour un entraînement — une durée et une consigne par phase —, puis présentez-les au bord du bassin, une phase après l’autre.',
    create: 'Nouvelle séance',
    empty: 'Préparez votre première séance',
    emptyHint:
      'Une séance enchaîne des schémas de la bibliothèque : l’échauffement, une phase de jeu, un exercice.',
    untitled: 'Séance sans titre',
    summary: {
      one: '{count} phase · {minutes} min',
      other: '{count} phases · {minutes} min',
    },
    presentNamed: 'Présenter « {name} »',
    present: 'Présenter la séance',
    nothingToPresent:
      'Aucune phase de cette séance n’a son schéma dans la bibliothèque.',
    notFound: 'Séance introuvable',
    notFoundHint: 'Elle a peut-être été supprimée.',
    back: 'Toutes les séances',
    name: 'Nom de la séance',
    namePlaceholder: 'Mardi : sortie de mur et relais',
    missing: 'Schéma introuvable dans la bibliothèque',
    up: 'Monter « {name} »',
    down: 'Descendre « {name} »',
    removeItem: 'Retirer « {name} » de la séance',
    minutes: 'Durée de la phase {n} (min)',
    note: 'Consigne de la phase {n}',
    notePlaceholder: 'Ce que les joueurs doivent retenir',
    noItems:
      'Aucune phase pour l’instant : ajoutez un schéma de la bibliothèque.',
    noSchemas:
      'La bibliothèque est vide : enregistrez d’abord un schéma ou un exemple.',
    toLibrary: 'Ouvrir la bibliothèque',
    pick: 'Schéma à ajouter',
    pickPlaceholder: 'Choisir un schéma…',
    add: 'Ajouter à la séance',
    full: 'Une séance compte au plus {max} phases.',
    remove: 'Supprimer la séance',
    removed: 'Séance « {name} » supprimée.',
    phaseOf: 'Phase {n} / {total}',
    minutesShort: '{n} min',
    previous: 'Phase précédente',
    next: 'Phase suivante',
    clockLeft: 'Temps restant pour la phase : {time}',
    clockOver: 'Temps de la phase dépassé de {time}',
    timeUp: 'Temps écoulé : passez à la phase suivante.',
    pauseClock: 'Mettre le chronomètre en pause',
    resumeClock: 'Relancer le chronomètre',
    print: 'Imprimer',
    printStep: 'Étape {n}',
    loading: 'Chargement des séances',
    outsideHint:
      'Préparées avant votre connexion, ou par quelqu’un d’autre sur cet appareil. Ajoutées à votre compte, elles emmènent les schémas qu’elles présentent.',
    adoptAll: {
      one: 'Ajouter cette séance à mon compte',
      other: 'Ajouter les {count} à mon compte',
    },
    adopted: {
      one: '{count} séance ajoutée à votre compte.',
      other: '{count} séances ajoutées à votre compte.',
    },
    share: 'Partager',
    shareTitle: 'Partager la séance',
    shareLink: 'Lien de la séance',
    shareSend: 'Envoyer le lien',
    sharePreparing: 'Préparation du lien…',
    shareText:
      'Une séance de hockey subaquatique, à ouvrir dans Mister UWH Tactic',
    shareHint: {
      one: 'Le lien emporte la séance et son schéma dans l’adresse elle-même : il ne passe par aucun serveur.',
      other:
        'Le lien emporte la séance et ses {count} schémas dans l’adresse elle-même : il ne passe par aucun serveur.',
    },
    shareMissing: {
      one: '{count} phase sans schéma ne part pas.',
      other: '{count} phases sans schéma ne partent pas.',
    },
    shareQrAlt: 'QR code du lien vers cette séance',
    shareQrTooLong:
      'Trop long pour un QR code ({bytes} octets sur {max}) : envoyez le lien.',
    sharedOpened: 'Séance « {name} » reçue, avec ses schémas.',
    sharedInvalid: 'Ce lien de séance est illisible ou incomplet.',
    /** Le lien pour les joueurs d'une séance (ADR 0040). */
    shareFor: 'Le lien ouvre',
    sharePlayersHint:
      'Il s’ouvre en présentation : les joueurs passent d’une phase à l’autre et tournent les étapes, sans rien ranger dans leur bibliothèque.',
    playerOpened:
      'Séance « {name} » : passez d’une phase à l’autre. Elle n’est pas rangée dans vos séances.',
    /** Le bilan de la séance (ADR 0050) : privé, il ne part dans aucun lien. */
    bilan: 'Bilan de la séance',
    bilanPlaceholder: 'Ce qui a marché, ce qui reste à travailler',
    bilanHint:
      'Pour vous seul : il suit votre compte, mais ni les liens ni la feuille imprimée ne l’emportent.',
    bilanSaved: 'Bilan modifié le {when}',
    writeBilan: 'Écrire le bilan',
  },
  /** L'étape racontée (ADR 0030) : écrite à partir du schéma. */
  /** Suivre un joueur sur toute la phase (ADR 0036). */
  follow: {
    start: 'Suivre sa nage',
    stop: 'Ne plus suivre',
    chip: 'Nage de {player}',
    short: 'Sa nage',
    overview: 'Vue d’ensemble de la phase',
  },
  describe: {
    start: 'Position de départ.',
    nobody: 'Personne ne bouge.',
    forward: '{player} avance de {m} m.',
    back: '{player} recule de {m} m.',
    side: '{player} se décale de {m} m.',
    dives: '{player} plonge.',
    surfaces: '{player} remonte.',
    pass: '{from} passe à {to}.',
    flick: '{from} fait un flick vers {to}.',
    takes: '{player} prend le palet.',
    drops: '{player} lâche le palet.',
    has: '{player} a le palet.',
    others: {
      one: 'Et {count} autre bouge.',
      other: 'Et {count} autres bougent.',
    },
    suggest: 'Écrire à partir du tableau',
    suggestHint:
      'La consigne reprend ce que montre l’étape : retouchez-la à votre guise.',
  },
  guide: {
    title: 'Votre première phase',
    progress: 'Votre première phase : geste {n} sur {total}',
    dive: 'Touchez un joueur blanc, puis « Plonger ».',
    puck: 'Toujours ce joueur choisi : « Donner le palet ».',
    step: 'Ajoutez une étape avec « + » sous le tableau, puis glissez le porteur vers l’avant.',
    play: 'Touchez « ▶ Lire » : les joueurs nagent d’une étape à l’autre.',
    done: 'C’est une phase de jeu ! Enregistrez-la pour la retrouver.',
    finish: 'Terminer',
    skip: 'Passer le guide',
  },
  feedback: {
    title: 'Votre avis sur le mode simple',
    question: 'Le tableau est-il facile à utiliser ?',
    yes: 'Oui',
    notYet: 'Pas encore',
    tellUs: 'Dites-nous ce qui bloque : chaque retour change la suite.',
    byMail: 'Écrire par courriel',
    onGithub: 'Proposer sur GitHub',
    close: 'Fermer',
    issueTitle: 'Mode simple : ce qui bloque',
    mailIntro: 'Ce qui est difficile sur le tableau, et sur quel appareil :',
  },
  /** L’accueil du premier lancement (ADR 0047). */
  welcome: {
    title: 'Bienvenue',
    intro:
      'Préparez une phase de jeu, montrez-la au bord du bassin, envoyez-la à vos joueurs.',
    allExamples: 'Tous les exemples',
    blank: 'Commencer sur un tableau vide',
    modeSimple: 'Mode simple. Le mode complet est dans « ⋯ ».',
    modeAdvanced: 'Mode complet. Le mode simple est dans « ⋯ ».',
  },
  simple: {
    title: 'Mode simple',
    hint: 'Touchez un joueur pour le régler ; glissez-le pour le déplacer.',
    allSettings: 'Tous les réglages',
    dive: 'Plonger',
    surface: 'Remonter',
    pass: 'Passe à…',
    puckShort: 'Palet',
    passShort: 'Passe',
    swimShort: 'Nage',
    passPick: 'Touchez le joueur qui reçoit la passe.',
    cancel: 'Annuler',
    deselect: 'Ne plus choisir ce joueur',
    toAdvanced: 'Mode complet',
    toSimple: 'Mode simple',
    modeHint:
      'Simple : des pions, des gestes, une frise courte. Complet : outils, 3D, onglets, arbitres, apnée. Rien ne se perd en passant de l’un à l’autre.',
    modeLabel: 'Affichage du tableau',
    view3d: 'Voir en 3D',
    view2d: 'Revenir en 2D',
  },
  palette: {
    label: 'Palette de commandes',
    placeholder: 'Une commande, un schéma, une séance, un mot…',
    results: 'Commandes',
    none: 'Aucune commande ne correspond.',
    escape: 'Échap',
    play: 'Lire la phase',
    present: 'Présenter le schéma',
    formation: '{formation} · {team}',
    open: 'Ouvrir « {name} »',
    groups: {
      go: 'Aller à',
      board: 'Tableau',
      formation: 'Composition',
      schema: 'Schéma',
      seance: 'Séance',
      term: 'Lexique',
    },
  },
  arrows: {
    move: 'Déplacement',
    pass: 'Passe',
    flick: 'Flick',
    listTitle: 'Flèches de l’étape {step}',
    describe: '{kind}, {length}',
    remove: 'Supprimer la flèche {index}',
  },
  /** LA PASSE QUI TRANSMET (ADR 0041), en mode simple comme complet. */
  passing: {
    done: 'Passe de {from} à {to} : il porte le palet à l’étape {step}.',
    dived:
      'Passe de {from} à {to}, qui plonge pour la recevoir : il porte le palet à l’étape {step}.',
    needsBottom: 'Au fond pour passer',
    needsPuck: 'Avec le palet pour passer',
    refused:
      'Pas de place pour cette passe : trente étapes, vingt flèches par étape au plus.',
  },
  apnea: {
    title: 'Apnée',
    hint: 'Qui est au fond, qui respire, et depuis combien de temps — d’après la durée de chaque étape.',
    limit: 'Seuil d’apnée (s)',
    maxSpeed: 'Vitesse maximale (m/s)',
    recovery: 'Récupération en surface',
    recoveryOption: '{pct} % du temps passé au fond',
    bottomNow: 'Au fond à cette étape : Blancs {white}, Noirs {black}.',
    caption: 'Frise d’apnée : une ligne par joueur, une colonne par étape.',
    player: 'Joueur',
    surface: 'surface',
    warning: 'au-delà du seuil d’apnée',
  },
  depth: {
    counter: 'Au fond',
    layer: 'Le compteur « Au fond »',
    title: 'Plonger ou remonter',
    hint: 'À l’étape {step} ; les remplaçants restent sur le banc.',
  },
  situations: {
    title: 'Situations du règlement',
    hint: 'Replace l’étape en cours selon le règlement international (CMAS, 12ᵉ édition).',
    pick: 'Situation',
    apply: 'Placer',
    done: '{name} : étape replacée.',
    kickoff: 'Engagement',
    equal: 'Palet neutre',
    'advantage-blanc': 'Palet d’avantage pour les Blancs',
    'advantage-noir': 'Palet d’avantage pour les Noirs',
    'penalty-blanc': 'Tir de pénalité contre les Blancs',
    'penalty-noir': 'Tir de pénalité contre les Noirs',
    rule: {
      kickoff:
        'Règle 15.1 : chaque équipe en surface contre son mur, une main dessus ; arbitre de bord au milieu d’un côté, un arbitre aquatique face à lui, les deux autres près des croisements des lignes de 5 et 2 m.',
      equal:
        'Règle 17.5 : palet à l’endroit de la faute, jamais à moins de 2 m d’un bord ni de 5 m d’une ligne de but ; les deux équipes en surface, chacune de son côté de la ligne qui passe par le palet.',
      'advantage-blanc':
        'Règle 17.6 : l’équipe fautive (les Noirs) recule derrière une ligne à 3 m du palet ; les Blancs ont cinq secondes pour en prendre possession.',
      'advantage-noir':
        'Règle 17.6 : l’équipe fautive (les Blancs) recule derrière une ligne à 3 m du palet ; les Noirs ont cinq secondes pour en prendre possession.',
      'penalty-blanc':
        'Règle 17.8 : palet sur le point de pénalité des Blancs ; deux attaquants noirs en surface derrière lui, un défenseur blanc au mur, une main dessus ; tous les autres dans leur zone de remplacement.',
      'penalty-noir':
        'Règle 17.8 : palet sur le point de pénalité des Noirs ; deux attaquants blancs en surface derrière lui, un défenseur noir au mur, une main dessus ; tous les autres dans leur zone de remplacement.',
    },
  },
  export: {
    title: 'Emporter la phase',
    hint: 'Une fiche à imprimer, une vidéo à envoyer, un QR code à montrer.',
    image: 'Partager l’image de l’étape',
    imageHint:
      'Une image PNG du terrain et de la consigne, à envoyer à l’équipe.',
    imageWorking: 'Image en préparation…',
    link: 'Partager le lien',
    linkHint:
      'Le schéma entier dans l’adresse : il s’ouvre tel quel, sans compte.',
    linkFailed: 'Le lien n’a pas pu être partagé.',
    phaseImage: 'Partager l’image de toute la phase',
    phaseImageHint:
      'Toutes les étapes sur une image, deux par rang, avec leurs consignes.',
    imageSaved: 'Image enregistrée.',
    imageFailed: 'L’image n’a pas pu être créée.',
    print: 'Imprimer la fiche',
    video: 'Enregistrer une vidéo',
    recording: 'Enregistrement…',
    videoNeeds3d: 'Ouvrez la vue 3D pour enregistrer la vidéo.',
    videoSaved: 'Vidéo enregistrée.',
    videoUnsupported: 'Ce navigateur ne sait pas enregistrer de vidéo.',
    qr: 'Afficher le QR code',
    playerLink: 'Lien pour les joueurs',
    playerLinkHint:
      'Il s’ouvre en présentation : les joueurs tournent les étapes et peuvent jouer « À toi de jouer ».',
    qrFor: 'Le QR code ouvre',
    qrForEdit: 'Pour modifier',
    qrForPlayers: 'Pour les joueurs',
    qrTitle: 'Le schéma en QR code',
    qrAlt: 'QR code du lien vers ce schéma',
    qrSize: 'Lien de {bytes} octets, sur {max} possibles.',
    qrTooLong:
      'Ce schéma fait {bytes} octets : trop pour un QR code ({max} au plus). Retirez des étapes, ou partagez le lien.',
  },
  /** La phase en vidéo (ADR 0021), tirée du tableau 2D. */
  video: {
    action: 'Partager la phase en vidéo',
    hint: 'Un clip de quelques secondes, qui se lit dans la conversation.',
    title: 'La phase en vidéo',
    preparing: 'Préparation…',
    progress: 'Image {done} sur {total}',
    progressLabel: 'Avancement de la vidéo',
    cancel: 'Annuler',
    ready: 'Vidéo prête : {seconds} s, {size}.',
    share: 'Partager la vidéo',
    save: 'Enregistrer la vidéo',
    saved: 'Vidéo enregistrée.',
    failed: 'La vidéo n’a pas pu être créée.',
    faster: 'accélérée ×{speed}',
  },
  /** Les nages courbes (ADR 0019, suivi du 21/11/2026). */
  curve: {
    handle: 'Glisser pour courber la nage, double-cliquer pour la redresser',
    curved: 'Nage courbe depuis l’étape {step}.',
    hint: 'Pour contourner, glissez la poignée au milieu de son chemin.',
    straighten: 'Redresser la nage',
  },
  /** Mon effectif (ADR 0028) : les prénoms du club, gardés sur l'appareil. */
  effectif: {
    title: 'Mon effectif',
    nav: 'Effectif',
    plusHint: 'Les prénoms de vos joueurs, posés d’un geste sur un schéma.',
    intro:
      'Les prénoms de vos joueurs, leur main et leur apnée. Dans un schéma, « Appliquer mon effectif » les pose d’un geste ; un numéro sans prénom n’y change rien.',
    team: 'Équipe',
    field: 'Dans l’eau',
    bench: 'Remplaçants',
    name: 'Prénom',
    leftHanded: 'Gaucher',
    apnea: 'Apnée (s)',
    apneaHint: 'Apnée vide : le seuil du schéma.',
    count: {
      one: '{count} joueur nommé dans cette équipe.',
      other: '{count} joueurs nommés dans cette équipe.',
    },
    none: 'Personne dans cette équipe pour l’instant.',
    deviceOnly:
      'Gardé sur cet appareil seulement : il ne suit pas le compte, et ne part que dans un schéma que vous partagez.',
    clear: 'Vider cette équipe',
    cleared: 'Équipe vidée.',
    summary: {
      one: '{count} joueur nommé, sur cet appareil.',
      other: '{count} joueurs nommés, sur cet appareil.',
    },
    empty: 'Aucun prénom dans votre effectif.',
    upToDate: 'Ce schéma porte déjà votre effectif.',
    apply: 'Appliquer mon effectif',
    applied: {
      one: 'Effectif appliqué : {count} joueur.',
      other: 'Effectif appliqué : {count} joueurs.',
    },
    keep: 'Garder comme mon effectif',
    keepHint:
      'Les joueurs nommés de ce schéma prennent leur numéro dans votre effectif ; les autres numéros ne changent pas.',
    kept: {
      one: '{count} joueur gardé dans votre effectif.',
      other: '{count} joueurs gardés dans votre effectif.',
    },
    fill: 'Remplir mon effectif',
    edit: 'Modifier mon effectif',
    offerTitle: 'Votre effectif',
    offer: 'Mettre les prénoms de votre effectif sur ce schéma ?',
    offerLater: 'Pas maintenant',
  },
  /** Les zones et les mots posés sur le terrain (ADR 0026). */
  marks: {
    toolZone: 'Zone',
    toolWord: 'Mot',
    shape: 'Forme de la zone',
    ellipse: 'Ellipse',
    rect: 'Rectangle',
    zoneHint: 'Glissez sur le terrain pour ombrer une zone.',
    wordHint: 'Touchez le terrain là où poser le mot.',
    wordPrompt: 'Mot à poser',
    wordPlace: 'Poser',
    zonesTitle: 'Zones de l’étape {step}',
    zoneShape: 'Forme de la zone {index}',
    zoneLabel: 'Étiquette de la zone {index}',
    zoneLabelPlaceholder: 'couloir, zone de pressing…',
    zoneRemove: 'Supprimer la zone {index}',
    wordsTitle: 'Mots de l’étape {step}',
    wordText: 'Mot {index}',
    wordRemove: 'Supprimer le mot {index}',
    carried: 'Une étape ajoutée après celle-ci les garde.',
  },
  /** « À toi de jouer » (ADR 0022) : apprendre ses placements. */
  learn: {
    action: 'À toi de jouer',
    hint: 'Replacez un joueur, étape par étape.',
    oneStep: 'Il faut au moins deux étapes.',
    choose: 'Quel joueur êtes-vous ?',
    nobody: 'Personne ne bouge pendant cette phase.',
    progress: '{player} · étape {step} sur {total}',
    change: 'Changer de joueur',
    instruction: 'Glissez votre jeton où vous devez être, puis vérifiez.',
    token: 'Votre jeton, {player}',
    tokenHelp: 'Flèches : déplacer (Maj : au décimètre). Entrée : vérifier.',
    check: 'Vérifier',
    next: 'Étape suivante',
    finish: 'Voir le bilan',
    verdicts: { right: 'Juste', close: 'Presque', off: 'À revoir' },
    verdict: '{verdict} : {gap} de la bonne place.',
    summary: {
      one: '{right} étape juste sur {count}.',
      other: '{right} étapes justes sur {count}.',
    },
    meanGap: 'Écart moyen : {gap}.',
    limits: 'Juste sous {right}, presque sous {close}.',
    result: 'Étape {step} : {verdict}, {gap}',
    restart: 'Recommencer',
  },
  schemas: {
    create: 'Créer un schéma',
    example: 'Exemples',
    exampleNote1:
      'Palet neutre au centre : chaque équipe en surface, de son côté de la ligne.',
    exampleNote2:
      'Trois Blancs plongent ensemble et montent sur le palet, l’arrière reste en couverture.',
    exampleNote3:
      'Passe vers l’avant gauche, qui part dans l’axe ; les autres remontent respirer.',
    exampleOpened: 'Exemple ouvert dans le tableau.',
    examplePick: 'Ouvrir un exemple',
    exampleGroups: {
      plays: 'Phases de jeu',
      drills: 'Exercices',
    },
    examples: {
      neutral: {
        name: 'Exemple : palet neutre et montée',
        hint: 'Un palet neutre, trois Blancs qui plongent, une passe vers l’aile.',
      },
      kickoff: {
        name: 'Engagement en 3-2-1',
        hint: 'L’avant-centre plonge, les ailiers le suivent, la passe part sur une aile.',
        note1:
          'Engagement : chacun contre son mur. De gauche à droite : arrière, pivot gauche, ailier gauche, avant-centre, ailier droit, pivot droit.',
        note2:
          'Au signal, l’avant-centre plonge droit sur le palet ; les ailiers suivent, serrés, un peu en arrière ; les pivots s’étagent et l’arrière se centre derrière eux. Pas de demi-tour.',
        note3: 'L’avant-centre donne à l’ailier droit, qui remonte son aile.',
      },
      faceOff: {
        name: 'Entre-deux',
        hint: 'Tout le monde en surface, l’avant-centre plonge les pieds d’abord et sert une aile.',
        note1:
          'Entre-deux : tout le monde en surface jusqu’au signal. Les avants face à leurs vis-à-vis de part et d’autre de la ligne des arbitres ; les pivots derrière eux, l’arrière entre les pivots, un peu en retrait.',
        note2:
          'Au signal, l’avant-centre plonge les pieds d’abord, droit sur le palet : plus vite que tête la première.',
        note3:
          'Il donne à un ailier, ou passe son vis-à-vis ; il ne remonte pas avant que le palet soit parti sur l’aile.',
      },
      rightAttack: {
        name: 'Attaque à droite dans leur moitié',
        hint: 'L’ailier porte, l’avant-centre attend, la ligne d’arrière monte.',
        note1:
          'Attaque à droite dans leur moitié : l’ailier droit porte, l’avant-centre attend la passe, l’ailier gauche se démarque haut à gauche.',
        note2:
          'La ligne d’arrière monte, pour reprendre vite un palet perdu sans laisser de terrain à la contre-attaque.',
        note3:
          'Dans leur terrain, on va au centre du but : l’ailier donne à l’avant-centre.',
      },
      wallPlay: {
        name: 'Jouer le mur, puis sortir',
        hint: 'Le travail au mur entre ailier et pivot, puis la sortie vers l’aile opposée.',
        note1:
          'Le pivot droit bataille sur son mur ; l’ailier droit, tourné vers lui, alterne sandwichs et retournés. L’avant-centre, un peu en retrait, ratisse et fait écran ; l’arrière soutient. L’ailier gauche reste dehors.',
        note2:
          'Bloqué, le pivot relaie : il lève le palet vers l’arrière, qui part avec la sortie de mur. Le pivot se replace aussitôt.',
        note3: 'L’arrière donne à l’avant-centre, resté en embuscade.',
        note4:
          'Qui relance vers l’ailier gauche, resté hors du mur : c’est lui qui part en contre-attaque.',
      },
      slide: {
        name: 'Défense qui coulisse',
        hint: 'Les hauteurs de chacun selon la profondeur du palet, action à gauche.',
        note1:
          'Palet au niveau de nos avants, à gauche : l’ailier gauche presse, l’avant-centre soutient. Les pivots sont avancés, prêts à reculer très vite ; l’ailier opposé un peu devant l’avant-centre, pour éviter la passe à plat.',
        note2:
          'Palet au niveau du pivot : le pivot gauche s’engage ; le pivot opposé se place à hauteur de l’arrière, prêt à couvrir ou à soutenir. L’ailier opposé à hauteur de l’avant-centre.',
        note3:
          'Palet au niveau de l’arrière : le pivot opposé couvre le but, les avants reviennent très vite, l’ailier opposé plus bas que l’avant-centre.',
      },
      wingSwitch: {
        name: 'Changement d’aile',
        hint: 'Le palet repart en arrière et ressort sur l’aile laissée libre.',
        note1:
          'L’ailier droit, bloqué sur le mur, attire les Noirs de son côté.',
        note2: 'Il se retourne et donne en retrait au pivot droit.',
        note3: 'Le pivot droit transmet à l’arrière, qui traverse.',
        note4:
          'L’arrière donne au pivot gauche, un peu en retrait : le palet arrive toujours devant le receveur.',
        note5:
          'Le pivot gauche relance vers l’ailier gauche, seul sur son aile. À tenter quand la défense est collée au mur.',
        mark1: 'aile libre',
      },
      penalty: {
        name: 'Pénalité à deux contre un',
        hint: 'Une feinte d’un côté, le palet levé derrière le défenseur, le second attaquant conclut.',
        note1:
          'Pénalité : les deux attaquants en surface, l’un derrière l’autre, à hauteur du palet ; le défenseur touche le mur au-dessus du but. Cinq secondes pour prendre le palet.',
        note2:
          'Le premier attaquant prend le palet et part d’un côté ; le défenseur le suit.',
        note3:
          'Il lève le palet derrière le défenseur ; le second attaquant, parti de l’autre côté, est déjà là.',
        note4: 'Il le pousse dans la cuvette : but.',
      },
      freePuck: {
        name: 'Coup franc : par les pivots ou par l’arrière',
        hint: 'Une phase, deux variantes, parce que deux documents se contredisent : la feinte des pivots, ou l’arrière qui avance et tire.',
        line1: 'Par les pivots, « Tactique de base »',
        line2: 'Par l’arrière, fiche CIBPL-FFESSM',
        note1:
          'Coup franc pour les Blancs dans la moitié des Noirs : les Noirs reculent derrière la ligne des 3 m, les avants blancs leur font face. Qui joue le palet ? Deux documents, deux réponses : une variante chacun.',
        note2:
          'Selon « Tactique de base du hockey subaquatique » : les deux pivots au-dessus du palet, eux seuls le jouent, et la feinte ne se tente que dans la moitié adverse. Les avants attendent la passe, l’arrière couvre.',
        note3:
          'Au signal, un pivot plonge le premier et file vers le mur comme s’il emportait le palet ; un Noir mord à la feinte.',
        note4:
          'L’autre pivot, parti juste derrière, prend le palet et le passe à l’avant-centre. Dans notre moitié, pas de feinte : on joue simple.',
        note5:
          'Selon la fiche « Le coup franc » du CIBPL-FFESSM : l’arrière au-dessus du palet, un pivot à côté de lui, l’autre en retrait, en couverture. Les avants restent face à leurs vis-à-vis, sur la ligne des 3 m.',
        note6:
          'Au signal, l’arrière plonge, prend le palet et avance jusqu’au premier adversaire ; le pivot voisin le suit. Les avants freinent les Noirs en se plaçant entre eux et le palet, sans les accrocher ni les pousser.',
        note7:
          'Il tire vers ses avants, démarqués pour recevoir, et suit son palet : contré, il peut le reprendre. L’autre pivot reste en couverture : si le palet est perdu, c’est le dernier rempart.',
      },
      twoOnOne: {
        name: 'Deux contre un',
        hint: 'Deux attaquants passent un défenseur : le porteur le fixe, la passe part au bon moment.',
        note1:
          'Deux contre un : le porteur et son partenaire partent ensemble, à portée de passe l’un de l’autre ; le défenseur les attend au milieu du bassin.',
        note2:
          'Le porteur nage droit sur le défenseur pour l’obliger à s’engager ; le partenaire reste décalé sur le côté, prêt à recevoir.',
        note3:
          'Dès que le défenseur s’engage, la passe part devant lui : trop tôt, il n’aurait qu’un joueur à suivre ; trop tard, le porteur serait pris.',
        note4:
          'Le receveur accélère aussitôt, même si le palet est mal contrôlé. Le défenseur passé, la paire suivante part ; ensuite, on essaie la passe derrière lui, les feintes, les retournés.',
      },
      passThree: {
        name: 'Passe à trois en apnée',
        hint: 'Trois joueurs font avancer le palet de passe en passe, en se relayant au fond.',
        note1:
          'Par trois, numérotés : le palet avance en ligne droite, de passe en passe, d’une largeur de ligne d’eau à chaque fois. Il y a toujours un joueur au fond avec lui.',
        note2:
          '2 plonge devant 1, qui lui passe le palet puis remonte respirer en suivant l’action du regard ; 3 avance en surface.',
        note3:
          '3 plonge à son tour devant le receveur ; 2 lui passe et remonte. Porter le palet le moins possible : chaque apnée reste courte.',
        note4:
          '1, revenu en surface, redescend devant 3, et ainsi de suite. Pas de passe si personne n’est au fond devant : on attend. Variantes : passes latérales ou en arrière, changements de direction.',
      },
      wallRelay: {
        name: 'Relais sur le mur',
        hint: 'Deux joueurs se relaient au fond le long du mur pour garder le palet et user le défenseur.',
        note1:
          'Le long du mur, le porteur est arrêté par un défenseur ; son coéquipier le suit en surface, juste derrière lui.',
        note2:
          'Bloqué, il donne le palet en retrait à son coéquipier, descendu derrière lui, puis remonte respirer.',
        note3:
          'Il se replace aussitôt derrière son coéquipier, prêt à redescendre pour le relais suivant : tout tient à la vitesse de ce replacement.',
        note4:
          'À force de relais, le défenseur manque d’air et remonte : la paire gagne du terrain le long du mur, vers le but adverse.',
      },
      piggyInMiddle: {
        name: 'Le chat au milieu',
        hint: 'Deux paires se passent le palet à travers une bande gardée par une troisième.',
        note1:
          'Trois bandes marquées par les lignes d’eau du fond : une paire de Blancs de chaque côté, deux Noirs au milieu. Chacun reste dans sa bande, et n’en déborde que de la longueur d’un avant-bras.',
        note2:
          'Les paires du bord se passent le palet à travers la bande du milieu. Une seule passe entre partenaires, et pas question de garder le palet en attendant que l’adversaire remonte.',
        note3: 'La paire du milieu guette la passe et l’intercepte.',
        note4:
          'Le palet repris, elle tente de le lever par-dessus une paire du bord, au-delà de sa bande.',
      },
    },
    replaced: 'Le brouillon du tableau a été remplacé.',
    count: {
      one: '{count} schéma',
      other: '{count} schémas',
    },
    current: 'Ouvert dans le tableau',
    exportAll: 'Exporter la bibliothèque',
    // La ligne « ne vivent que dans ce navigateur » (ADR 0049).
    keepLine: {
      one: 'Ce schéma ne vit que dans ce navigateur.',
      other: 'Ces {count} schémas ne vivent que dans ce navigateur.',
    },
    keepExport: 'Exporter',
    keepAccount: 'Créer un compte',
    keepClose: 'Fermer le rappel',
    keepExported:
      'Bibliothèque exportée : gardez le fichier ailleurs que dans ce navigateur.',
    importedMany: {
      one: '{count} schéma importé.',
      other: '{count} schémas importés.',
    },
    importSkipped: {
      one: '{count} schéma illisible ignoré.',
      other: '{count} schémas illisibles ignorés.',
    },
    search: 'Rechercher un schéma',
    sort: 'Trier',
    sortRecent: 'Les plus récents',
    sortName: 'Par nom',
    sortSteps: 'Par nombre d’étapes',
    countFiltered: '{shown} sur {total}',
    noMatch: 'Aucun schéma ne correspond à « {query} ».',
    duplicate: 'Dupliquer « {name} »',
    copySuffix: '(copie)',
    copySuffixN: '(copie {n})',
    moreActions: 'Plus d’actions',
    cardActions: 'Actions pour « {name} »',
    menuShare: 'Partager le lien',
    menuExport: 'Exporter le fichier',
    menuDuplicate: 'Dupliquer',
    menuRemove: 'Supprimer',
    duplicated: '« {name} » ajouté à la bibliothèque.',
    title: 'Schémas',
    loading: 'Chargement des schémas',
    empty: 'Aucun schéma enregistré.',
    emptyAccount: 'Aucun schéma dans votre compte.',
    emptyAccountHint:
      'Ceux de cet appareil sont plus bas : ajoutez-les à votre compte, ou commencez-en un sur le tableau.',
    outsideTitle: 'Sur cet appareil, hors de votre compte',
    outsideHint:
      'Enregistrés avant votre connexion, ou par quelqu’un d’autre sur cet appareil. Ils ne suivent pas votre compte et ne partent nulle part sans vous.',
    adopt: 'Ajouter à mon compte',
    adoptAll: {
      one: 'Ajouter ce schéma à mon compte',
      other: 'Ajouter les {count} à mon compte',
    },
    adopted: {
      one: '{count} schéma ajouté à votre compte.',
      other: '{count} schémas ajoutés à votre compte.',
    },
    emptyHint:
      'Un schéma est une phase de jeu en étapes. Commencez-en un sur le tableau, ou ouvrez un exemple pour voir ce qu’il sait montrer.',
    open: 'Ouvrir',
    shareText:
      'Un schéma de hockey subaquatique, à ouvrir dans Mister UWH Tactic',
    copied: 'Lien copié',
    export: 'Exporter',
    import: 'Importer un schéma',
    imported: '« {name} » importé.',
    importFailed: 'Fichier refusé : {error}',
    remove: 'Supprimer « {name} »',
    removed: '« {name} » supprimé',
    undo: 'Annuler',
  },
  /*
   * LES ÉTIQUETTES (ADR 0029). Une proposée se range sous son identifiant
   * (`board/tags.ts`) et se lit ici, dans la langue de l'écran.
   */
  tags: {
    suggested: {
      kickoff: 'Engagement',
      attack: 'Attaque',
      defense: 'Défense',
      setPiece: 'Phase arrêtée',
      wall: 'Jeu au mur',
      drill: 'Exercice',
    },
    label: 'Étiquettes',
    filter: 'Filtrer par étiquette',
    all: 'Toutes',
    title: 'Étiquettes de « {name} »',
    hint: 'Une étiquette proposée se lit dans la langue de chacun ; les vôtres, telles que vous les écrivez.',
    field: 'Nouvelle étiquette',
    placeholder: 'Pressing, cadets…',
    add: 'Ajouter',
    limit: '{max} étiquettes au plus, de {length} caractères chacune.',
    full: 'Ce schéma porte déjà {max} étiquettes : décochez-en une pour en ajouter une autre.',
    done: 'Terminer',
  },
  /*
   * LES VERSIONS D'UN SCHÉMA (ADR 0034) : chaque enregistrement garde la
   * version d'avant, sur l'appareil, et on y revient d'un geste.
   */
  versions: {
    menu: 'Versions',
    title: 'Versions de « {name} »',
    hint: 'Chaque enregistrement garde la version d’avant, sur cet appareil : les {max} dernières.',
    empty:
      'Pas encore de version. Enregistrez ce schéma après l’avoir modifié : la version d’avant viendra ici.',
    list: 'Versions précédentes',
    renamed: 'Nommée « {name} »',
    restore: 'Revenir à cette version',
    restored: 'Version du {date} reprise.',
    failed: 'Impossible de revenir à cette version.',
  },
  notes: {
    title: 'Notes du coach',
    loading: 'Chargement des notes',
    empty: 'Aucune note pour le moment.',
    emptyHint:
      'Une consigne, ce qu’il faudra dire au prochain entraînement. Le bilan d’une séance s’écrit dans la séance.',
    add: 'Ajouter',
    field: 'Nouvelle note',
    placeholder: 'Consigne, idée pour le prochain entraînement…',
    remove: 'Supprimer',
    removed: 'Note supprimée',
    undo: 'Annuler',
    count: {
      one: '{count} note',
      other: '{count} notes',
    },
    sync: {
      refused: {
        one: '{count} écriture refusée par la base : {error}',
        other: '{count} écritures refusées par la base : {error}',
      },
      retry: 'Réessayer',
    },
    stale:
      'Réseau indisponible : voici la copie enregistrée {when}. Les notes ont pu changer depuis.',
    /** Les bilans des séances (ADR 0050), sous les notes libres. */
    bilansTitle: 'Bilans des séances',
    bilansEmpty:
      'Aucun bilan pour l’instant : il s’écrit dans l’éditeur d’une séance, sous ses phases.',
    bilansToSeances: 'Ouvrir les séances',
    bilanOn: 'Écrit le {when}',
  },
  settings: {
    dataHint:
      'Vos schémas et vos notes, chacun dans un fichier à garder ou à porter sur un autre appareil. Un schéma seul s’exporte depuis l’écran Schémas.',
    sync: 'Synchronisation',
    syncLocal: 'Tout reste sur cet appareil : rien ne part sur un serveur.',
    syncRemote:
      'Notes et schémas se synchronisent avec {kind}, une fois le compte ouvert.',
    developers: 'Pour les développeurs',
    developersHint:
      'Les variables lues au build, et ce qui les remplace quand elles manquent.',
    title: 'Réglages',
    appearance: 'Apparence',
    language: 'Langue',
    theme: 'Thème',
    themeLight: 'Clair',
    themeDark: 'Sombre',
    themeSystem: 'Système',
    exportSchemas: 'Exporter mes schémas',
    data: 'Vos données',
    export: 'Exporter mes notes',
    import: 'Importer mes notes',
    importConfirm: 'Remplacer les notes actuelles ?',
    importBody:
      'Le fichier remplacera tout ce qui est sur cet appareil. Exportez d’abord si vous voulez garder l’état actuel.',
    imported: {
      one: '{count} note importée.',
      other: '{count} notes importées.',
    },
    importFailed: 'Fichier refusé : {error}',
    reset: 'Effacer mes notes',
    resetConfirm: 'Effacer toutes les notes ?',
    resetBody: 'Cette action est définitive.',
    backend: 'Source de données',
    backendLocal: 'Cet appareil seulement',
    accountOpen: 'Ouvrir le compte',
  },
  account: {
    title: 'Compte',
    localMode: 'Mode local',
    localModeBody:
      'Les comptes ne sont pas activés sur cette installation : vos schémas et vos notes restent sur cet appareil. Pour les garder, exportez-les depuis les Réglages.',
    signOut: 'Se déconnecter',
    admin: 'Administration',
    linkIntro:
      'Un lien à usage unique arrive dans votre boîte : aucun mot de passe à retenir, ni à voler.',
    linkSentTitle: 'Lien envoyé',
    linkSentBody:
      "Un lien vient d'être envoyé à {email}. Ouvrez-le depuis cet appareil : il vous ramènera ici, connecté·e. Il n'est valable qu'une fois.",
    linkAgain: 'Recevoir un autre lien',
    usePassword: 'Se connecter avec un mot de passe',
    useLink: 'Recevoir un lien plutôt',
    privacy:
      'Avec un compte, votre adresse, vos schémas, vos séances et vos notes sont hébergés par Supabase, dans l’Union européenne (Irlande), jusqu’à ce que vous supprimiez le compte — ici, à tout moment.',
    danger: {
      title: 'Zone dangereuse',
      body: 'Supprimer votre compte efface vos notes, vos schémas enregistrés, votre profil et le compte lui-même. Rien n’est conservé, et cette action ne s’annule pas.',
      action: 'Supprimer mon compte',
      confirmLabel: 'Retapez votre adresse pour confirmer',
      confirmHint: 'L’adresse du compte est {email}.',
      confirm: 'Supprimer définitivement',
      cancel: 'Annuler',
      mismatch: 'L’adresse saisie ne correspond pas : rien n’a été supprimé.',
      failed: 'La suppression a échoué : {error}',
    },
  },

  about: {
    title: 'À propos',
    what: 'Un tableau tactique pour expliquer une phase de jeu au bord du bassin : le terrain tracé selon le règlement international, six joueurs par équipe à nommer, orienter, mettre en surface ou au fond, et quatre remplaçants dans leur zone ; les compositions usuelles (3-2-1, 2-2-2, 1-2-1-2…) ; trois arbitres dans l’eau avec leur champ de vision, et l’arbitre de bord. Une phase se décrit en étapes, se rejoue en animation, et se regarde aussi en 3D, à la vraie profondeur du bassin. Tout reste sur l’appareil ; un schéma se partage par un simple lien.',
    account:
      'Avec un compte, vos schémas, vos séances et vos notes sont aussi gardés chez Supabase, dans l’Union européenne, et vous suivent d’un appareil à l’autre.',
  },

  /** Le carnet de jeu (ADR 0023) : des schémas cochés, un seul lien. */
  carnet: {
    print: 'Imprimer',
    select: 'Sélectionner',
    done: 'Terminer',
    all: 'Tout sélectionner',
    pick: 'Sélectionner « {name} »',
    count: {
      one: '{count} schéma sélectionné',
      other: '{count} schémas sélectionnés',
    },
    share: 'Partager la sélection',
    tooMany: 'Au plus {max} schémas par carnet.',
    title: 'Partager le carnet',
    hint: {
      one: 'Le schéma voyage dans le lien, sans serveur, puis reste sur le téléphone, même hors réseau.',
      other:
        'Les {count} schémas voyagent dans le lien, sans serveur, puis restent sur chaque téléphone, même hors réseau.',
    },
    name: 'Nom du carnet (facultatif)',
    namePlaceholder: 'Semaine 47',
    link: 'Lien du carnet',
    send: 'Envoyer le lien',
    preparing: 'Préparation du lien…',
    shareText: 'Des schémas de hockey subaquatique, dans Mister UWH Tactic',
    untitled: 'Carnet de jeu',
    qrAlt: 'QR code du lien vers ce carnet',
    qrTooLong:
      'Pas de QR code : le lien fait {bytes} octets, un QR code en tient {max}.',
    long: 'Lien de {bytes} caractères : au-delà de {max}, des messageries le coupent, et un lien coupé est refusé. Mieux vaut deux carnets.',
    arrived: {
      one: '« {name} » : {count} schéma reçu, gardé sur cet appareil, même hors réseau.',
      other:
        '« {name} » : {count} schémas reçus, gardés sur cet appareil, même hors réseau.',
    },
    arrivedTag: 'Reçu',
    dismiss: 'Compris',
    invalid: 'Carnet illisible ou incomplet : rien n’a été ajouté.',
  },

  /** Les variantes d'une phase (ADR 0027) : « et si… ». */
  variants: {
    open: 'Variantes de la phase',
    openLine: 'Lignes de la phase, ligne affichée : {line}',
    title: 'Lignes de la phase',
    intro:
      'Une variante est une autre suite de la phase, à partir d’une étape : « et si leur 2 monte ? »',
    main: 'Ligne principale',
    unnamed: 'Variante {n}',
    lines: 'Lignes',
    from: 'depuis l’étape {step}',
    create: 'Nouvelle variante depuis l’étape {step}',
    refusal: {
      nested:
        'Une variante part de la ligne principale : revenez à une étape commune.',
      full: 'Six variantes au plus par schéma.',
      long: 'Une ligne compte trente étapes au plus.',
    },
    name: 'Nom de la ligne',
    remove: 'Supprimer la variante',
    removed: 'Variante « {line} » supprimée.',
    chipCommon: '{label}, commune à la ligne principale',
    chipFork: '{label}, la phase se sépare ici',
    choose: 'Suite de la phase',
    choosePrompt: 'Et si…',
    onLine: 'Ligne « {line} ».',
    printLine: 'Ligne : {line}',
    titleWithLine: '{title} · {line}',
  },

  /**
   * L'adversaire qui réagit (ADR 0032) : une équipe placée en défense d'un
   * geste, sur l'étape en cours.
   */
  defense: {
    title: 'L’adversaire qui réagit',
    hint: 'Une aide au placement, pas une intelligence de jeu : sur l’étape en cours, un défenseur garde l’axe devant le but et chacun des autres marque un attaquant côté but, le porteur du palet de plus près, sans quitter sa moitié.',
    black: 'Placer les Noirs en défense',
    white: 'Placer les Blancs en défense',
    doneBlack: 'Noirs placés en défense.',
    doneWhite: 'Blancs placés en défense.',
    keywords: 'adversaire marquage défendre',
  },
  /** Le chrono de match (ADR 0033). */
  match: {
    title: 'Match',
    plusHint:
      'Le chrono d’un match : mi-temps, score, temps morts, exclusions.',
    clock: 'Chrono du match',
    settings: 'Durées du match',
    ready: 'Avant le match',
    half1: '1re mi-temps',
    half2: '2e mi-temps',
    break: 'Pause de mi-temps',
    over: 'Fin du match',
    paused: 'En pause',
    start: 'Démarrer le match',
    startSecond: 'Démarrer la 2e mi-temps',
    resume: 'Reprendre',
    endHalf: 'Fin de mi-temps',
    clockHalf: '{half}, temps restant : {time}',
    clockBreak: 'Pause de mi-temps, temps restant : {time}',
    clockBreakOver: 'Pause de mi-temps dépassée de {time}',
    goalAdd: 'Un but pour les {team}',
    goalRemove: 'Retirer un but aux {team}',
    scoreLine: 'Score : {white} {whiteGoals}, {black} {blackGoals}.',
    timeout: 'Temps mort',
    timeoutOf: 'Temps mort des {team}',
    timeoutsTaken: 'Pris dans la mi-temps : {count}',
    timeoutLeft: 'Temps mort des {team}, temps restant : {time}',
    timeoutDone: 'La minute est passée.',
    resumePlay: 'Reprendre le jeu',
    exclusions: 'Exclusions',
    exclude: 'Exclure un joueur',
    excludeConfirm: 'Exclure',
    number: 'Numéro',
    team: 'Équipe',
    duration: 'Durée',
    noExclusion: 'Aucune exclusion.',
    exclusionOf: 'N° {number} des {team}',
    exclusionLeft: 'N° {number} des {team}, temps restant : {time}',
    exclusionBack: 'Peut revenir',
    exclusionRemove: 'Retirer l’exclusion du n° {number} des {team}',
    exclusionRemoved: 'Exclusion retirée.',
    playTime:
      'Les exclusions comptent en temps de jeu : le chrono arrêté, elles s’arrêtent.',
    halfMinutes: 'Mi-temps (min)',
    breakMinutes: 'Pause de mi-temps (min)',
    newMatch: 'Nouveau match',
    resetDone: 'Nouveau match prêt.',
    endFirstHalf: 'Fin de la 1re mi-temps.',
    endMatch: 'Fin du match.',
    endBreak: 'Fin de la pause de mi-temps.',
    endTimeout: 'Fin du temps mort des {team}.',
    endExclusion: 'Fin d’exclusion : le n° {number} des {team} peut revenir.',
    deviceOnly:
      'Gardé sur cet appareil : l’écran reste allumé pendant le match, et un rechargement le reprend où il en était.',
  },
  // « Quoi de neuf » (ADR 0039) : une ligne par nouveauté, qui est son lien.
  news: {
    title: 'Quoi de neuf',
    close: 'Masquer les nouveautés',
    variants: 'Les variantes : une phase, plusieurs suites',
    playerLink: 'Le lien pour les joueurs, en présentation',
    printedCarnet: 'Le carnet imprimé, une phase par page',
    effectif: 'Mon effectif : les prénoms sur les jetons',
    match: 'Le chrono de match et ses temps morts',
  },
};

export { fr };
export type Messages = typeof fr;
