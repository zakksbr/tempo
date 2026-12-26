// Contenu de la démonstration : clubs, matchs et débriefs inventés. Les règles citées sont
// celles des Lois du Jeu 2026-2027.
export const ARBITRE = 'Alex';

// `semaine` : 0 pour le prochain samedi, -1 pour le dernier. Sans `evenements`, match à venir.
export const MATCHS = [
  {
    semaine: -5, heure: '15:00', stade: 'Stade du Moulin', equipe_dom: 'RIVE', equipe_ext: 'SABLAC', nom_dom: 'FC Rivemont', nom_ext: 'Étoile de Sablac',
    couleur_dom: 0, couleur_ext: 3, categorie: 1, epreuve: 'U17 Départemental 1, journée 5', ressenti: 2,
    bilan: 'Match tendu dès la 20e. Trop de contestations, premier jaune donné trop tard.',
    additionnel: [2, 4], debrief: 'rivemont', trace: true,
    evenements: [['but', 14, 0, 9], ['carton', 38, 1, 6, { c: 'J', motif: 'A6' }], ['but', 52, 1, 10], ['remplacement', 58, 0, 7, { entrant: 14 }], ['carton', 71, 1, 4, { c: 'B' }], ['but', 83, 1, 11]],
  },
  {
    semaine: -3, heure: '15:30', stade: 'Complexe des Peupliers', equipe_dom: 'COMB', equipe_ext: 'TOURV', nom_dom: 'US Combelle', nom_ext: 'AS Tourvieille',
    couleur_dom: 2, couleur_ext: 5, categorie: 2, epreuve: 'U19 Départemental 2, journée 7', ressenti: 4,
    bilan: 'Bonne entente avec les assistants. Deux avantages bien laissés.',
    additionnel: [1, 3], debrief: 'combelle', trace: true,
    evenements: [['but', 7, 1, 8], ['carton', 33, 0, 5, { c: 'J', motif: 'A2' }], ['but', 41, 0, 10], ['remplacement', 46, 1, 3, { entrant: 13 }], ['but', 66, 0, 11], ['but', 78, 0, 9]],
  },
  {
    semaine: -1, heure: '14:00', stade: 'Stade de la Garenne', equipe_dom: 'VAREN', equipe_ext: 'PONTG', nom_dom: 'Olympique Varennac', nom_ext: 'SC Pontgrave',
    couleur_dom: 6, couleur_ext: 1, categorie: 1, epreuve: 'U17 Départemental 1, journée 9', ressenti: 5,
    bilan: 'Diagonale tenue toute la première période. Pénalty sifflé sans hésiter, assistant consulté juste avant.',
    additionnel: [2, 3], debrief: 'varennac', trace: true,
    evenements: [['carton', 19, 1, 2, { c: 'J', motif: 'A6' }], ['but', 27, 0, 7], ['blessure', 35, 1, 8, { duree: 95 }], ['but', 49, 1, 9], ['carton', 63, 1, 2, { c: 'J', motif: 'A5' }], ['carton', 63, 1, 2, { c: 'R', motif: 'E11' }], ['but', 74, 0, 10], ['remplacement', 80, 0, 7, { entrant: 15 }]],
  },
  {
    semaine: 0, heure: '15:00', stade: 'Stade du Moulin', equipe_dom: 'RIVE', equipe_ext: 'COMB', nom_dom: 'FC Rivemont', nom_ext: 'US Combelle',
    couleur_dom: 0, couleur_ext: 2, categorie: 1, epreuve: 'U17 Départemental 1, journée 10', notes: 'Maillots proches : vérifier les couleurs avant l\'échauffement.',
  },
  {
    semaine: 1, heure: '13:00', stade: 'Terrain des Coteaux', equipe_dom: 'SABLAC', equipe_ext: 'TOURV', nom_dom: 'Étoile de Sablac', nom_ext: 'AS Tourvieille',
    couleur_dom: 3, couleur_ext: 5, categorie: 2, role: 1, epreuve: 'Coupe du District U19',
  },
];

