# Les versions du site

Les testeurs voient toujours la **dernière version publiée**, à l'adresse principale du site. Chaque version
reste aussi en ligne, figée, à sa propre adresse (par exemple `…/ou-passe-la-ligne/playtest-0/`) : un lien à donner
pour une séance d'essai précise, qui ne changera jamais. Le travail en cours est à `…/ou-passe-la-ligne/dev/`, avec
une bande « version en cours de développement ». La version s'affiche en bas de chaque page.

Une version publiée = une étiquette git `playtest-N`, dont le message est le titre de la version. La version en
préparation est le titre « … · en préparation » ci-dessous : `…/dev/` l'affiche. Publier : README, « Versions ».

## Playtest 8 · en préparation

À `…/dev/` seulement : le travail après Playtest 7.

## Playtest 7 — du matin au soir · 2 janvier 2027

Étiquette `playtest-7`. Le travail après Playtest 6 (maquettes « Suite » du 30 décembre 2026 ; Ana : « all »).

- **Jeanne a quatre visages** : calme, curieuse, sérieuse, contente. Le visage suit sa réplique, jamais une réponse de
  l'équipe ; sérieux à l'étape 5 et devant les points de vue durs. Des dessins faits pour le jeu (le portrait
  provisoire est retiré), à remplacer par ceux d'Ana : mêmes noms de fichiers.
- **L'équipe répond à Jeanne** au début des quêtes II, III et IV : par où commencer la tournée (les relevés se
  rangent), quoi lire d'abord au dossier (les documents se rangent), quoi regarder d'abord au tracé (le secteur
  s'ouvre). Deux réponses, aucune mauvaise. Une donnée de plus, un code par quête (`compteurs.choix`, colonne
  `choix_quetes` du CSV).