export const DEBRIEFS = {
  rivemont: {
    debrief: 'Le match se joue à la 38e : le premier jaune arrive après quatre contestations, trop tard pour calmer le n° 6.\nÀ partir de là, chaque décision est discutée, jusqu\'au carton blanc de la 71e.\nVotre condition physique n\'est pas en cause : c\'est le moment de la première sanction qui a manqué.',
    notes: [['prevention', 2, 'Quatre contestations avant le premier rappel.'], ['coherence', 2, 'Le jaune de la 38e arrive tard.'], ['diagonale', 2, 'Souvent dans l\'axe en 2e période.'], ['endurance', 3, 'Rythme tenu jusqu\'au bout.'], ['relationnel', 2, 'Ton sec avec les deux bancs.'], ['administratif', 3, 'Feuille de match complète.']],
  },
  combelle: {
    debrief: 'Deux avantages lancent les buts de la 41e et de la 66e : vous avez attendu le bon moment, bras tendus.\nLes assistants savaient quoi signaler, et cela se voit sur le hors-jeu de la 55e.\nReste le jaune de la 33e, donné sans explication au capitaine.',
    notes: [['avantage', 4, 'Deux avantages qui amènent deux buts.'], ['collaboration', 3, 'Consignes claires, hors-jeu bien signalé.'], ['relationnel', 2, 'Capitaine laissé sans explication à la 33e.'], ['diagonale', 2, 'Trop courte en 1re période.'], ['prevention', 2, 'Jaune de la 33e sans rappel avant.'], ['sifflet', 3, 'Coup de sifflet net.']],
  },
  varennac: {
    debrief: 'Votre meilleur match de la saison. La diagonale est tenue en 1re période, et vous voyez la faute du pénalty de côté.\nLe second jaune du n° 2 à la 63e est donné sans hésiter : même faute, même sanction qu\'à la 19e.\nEn 2e période, vous revenez un peu dans l\'axe quand le jeu s\'accélère.',
    notes: [['diagonale', 3, 'Tenue en 1re période, plus axiale ensuite.'], ['courage', 4, 'Pénalty et second jaune donnés sans hésiter.'], ['coherence', 4, 'Même faute, même sanction.'], ['procedures', 3, 'Minute du blessé appliquée.'], ['prevention', 3, 'Rappel ferme dès la 12e.'], ['relationnel', 2, 'Dirigeants laissés sans réponse à la mi-temps.'], ['lisibilite', 3, 'Gestes tenus.']],
  },
};

export const CONSEILS = [
  ['placement', 'exercice', 'Finir chaque attaque au coin de la surface, jamais dans l\'axe.'],
  ['parole', 'exercice', 'Une phrase au capitaine après chaque carton.'],
  ['discipline', 'exercice', 'Premier rappel dès la deuxième contestation.'],
  ['placement', 'conseil', 'Un ou deux pas vers la touche avant de repartir, pour libérer l\'axe aux joueurs.'],
  ['sifflet', 'conseil', 'Petit coup pour une faute mineure, long pour un pénalty.'],
];

export const ECHEANCES = [
  [9, 'Test théorique'],
  [23, 'Cours de perfectionnement'],
  [48, 'Test physique'],
];

export const FICHES = [
  ['conseil', 'Fiche d\'arbitre', 'Trois secondes', 'Avant de répondre à une contestation, laissez passer deux ou trois secondes. Un arbitre qui réfléchit inspire confiance.'],
  ['conseil', 'Fiche d\'arbitre', 'Le banc silencieux', 'Demandez-vous : est-ce que je sifflerais si le banc se taisait ? Si oui, sifflez.'],
  ['conseil', 'Fiche d\'arbitre', 'Tenir le geste', 'Sur une décision discutée, gardez le bras tendu quelques secondes. Tout le terrain doit comprendre.'],
  ['conseil', 'Fiche d\'arbitre', 'Loin du ballon', 'Regardez les duels qui se répètent à l\'opposé du jeu. C\'est là que les tensions commencent.'],
  ['avant', 'Avant le match', 'Le déroulé', '- H − 1 h 15 : Arrivée, accueil des clubs\n- H − 1 h : Visite du terrain, filets, points de pénalty\n- H − 45 : Consignes aux assistants\n- H − 35 : Échauffement\n- H − 10 : Contrôle des équipements'],
  ['avant', 'Avant le match', 'Checklist', '- Deux sifflets, cartons, montre chargée\n- Pièce pour le toss\n- Règlement de la compétition relu\n- Feuille de match vérifiée'],
  ['formation', 'Sanctionner', 'Les trois questions', '1. **Y a-t-il faute ?** Qui crée le contact, et explique-t-il la chute ?\n2. **De quelle manière ?** Imprudente, téméraire, ou avec excès d\'engagement.\n3. **Que stoppe-t-elle ?** Rien, une action prometteuse, ou une occasion nette.\n\nSource : Lois du Jeu 2026-2027, Loi 12.'],
  ['physique', 'Entraînement', 'Fractionné court', '| Partie | Durée | Exercices | Repère |\n| --- | --- | --- | --- |\n| 1. Échauffement | 10 min | Trottiner (7 min) · Gammes (3 min) | Respiration facile |\n| 2. Fractionné | 6 min | 12 fois : Courir vite (15 s) · Marcher (15 s) | Même distance à chaque fois |\n| 3. Retour au calme | 5 min | Trottiner lentement (5 min) | |'],
  ['loi', 'Fautes et cartons', 'Imprudence, témérité, excès d\'engagement', '| Manière | Sanction |\n| --- | --- |\n| Imprudente | Coup franc seulement |\n| Téméraire | Coup franc et jaune |\n| Excès d\'engagement | Coup franc et rouge |\n\nSource : Lois du Jeu 2026-2027, Loi 12.'],
  ['loi', 'Fautes et cartons', 'La main', '**Il y a faute si** le joueur touche délibérément le ballon du bras ou de la main, **ou** si son bras agrandit artificiellement la surface de son corps.\n\nSource : Lois du Jeu 2026-2027, Loi 12.'],
  ['loi', 'Jeu et reprises', 'Touche et 6 mètres retardés', '- Coup de sifflet, puis décompte visible de 5 secondes.\n- Touche : elle passe à l\'adversaire.\n- 6 mètres : corner.\n\nSource : Lois du Jeu 2026-2027, Lois 15 et 16.'],
  ['placement', 'Reprises de jeu', 'Pénalty', '- **Où :** dans la surface, à une dizaine de mètres sur le côté, juste en retrait du ballon.\n- **Je regarde :** le tireur, le gardien et les joueurs qui entrent trop tôt.\n- **Piège :** siffler avant que tout le monde soit en place.\n\nSource : schéma de l\'IFAB.'],
  ['placement', 'Reprises de jeu', 'Corner', '- **Où :** à l\'angle de la surface, du côté opposé au corner.\n- **Je regarde :** les mains et les blocs.\n- **Piège :** suivre le tireur des yeux.\n\nSource : schéma de l\'IFAB.'],
  ['phrase', 'Pendant le match', 'Joueur qui conteste', '- 1er rappel : « La décision est prise, on joue. »\n- 2e rappel : « Capitaine, je compte sur vous. »\n- 3e fois : le carton, sans discours.'],
  ['phrase', 'Avant le coup d\'envoi', 'Aux capitaines', '- « Messieurs, je parle avec vous deux, et avec personne d\'autre. »'],
];