- **La journée avance** sur la carte : le matin aux quêtes I et II (le soleil se lève), le plein jour aux III et IV,
  la fin de journée aux V et VI, le soir à la VII (la lune, des étoiles, une fenêtre allumée dans chaque village
  habité). Un voile léger, sous les noms ; pas de voile en sombre (le fond l'est déjà), rien en contraste élevé. Le
  décor seulement.
- **Quêtes secondaires** : « Pour aller plus loin » devient « ✦ Quêtes secondaires », chacune avec un titre court
  (« Le nom du territoire »), aussi dans le journal du carnet. Toujours facultatives ; rien de plus quand elles sont faites.
- **Hauts faits** : les gestes reconnus (et les bravos de l'enseignant·e) dans un onglet du carnet. Seulement ceux
  obtenus : ni liste d'avance, ni total, ni case vide (le risque de jouer pour les obtenir). « Haut fait » remplace
  « Bravo » sur l'annonce ; aucune annonce à l'étape 5.
- **Épilogue** : après la partie, Jeanne, le chemin de l'équipe rejoué sur la carte (« Revoir notre chemin »), puis
  le carnet de l'équipe, une page à imprimer : sa ligne et celle de 1970, ce que les points de vue lui ont fait, ses
  hauts faits, une de ses réponses. Aucun score, aucun prénom. Rien de nouveau n'est enregistré.
- **La carte de la classe**, au retour (onglet « Rétroaction », à projeter) : toutes les lignes arrêtées superposées ;
  dans chaque secteur, la zone la plus choisie, ou combien d'équipes l'ont laissé hors de leur ligne ; la ligne de 1970
  par-dessus, sur demande. Puis **« Changé ou gardé ? »** : devant chaque point de vue, combien d'équipes ont changé
  leur ligne, combien l'ont gardée, et la raison la plus donnée. Aucun nom ; rien sous trois lignes (avec deux, chaque
  équipe reconnaîtrait l'autre). Des données qui existent déjà.
- **Le mode léger**, pour un appareil lent : sans les filtres de la carte (le crayon de la côte, le flou de la brume),
  sans voile ni vagues. Il s'allume seul sur un appareil d'entrée de gamme (deux cœurs, peu de mémoire) ou qui peine
  (moins de 30 images par seconde, mesurées une fois) ; l'équipe peut l'allumer ou l'éteindre (« Sons, curseur et mode
  léger »).
  À vérifier sur un vrai Chromebook : le ralenti du navigateur de test ne mesure pas le dessin des filtres.
- **Plus d'image temporaire** à l'arrivée (demande d'Ana, 2 janvier 2027) ; et Jeanne n'est plus « personnage
  fictif » sur chaque écran : c'est dit une fois, au début (« Où sommes-nous ? »).
- **L'aperçu de l'enseignant·e sans « À rattraper »** (demande d'Ana, 2 janvier 2027) : il ouvre une étape sans
  réponses, et les questions des étapes d'avant s'y mêlaient. Rien ne change chez les équipes.
- **Revue des PR #13 à #17** (agent relecteur, en commentaire de chaque PR) ; corrigés : le carnet imprimé garde son
  en-tête et les couleurs de sa carte (des id propres à chaque carte de la page) ; les clics sur une carte ne comptent
  plus après la fin ; répondre à Jeanne compte comme premier geste de l'étape ; la réplique n'est plus lue deux fois ;
  au cadenas, Jeanne est curieuse, puis calme ; le carnet montre une réponse même sans question écrite au retour ;
  la carte de la classe a les motifs des zones et « hors de la ligne » dans sa légende ; le code des images à venir
  est retiré.
- **`outils/tour.mjs`** remis à jour (il datait du Playtest 4) : une partie entière en captures, puis deux autres
  équipes, vite, pour la carte de la classe ; des figures pour le mémoire.

## Playtest 6 — un air de RPG · 29 décembre 2026

Étiquette `playtest-6`. Un air de RPG côté équipes (constat d'Ana : « plus moderne que
RPG ») ; maquettes du 29 décembre 2026. Rien ne change dans les règles du jeu, ni dans les données.

- **Le carnet de terrain** : papier crème, coutures en pointillés, une épaisseur sous chaque bloc. Titres en
  Alegreya SC (licence libre, servie par le site), texte toujours en Atkinson.
- **Jeanne dans une boîte de dialogue** : portrait encadré, plaque de nom ; sa réplique s'écrit mot à mot, et
  « Tout afficher » (ou un clic dans la boîte) la montre d'un coup. Le lecteur d'écran a tout le texte tout de suite.
- **Les étapes deviennent des quêtes** : « Quête II · Faire le portrait du territoire », le sentier en chiffres
  romains, « Quête 2 sur 7 ». Côté enseignant·e, rien ne change.
- **Journal de quête et sac** : le bas du carnet a deux onglets. Le journal coche les objectifs de la quête en cours
  (les mêmes règles que le bouton du bas) ; le sac reçoit chaque relevé, document, point de vue, le sceau et la clé
  des archives, avec « Objet obtenu » un instant.
- **La carte du monde** : vagues, côte dessinée à la main, arbres dans la forêt, rose des vents à quatre branches
  (l'étoile à huit pointes est un symbole mi'gmaq : pas sans la Nation), cartouche, chemin de l'équipe en pointillés.
- **Cartes de chapitre et écran titre** : une bannière « Chapitre III » entre les quêtes ; l'entrée devient
  « Nouvelle partie », les équipes en blasons.
- **Étape 5 sobre** : ni texte mot à mot, ni « Objet obtenu » ; une carte de chapitre sans dorure.
- En contraste élevé : ni papier, ni couture, ni vagues, ni arbres. Tout s'arrête si l'appareil demande moins
  d'animations.

## Playtest 5 — ludifier sans score · 29 décembre 2026

Étiquette `playtest-5`. Ludifier sans score (constat des essais : « on dirait très peu un
jeu ») ; aucun score, aucun classement, aucune minuterie. Maquettes : les six mécaniques retenues le 28 décembre 2026.

- **La brume sur la carte (étape 2)** : le territoire est dans la brume au départ. Un lieu trouvé la dissipe sur son
  secteur ; les six trouvés, elle se lève partout. Les noms restent lisibles (la tâche les nomme). Décorative : rien en
  contraste élevé ; au clavier, elle s'éclaircit pour laisser voir le secteur choisi.
- **Petits effets de jeu** : un sceau « Ligne arrêtée » ; au tracé, la zone posée balaie son secteur ; la carte du
  point de vue se retourne en arrivant. Rien ne bouge si l'appareil demande moins d'animations.
- **Sons et curseur** (le haut-parleur, en haut à droite) : des sons courts, **coupés par défaut**, fabriqués par le
  navigateur (aucun fichier) ; jamais de son pour une erreur. Le curseur forestier (une flèche d'écorce, une épinette
  sur ce qui se touche) sur la carte seulement, jamais dans les réponses, coupé en contraste élevé ; l'équipe peut
  l'enlever. Ces choix restent dans le navigateur (rien n'est envoyé). Aucune donnée nouvelle.
- **Jauges de compromis (étape 4)** : sous la conséquence du geste, trois jauges (nature, familles, visiteurs et
  région), chacune aux couleurs et au motif d'une zone, avec son niveau en mots (faible, moyen, fort) et ce qui monte
  ou baisse. Aucune ligne ne remplit les trois. Gespe'gewa'gi n'y est pas : il ne se mesure pas. Affichage seulement.
- **Points de vue piochés (étape 4)** : après chaque point de vue, l'équipe réagit (« On change notre tracé » ou « On
  garde notre ligne ») et dit pourquoi, d'un mot (le corridor, les familles, la région, Gespe'gewa'gi, autre chose) ;
  la carte suivante se pioche ensuite. Un tampon (« Changé », « Gardé ») se pose sur chaque carte jouée.
  **Donnée nouvelle** (dans `compteurs`, un code, jamais un texte) : la réaction et sa raison, par point de vue.
- **Le cadenas des archives (avant l'étape 5)** : trois codes (225 familles, 18 mois, 1973), dans les points de vue de
  l'étape 4. Des roues (▲ ▼) et des cases où l'on tape ; après un essai raté, « Où chercher » et le point de vue à
  relire ; après trois, « Ouvrir sans le code ». **Donnée nouvelle** : les essais ratés, et comment il s'est ouvert.
- **Défi de la classe** : sous la progression projetée, trois barres communes (lieux trouvés, points de vue entendus,
  lignes arrêtées) et une fresque des six dessins de l'étape 2, qui se dévoilent avec la classe. Aucun nom d'équipe,
  aucun classement ; chez l'équipe, une phrase seulement. Calculé à partir des fiches : aucune donnée nouvelle.
- Côté enseignant·e : les réactions et le cadenas dans « Où en est l'équipe » et dans l'export CSV (`reactions_pdv`,
  `reactions_change`, `cadenas_rates`, `cadenas_ouvert`, et `reperes_rates`, qui manquait).

## Playtest 4 — retours des deux premiers essais, suite · 28 décembre 2026

Étiquette `playtest-4`. Les lots 2 et 3 des retours des deux premiers essais de la ronde 2 (entretiens du 21 et du
22 décembre 2026).

Lot 2 (la structure, côté équipes) :

- **Sept étapes au lieu de huit** : « Prendre position » réunit le tracé et les autres points de vue (anciennes
  étapes 4 et 5). On trace, on arrête la ligne, puis les quatre points de vue arrivent, chacun avec son propre bouton
  (« Entendre le point de vue suivant »), séparé du bouton du bas qui change d'étape. La mesure « ligne avant / après
  les points de vue » est gardée telle quelle (ligne arrêtée, puis ligne après le quatrième point de vue). Les
  minutes des deux anciennes étapes s'additionnent ; une version de l'enseignant·e enregistrée avant suit d'elle-même.
  Deux périodes : la coupure conseillée passe après le dossier (étape 3).
- **« Où sommes-nous ? »** : avant la question du jeu, un écran court et la carte du Québec (Forillon au bout de la
  péninsule gaspésienne ; ce qu'est un parc national ; tout est réel, sauf la garde-parc). Données de la carte :
  Natural Earth (domaine public).
- **Le tracé** : il commence par deux encadrés, le corridor écologique défini et la règle de 1970 (« la loi […]
  interdisait de pouvoir conserver des familles dans le parc »), donnée comme information, pas comme règle du jeu ;
  repliés après le premier secteur. Chaque zone du menu a un exemple concret (des falaises aux plantes rares, la
  forêt et ses sentiers, un camping, la ville de Banff). Une seule relance : la première fois que le corridor casse.
- **Après chaque point de vue** : « Changez-vous votre tracé ? », avec les secteurs que ce point de vue touche (des
  boutons, et un contour en tirets sur la carte). Le quatrième (Gespe'gewa'gi) dit qu'il ne se règle pas en changeant
  une zone.
- **Le choc gardé pour l'étape 5** : à l'étape 2, les familles sont là, leur départ reste caché. Le relevé 4 dit les
  maisons sans leur incendie ; le relevé 5 devient « Les terres à bois ». Le laissez-passer (l'ancien relevé 5 et le
  document « Un laissez-passer… en 2010 ») passe à l'étape 5, dans « Et les familles, après ? », avec ses deux
  questions (5.3 et 5.4). Le dossier compte donc onze documents.
- **L'étape 2** : les six relevés dans une liste, en haut à droite ; chacun se lit, puis son lieu se repère sur la
  carte (le nord, l'ouest, la côte ; un indice après deux essais ratés). Le jeton se pose sur le lieu trouvé, et le
  pion de l'équipe y saute. Les questions restent sous la carte, toujours au même endroit ; une question à venir garde
  sa place et dit ce qui l'amène. Le journal compte les essais ratés.
- **« Pour aller plus loin »** : à chaque étape, les questions facultatives sont à part, en bas, dans un encadré qui
  dit qu'elles ne bloquent rien.
- **L'étape 3** : avant « Voir le verdict », l'équipe dit pourquoi ses trois documents (nouvelle question 3.2, requise
  en 50 et 100 min, facultative en 35 min) ; le verdict rappelle ce qu'elle avait écrit.

Lot 3 :

- **Jeanne plus vivante** : ses répliques réécrites ; elle réagit à la ligne qui se dessine, au tri des documents,
  et a une réplique par relevé et par point de vue (personnage fictif : ses souvenirs aussi).
- **Un décor par lieu** : six petits dessins originaux en tête des relevés (la pointe de la presqu'île, Grande-Grave
  et ses vigneaux, le passage dans la forêt, une rue de village, les terres à bois, le lever du soleil au
  Cap-Bon-Ami), dans les couleurs neutres de la charte.
- **Le pion qui voyage** : sur la carte de Forillon, de relevé en relevé.
- **« Créer ma propre enquête »**, première version (`enquete.html`, depuis « Plus d'outils ») : le modèle vide d'une
  enquête sur un autre territoire protégé, en sept parties qui suivent le jeu (le territoire et sa question, « Où
  sommes-nous ? », le territoire autochtone, de 3 à 8 secteurs et le corridor, de 3 à 6 relevés et leur lieu, de 6 à 12
  documents à trier, de 2 à 4 points de vue, la vraie décision et sa chronologie). La carte se dessine d'office (des
  cases). La page dit ce qui manque pour jouer ; une fois complète, « Essayer comme une équipe » joue l'enquête dans
  l'aperçu des équipes. Le brouillon reste dans le navigateur, et s'exporte ou s'importe en fichier. À venir : jouer
  une enquête créée en séance, avec une classe.

## Playtest 3 — retours des deux premiers essais · 27 décembre 2026

Étiquette `playtest-3`. Le travail après Playtest 2, avec les conseils des deux premiers essais de la ronde 2
(entretiens du 21 et du 22 décembre 2026 : un enseignant de géographie, une personne en didactique de l'univers
social). Lot 1 (textes, boutons, carnet, espace enseignant·e) :

- **L'accueil du site** : trois puces sous la question (un jeu de géographie en équipe, 1er cycle, territoire protégé ;
  « la ligne, c'est la limite du parc » ; une période, un Chromebook par équipe, aucun compte d'élève). Rien sur ce
  qui est arrivé en 1970.
- **L'espace enseignant·e, la première fois** : « Première visite ? Le jeu en quatre étapes » : 1 comprendre le jeu
  (le déroulement et le lien avec le programme, sans créer de séance), 2 jouer comme une équipe, 3 lire les
  dossiers, 4 créer la séance. Ouvert tant qu'il n'y a ni séance ni découverte faite, replié ensuite. Le déroulement
  dit quand utiliser le jeu (idéal en fin de séquence, comme étude de cas) et ouvre chaque étape en aperçu.
  « Voir le jeu comme une équipe » est mis en avant la première fois.
- **« Démarrage rapide »** monte en haut, à côté de « Vos séances » ; « Sur mesure » explique ce que des minutes de
  plus donnent ; « Préparer votre séance » devient « Avant la classe : les dossiers » ; « Plus d'outils » dit qu'il
  est facultatif, après une première partie.
- **En séance** : le code QR est petit au départ (« Agrandir ») ; le détail d'une équipe montre toutes les équipes
  (celle-ci enfoncée) et « Équipe suivante » ; « Sauvegarder et quitter » à côté de « Fermer » et « Effacer », chacun
  expliqué ; la page ne défile plus toute seule au rafraîchissement des 5 s.
- **Côté équipes** : « Hypothèse 1 / 2 » au lieu de « Début 1 / 2 » ; au retour, « Vos deux hypothèses du début,
  revues », avec la réponse du début sous chaque question ; les points sous les cases du sentier expliqués (un par
  question) ; « ← Étape précédente » au lieu de « ← Revenir » ; les jetons lus gardent leur numéro ; « Ce que vous
  avez rassemblé » dit l'étape de chaque rangée (« à venir » pour les étapes pas encore atteintes).
- **Les questions** : « Entrer comme visiteur là où sa famille a vécu : est-ce juste ? » devient une question
  (2.7, facultative) sous le relevé du kiosque ; 2.4 demande « trois sortes de bâtiments, avec leur nombre » ; 6.2
  (« Était-il obligatoire de vider le territoire ? ») est posée à l'étape 6, sous les encadrés, désormais ouverts ;
  une question orale au retour : « Qui décide ce qu'est un parc, et selon quelles règles ? » (8.8).
- **L'étape 3** : plus de consigne en double ; le verdict sans la légende ✓ / ✗ (elle faisait croire à un mauvais
  choix) ; « 244,8 km² visés par le parc » (et non « cédés ») ; le verdict des 170 000 visiteurs nuancé (utile pour
  aujourd'hui, pas pour 1970) ; sous la question des deux nombres, le document qui sert, en entier.
- **L'étape 6** : la légende des zones, des villages et du corridor sous les deux cartes.
- **Le temps** : il s'affiche chez les équipes quand l'enseignant·e l'impose (« Montrer le temps », ou « Avancer
  ensemble » coché).
- **« Ton avis »** (quand la collecte sera permise) : proposé par défaut à la fin, facultatif ; chaque élève peut
  passer sans rien envoyer.

## Playtest 2 — avec les professeurs · 21 décembre 2026

Étiquette `playtest-2`. Le travail après Playtest 1 :

- **Animer la rétroaction** : un guide imprimable (cinq temps, les questions orales, les pièges à éviter, deux
  périodes), depuis la Rétroaction, le Déroulement et « Plus d'outils ».
- **Comparer les lignes** : deux ou trois lignes projetées sans nom d'équipe, puis la ligne de 1970.
- **Des retours précis** en plus du « bravo » : « Bien appuyé », « Points de vue », et deux pistes, « À préciser » et
  « Une preuve ? ».
- **Lien avec le programme** : étapes × compétences et énoncés du parc naturel (Déroulement, rapport imprimé), et une
  grille facultative par équipe dans le rapport.
- **Deux périodes** : un « Sur mesure » de 90 minutes ou plus coupe après le tracé ; sous 40 minutes, il reprend les
  questions de la version courte.
- **Documents en option** : dans « Réglages avancés », un interrupteur ajoute deux articles de *Nature sauvage*
  (automne 2026), le homard de Forillon et les aires protégées des Premières Nations, avec trois questions.
- **Démarrage rapide** : à l'accueil, une séance Standard en un clic, son code affiché en grand.
- **Une adresse par onglet** : `…/enseignant/preparer/deroulement/`, `…/enseignant/animer/en-direct/`, etc., à garder en
  favori ; l'adresse suit l'onglet ouvert et rouvre la séance en cours sur cet onglet.
- **Quitter la séance, côté équipe** : un bouton (avec confirmation) libère l'appareil pour une autre séance ; même
  code et même nom pour revenir. Une séance fermée ne se reprend plus au démarrage.
- **Retours des enseignant·es (notes de l'essai du 6 novembre 2026)** :
  - la question du jeu d'abord : un écran « La question du jeu », à lire à voix haute, avant l'arrivée ; puis rappelée
    sur la carte de chaque étape, en haut de chaque écran et au retour sur la démarche ;
  - plus de compte à rebours chez les équipes (stressant) : « Montrer le temps qui reste aux équipes », éteint par
    défaut, dans Réglages ; « En pause » s'affiche toujours ;
  - des questions en phrases courtes (sujet, verbe, complément) ; sous chacune, « Ce qu'on attend » et « Où chercher »
    (le relevé, le point de vue ou le document qui sert) ; Q3.2 réécrite sans le verbe « compter » ;
  - on lit avant de répondre : à l'étape 2, la question d'un relevé vient sous ce relevé ; à l'étape 5, sous son point
    de vue ; les points de vue déjà lus se relisent (1, 2, 3, 4) ;
  - la carte dessinée revient, et change à chaque choix : un secteur à décider est hachuré, un village vidé est une
    maison barrée, le corridor est un trait (continu, affaibli, rompu) ; c'est un schéma dessiné pour le jeu, pas une
    image à faire autoriser (`images` ne la touche plus) ;
  - au tracé, on touche un secteur, puis on choisit sa zone dans le panneau à côté (plus de rangée d'outils) ; chaque
    choix dit ce que devient le village ; carte, choix, conséquence et question se voient ensemble ;
  - pas de bonne réponse, mais un minimum avant d'arrêter la ligne : les sept secteurs décidés et au moins un en
    préservation (rien n'est zoné d'avance) ; la réponse attendue de Q4.3 le dit ;
  - étape 3 : un verdict net (« ✓ Bon choix » ou « ✗ Pas utile pour cette question »), les bons documents manqués
    nommés, les douze documents à relire avec leur verdict ; le vert réservé aux bons choix et aux bravos (la mission
    de la garde-parc en noir gras) ; plus de sources ni de liens à l'écran des équipes (ils restent dans le dossier) ;
  - la garde-parc sans portrait : sa vignette ne disait rien de ce qu'il faut faire ; sa consigne devient la mission ;
  - la décision de 1970 : votre ligne et celle de 1970 côte à côte, sur la même carte ; de 1970 à 1975 (accord du
    8 juin, loi du 17 juillet, plan d'expropriation et 18 mois du 22 juillet, indemnités d'août, bâtiments brûlés,
    jugements de 1973 et de 1975), cités dans le dossier complet ; le corridor rappelé ;
  - « Mi'gmaq » pour le peuple ; « Nation Micmac de Gespeg » reste le nom officiel, dans les sources (note dans le
    guide) ;
  - la fin rappelle de quitter la séance, pour libérer l'ordinateur ;
  - les boutons du bas nomment l'étape suivante (« Suivant : Se questionner ») ; « Voir le verdict » au dossier ;
  - côté enseignant·e : « Avancer ensemble » part de l'étape de l'équipe la plus avancée, dit combien d'équipes
    attendent et combien arrivent ; une équipe en attente le voit en grand. Le détail d'une équipe commence par « Où
    en est l'équipe » : l'étape, ce qu'elle a à faire, ce qui lui manque, la question en cours avec la réponse attendue,
    des phrases pour relancer, et « Ouvrir cette étape en aperçu (sans ses réponses) ». Le dossier complet ajoute le verdict de chaque
    document et la décision de 1970 jusqu'en 1975 : il ne ressemble plus au dossier élève ;
  - « un seul Chromebook par équipe, les autres restent fermés » dans la mise en route.
- **Plus de mesures** (7 novembre 2026), toutes en nombres, sans nom ni texte exporté :
  - **avant / après** : deux questions courtes après la question du jeu, les mêmes au retour sur la démarche
    (« Qui est touché quand on crée un parc national ? », « Peut-on protéger la nature et laisser des gens vivre au
    même endroit ? ») ; le site compte les acteurs nommés au début et à la fin ; l'équipe relit ce qu'elle pensait au
    début. Réglage « Deux questions au début, les mêmes à la fin », allumé par défaut (environ deux minutes) ;
  - **apprentissage** : les secteurs changés entre la ligne arrêtée et la ligne d'après les points de vue ; mots par
    réponse ; réponses qui citent un nombre ou une source, qui justifient (parce que, donc, mais…) ;
    Gespe'gewa'gi ou les Mi'gmaq nommés sans qu'on le demande (les questions qui le demandent, F2.1, F5.4, F6.3, ou
    qui en parlent dans leur texte ne comptent pas) ; ces repères comptent des mots, sans accents : à vérifier en lisant ;
  - **engagement** : relevés ouverts, documents lus avant le choix, points de vue relus, dossier relu après le
    verdict ; le temps sans aucun geste (au-delà de 2 minutes, pause et attente du signal exclues) ; les réponses
    réécrites après avoir quitté leur étape ; « Où chercher » et le lien de ce qui manque ;
  - **utilisabilité** : « Suivant » touché trop tôt (par étape) ; au tracé, les secteurs touchés puis laissés sans
    zone et les zones changées ; le premier geste dans chaque étape ; les bulles d'aide vues, le « ? », « Arrêter
    l'aide ». La question du jeu et les deux questions du début ont leur propre temps (« avant ») : l'arrivée garde
    son temps prévu ;
  - **côté enseignant·e** : une grille d'observation dans le détail de l'équipe (tout le monde participe, discussion,
    lecture à voix haute, l'ordinateur change de main), les détails ouverts, les retours donnés et les messages à la
    classe. Gardés dans ce navigateur, effacés avec la séance ;
  - visibles en direct (« Ses mesures, en direct », dans le détail d'une équipe), dans l'onglet Données, le rapport
    imprimé et l'export CSV (une colonne par mesure, et par étape pour le temps sans geste, « Suivant » trop tôt et le
    premier geste : -1 = étape quittée sans geste) ; le plan de mesure les décrit. Une fiche d'avant ce journal
    laisse ces cases vides. L'export pour la recherche reste verrouillé (`mesure = false`) jusqu'au certificat
    d'éthique ; les réponses avant / après et les compteurs s'enregistrent pourtant, comme les autres réponses, dans
    la séance (effacée au plus tard 30 jours après) : le protocole déposé au CÉR doit les nommer.
- **L'allure d'un jeu de plateau** (23 novembre 2026, inspirée d'*Ecosystem*, Clementoni) : seulement l'allure ; ni le
  but, ni la façon d'avancer, ni les mesures ne changent, et toujours aucun score ni classement.
  - **le sentier** : en haut, les étapes deviennent des cases sur un tracé, jusqu'au phare du cap ; l'animal de
    l'équipe est le pion, sur la case en cours ; les cases franchies portent un ✓ et se touchent pour y revenir ;
  - **le pion qui avance** : la carte de chaque nouvelle étape montre la presqu'île, où le pion saute jusqu'à sa case
    (environ 2 s, sans bloquer un clic ; rien si l'appareil demande moins d'animations) ;
  - **ce que vous avez rassemblé** : au bas du carnet, une rangée de cases par chose (relevés lus, documents retenus,
    secteurs décidés, points de vue entendus, questions répondues), qui se remplit au fil du jeu ;
  - **jetons et cartes** : les relevés sont des jetons posés sur la carte, blancs et numérotés, qui se retournent une
    fois lus ; les points de vue sont des cartes, face visible une fois entendus, à toucher pour les relire ;
  - **toutes les questions aussi** : chaque question écrite est une carte numérotée (2.1, « Début 1 », « Fin 1 »)
    qui reçoit un tampon « Répondu » ; sous chaque case du sentier, un jeton par question de l'étape ; et une
    rangée « Questions répondues » dans ce que l'équipe a rassemblé. Rien n'est noté : fait ou pas fait ;
  - à l'arrivée, le parcours est dessiné comme le sentier. La carte d'étape reste à l'écran environ 0,5 s de plus
    qu'avant : à garder en tête en comparant le « premier geste » de Playtest 2 à ceux d'avant.
- **Retours d'expert (entretien de validation du 4 décembre 2026) et images (21 décembre)** :
  - **une huitième étape, « Agir aujourd'hui »**, entre la décision de 1970 et le retour sur la démarche : ce qui a été
    réparé depuis 1970 (laissez-passer 2010 et 2020, accord de 2024, Um'tgi Wapg en 2025), deux parcs d'ailleurs pour
    la compétence 3 (la réserve de tigres de Kanha, en Inde, qui expulse encore ; Uluru-Kata Tjuta, en Australie,
    rendu aux Anangu en 1985 et cogéré), puis « Et près de chez vous ? » : un parc près de l'école et ce qu'un citoyen
    ou une citoyenne peut y faire. On ne finit plus sur un sentiment d'injustice. Deux questions écrites, Q7.1 et
    Q7.2 (identifiants F8.1 et F8.2) ; leurs minutes sont prises sur le retour (75 min : 6 et 8 ; 50 min : 4 et 5 ;
    35 min : 3 et 3 ; 100 min : 10 et 12). Le retour sur la démarche devient l'étape 8 (ses questions orales
    s'affichent Q8.1, Q8.2…), « Ton avis » l'étape 9 ;
  - **la source nommée sous chaque relevé, document, point de vue et parc d'ailleurs** (« Source : … », sans lien :
    les liens restent dans le dossier) : on prend l'habitude qu'une affirmation a une référence. Cela revient en
    partie sur un choix du Playtest 2 (« plus de sources à l'écran des équipes ») ;
  - **les textes** : Forillon se trouve DANS Gespe'gewa'gi, territoire Mi'gmaq de la Gaspésie et du nord du
    Nouveau-Brunswick (relevé 1, Q2.1), et l'apostrophe allonge la voyelle d'avant ; « Nation » avec une majuscule
    et « Mi'gmaq » avec une majuscule, même comme adjectif (« le territoire Mi'gmaq ») (expliquées par un astérisque
    au document de l'accord de 2024) ; une réserve définie (une terre de la Couronne
    mise de côté pour une Première Nation : pas une question de mérite), sans « assise territoriale » ; la
    gouvernance plutôt que la possession (« n'en possède rien » retiré, Q7.3 réécrite) ; reconnue en 1973 par le
    gouvernement du Canada ; le mawiomi est celui de la Nation Micmac de Gespeg (chaque communauté tient le sien) et
    les droits ancestraux sont nommés ; le laissez-passer jusqu'à la 6e génération, avec « est-ce juste ? » à
    discuter ; « 2 millions de dollars » en toutes lettres ; Chic-Chocs, du Mi'gmaq Sigusoq ;
  - côté enseignant·e : la place de l'activité dans le programme (territoire protégé ; lien avec le territoire
    autochtone), une note pour faire le lien avec un parc local, et la réponse attendue de Q1.2 corrigée (« Oui »,
    et non « Non ») ;
  - **les images** : à l'accueil, une photo de la plage de Penouille (Parcs Canada), sans légende qui dirait ce qu'il
    y avait là avant 1970 (c'est la question de l'hypothèse) ; la garde-parc retrouve un visage, un portrait
    provisoire dans un médaillon à côté de sa bulle (retiré au Playtest 2, remis à la demande d'Ana).

## Playtest 1 — avec les professeurs · 29 octobre 2026

Étiquette `playtest-1`. Retours des premiers essais avec des enseignant·es, et de la rencontre
avec Chantal et Alexandra :

- **Clé en main d'abord (« less is more »)** : l'onglet Réglages montre la durée ; minutes, questions une à une,
  ajouts, corrections et partage attendent sous « Réglages avancés ». À l'accueil, « Plus d'outils » ; en direct,
  le message écrit et le minutage détaillé sont repliés ; le groupe « pour la recherche » se replie. Rien n'est retiré.
- **Aperçu élève** : voir le jeu comme une équipe, avec ses réglages, sans séance ni équipe ; rien n'est enregistré.
- **Trouver ses fonctions** : chaque question (onglet Questions) et chaque document (onglet Dossier) mène à son
  réglage (« Rendre facultative ou retirer », « Corriger ce texte ») ; l'étiquette d'état d'une question aussi ;
  recherche d'un mot ou d'un chiffre à corriger ; trois choix visibles « Requise / Facultative / Retirée ».
- **Navigation** : onglets dans l'ordre d'une séance, titrés (Avant la classe · Pendant la classe · Après, pour la
  recherche) ; « ← Vos séances » au début ; la démonstration sous « Créer la séance » ; le « ✦ Bravo » annoncé.
- **Le ton** : l'espace enseignant dit « vous » ; « Dossier complet, version enseignant·e », « dossier élève ».
- **Dossier documentaire** : documents de terrain (les relevés, étape 2) et documents du dossier (étape 3).
- **Versions** : l'adresse principale ne bouge plus à chaque modification ; `…/dev/` montre le travail en cours ;
  la version s'affiche en bas de chaque page.
- **Retours de l'experte UI/UX (Alexandra)** :
  - accueil : « Où passe la ligne ? », une grande image, une couleur et une icône pour chaque porte, l'affichage et le
    guide en icônes, l'avis sur les données à côté de « Confidentialité » ;
  - plus de tirets cadratins dans les textes ; « Espace enseignant » ;
  - le chrono en lecteur de musique (gros bouton démarrer / pause, −5 / +5, terminer l'étape), plus gros, sur un fond
    à lui ; le code de la séance plus gros ; lien et copie en icônes ; les messages en bulles ;
  - onglets « Préparer · Animer · Pour la recherche », « Rétroaction » au lieu de « Débrief » ;
  - deux durées (Standard ou Sur mesure), le questionnaire en interrupteur, « Historique », des vignettes pour
    préparer la séance, des icônes d'imprimante ;
  - « Mettre à jour les informations », Q2.1 au lieu de F2.1, une légende des états de question, une seule « forme »
    pour une question ajoutée, le total au bout des minutes ;
  - bulles du guide : une flèche et « 2 sur 7 » au lieu de « OK » ;
  - côté équipe : une bannière à l'arrivée, l'animal de l'équipe à la fin.
- **Espace enseignant en violet foncé**, le vert des équipes sans reflet bleu ; un grain de papier en fond ; en rouge,
  ce qui efface ou annule.
- **Côté équipe plus animé** (inspiré de Kahoot, sans score) : cartes d'entrée et d'étape, confettis, barre du temps,
  tuiles de l'avis en couleurs et formes.
- **Inspiré de Socrative** : avancer ensemble (l'enseignant·e ouvre l'étape suivante), la progression à projeter,
  l'export des réponses en tableur.
- **Trousse d'essai** : la grille compte 22 fonctions, et deux questions sur l'adaptation du jeu.

## Playtest 0 — avec les professeurs · 17 octobre 2026

Étiquette `playtest-0` (commit `89dc85a`). La version des premiers essais avec des enseignant·es : le jeu complet
en sept étapes (Forillon, 1970) et l'espace enseignant·e, en version de démonstration.

- séance par code ou code QR, suivi en direct, messages à la classe, chrono, « ✦ Bravo », débrief, rapport imprimable ;
- réglages de durée (35, 50, 100 min ou sur mesure), de questions et de corrections ; version du jeu de l'enseignant·e ;
- dossier documentaire (dossier élève et dossier complet) ; trousse d'essai (« Démarrer en 5 minutes », grille
  d'observation) ; fiche pour l'école (ÉFVP) ;
- réponses attendues jamais lisibles par les équipes ; accessibilité vérifiée (WCAG 2.2 AA) ; images temporaires.