const DEBRIEF = (journee, article) => `[FFF, débrief de la ${journee}, saison 2026-2027](https://www.fff.fr/article/${article}.html)`;
const HORS_SURFACE = ['Je laisse jouer', 'Coup franc', 'Coup franc et jaune', 'Coup franc et rouge'];
const DANS_LA_SURFACE = ['Je laisse jouer', 'Pénalty', 'Pénalty et jaune', 'Pénalty et rouge', 'Simulation : coup franc indirect et jaune'];
const dabord = (bonne, choix) => [bonne, ...choix.filter((c) => c !== bonne)];
const FFF = (saison, episode) => `FFF, « À vous de juger », saison ${saison}, épisode ${episode}`;
// [groupe, paquet, recto, verso, source]
const LOI = (n, page) => `[Lois du Jeu 2026-2027, Loi ${n}](https://www.theifab.com/fr/laws/latest/${page}/)`;
export const CARTES = [
  ['Le terrain et les joueurs', 'Terrain, buts et ballon', 'Dimensions du but à 11 ?', '**7,32 m entre les poteaux, 2,44 m sous la barre.**\n\nPoteaux et barre : 12 cm au plus.', LOI(1, 'the-field-of-play')],
  ['Le terrain et les joueurs', 'Terrain, buts et ballon', 'À quoi servent le rond central et l\'arc devant la surface ?', '**À montrer 9,15 m.**\n\nLe rond pour le coup d\'envoi, l\'arc pour le pénalty.', LOI(1, 'the-field-of-play')],
  ['Les fautes et le hors-jeu', 'Fautes', 'Imprudent, inconsidéré, violent : quel carton ?', '- **Imprudent :** pas de carton\n- **Inconsidéré :** jaune\n- **Violent :** rouge', LOI(12, 'fouls-and-misconduct')],
  ['Les fautes et le hors-jeu', 'Main', 'Où s\'arrête le bras pour juger une main ?', '**Au bas de l\'aisselle.** L\'épaule ne compte pas.', LOI(12, 'fouls-and-misconduct')],
  ['Les fautes et le hors-jeu', 'Hors-jeu', 'Sur quelles reprises n\'y a-t-il pas de hors-jeu direct ?', '**Coup de pied de but, touche, corner.**', LOI(11, 'offside')],
  ['Les reprises de jeu', 'Coups francs', 'Où doivent être les attaquants quand un mur est formé ?', '**À 1 m au moins d\'un mur de 3 défenseurs ou plus.**', LOI(13, 'free-kicks')],
  ['Les reprises de jeu', 'Pénalty', 'Quelle position du pied est exigée du gardien au moment du tir ?', '**Un pied au moins sur la ligne, au-dessus d\'elle ou derrière.**', LOI(14, 'the-penalty-kick')],
];

export const QUESTIONS = [
  ['Reprises de jeu', 'Une touche entre directement dans le but adverse. Reprise ?', ['Coup de pied de but', 'But', 'Corner', 'Touche à refaire'], 'On ne marque pas directement sur une touche.', 'Lois du Jeu 2026-2027, Loi 15'],
  ['Reprises de jeu', 'Le gardien garde le ballon dans les mains 10 secondes. C\'est la première fois. Décision ?', ['Corner', 'Coup franc indirect', 'Corner et jaune', 'Mise en garde, il relance'], 'La limite est de 8 secondes, dont 5 comptées main levée.', 'Lois du Jeu 2026-2027, Loi 12'],
  ['Hors-jeu', 'Seul le bras de l\'attaquant dépasse l\'avant-dernier défenseur au départ du ballon. Position de hors-jeu ?', ['Non', 'Oui', 'Oui, si le bras est tendu vers l\'avant', 'Oui, s\'il marque ensuite'], 'Les bras et les mains ne comptent pas, jusqu\'au bas de l\'aisselle.', 'Lois du Jeu 2026-2027, Loi 11'],
  ['Hors-jeu', 'L\'attaquant est derrière toute la défense et reçoit directement une touche. Décision ?', ['Je laisse jouer', 'Hors-jeu, coup franc indirect', 'Touche à refaire', 'Touche pour l\'adversaire'], 'Pas de hors-jeu directement sur une touche, un corner ou un 6 mètres.', 'Lois du Jeu 2026-2027, Loi 11'],
  ['Fautes et cartons', 'Dans la surface, un défenseur tire le maillot de l\'attaquant et lui enlève une occasion nette. Décision ?', ['Pénalty et rouge', 'Pénalty et jaune', 'Pénalty sans carton', 'Rouge et coup franc direct'], 'Tirer un maillot n\'est jamais une tentative de jouer le ballon.', 'Lois du Jeu 2026-2027, Loi 12'],
  ['Fautes et cartons', 'Un joueur marque et enlève son maillot. Vous refusez le but pour hors-jeu. Carton ?', ['Jaune quand même', 'Aucun, le but est annulé', 'Mise en garde'], 'Le jaune pour la célébration reste, même si le but est refusé.', 'Lois du Jeu 2026-2027, Loi 12'],
  ['Questions ouvertes', 'Quels sont les 4 critères d\'une occasion nette de but ?', [], '1. Le sens du jeu.\n2. La distance entre la faute et le but.\n3. Le nombre et le placement des défenseurs.\n4. La probabilité de garder ou de récupérer le ballon.', 'Lois du Jeu 2026-2027, Loi 12'],
  ['Vidéos de la FFF', 'Saison 1, épisode 1 : quelle est votre décision ?', ['Pénalty', 'Pénalty et avertissement', 'Pénalty et exclusion'], 'L\'arbitre explique la décision dans la suite de la vidéo.', FFF(1, 1), { video: 'b7X1FnANldo', debut: 7, arret: 20.5 }],
  ['Vidéos de la FFF', 'Saison 2, épisode 18 : quelle est votre décision ?', ['Corner pour l\'équipe jaune', 'Coup franc indirect pour l\'équipe jaune', 'Laisser jouer'], 'L\'arbitre explique la décision dans la suite de la vidéo.', FFF(2, 18), { video: '_v-_21yRaI8', debut: 7, arret: 32.5 }],
  ['Vidéos de la FFF', 'Saison 2, épisode 16 : quelle est votre décision ?', ['Coup franc direct pour l\'équipe bleue et avertissement de la joueuse blanche', 'Laisser jouer', 'Coup franc direct pour l\'équipe bleue et exclusion de la joueuse blanche'], 'L\'arbitre explique la décision dans la suite de la vidéo.', FFF(2, 16), { video: 'b9RKACso6aY', debut: 7, arret: 24.5 }],
  ['Tacles et semelles', 'Lyon - Nice, 70e : que décidez-vous ?', dabord('Coup franc et rouge', HORS_SURFACE), 'Lancé, semelle en avant, il percute l\'adversaire au-dessus de la hanche : faute grossière.', DEBRIEF('J7', '17609-arbitrage-le-debrief-de-la-j7'), { video: '3o7roJRoWjs', debut: 0, arret: 16.3, formation: 1 }],
  ['Duels dans la surface', 'Marseille - Paris SG, 38e : que décidez-vous ?', dabord('Je laisse jouer', DANS_LA_SURFACE), 'Le défenseur dévie le ballon, et l\'attaquant perdait déjà l\'équilibre.', DEBRIEF('J5', '17379-arbitrage-le-debrief-de-la-j5'), { video: 'ULIFWfANBic', debut: 0, arret: 10.3, formation: 1 }],
  ['Fautes sur une occasion', 'Lyon - Marseille, 33e : que décidez-vous ?', dabord('Pénalty et jaune', DANS_LA_SURFACE), 'Occasion nette, mais le défenseur a essayé de jouer le ballon : jaune, pas rouge.', DEBRIEF('J14', '17968-arbitrage-le-debrief-de-la-j14'), { video: '58vNe9Z7cWw', debut: 0, arret: 9.3, formation: 1 }],
];
