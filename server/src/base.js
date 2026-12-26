// Base SQLite du serveur (module node:sqlite intégré à Node.js, sans dépendance).
// Tables : les matchs saisis dans le dashboard, les comptes rendus envoyés par la
// montre, les débriefs et les conseils par thème, les notes de la grille, les
// échanges avec Claude, les rapports et ce que Qwen retient, les fiches,
// le quiz, les échéances, l'accès, le journal des échanges avec la montre.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS matchs (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  date         TEXT    NOT NULL,              -- "2026-12-20T15:00", heure de Paris
  stade        TEXT    NOT NULL DEFAULT '',
  equipe_dom   TEXT    NOT NULL,              -- abréviation affichée sur la montre
  equipe_ext   TEXT    NOT NULL,
  nom_dom      TEXT    NOT NULL DEFAULT '',   -- nom complet, dashboard seulement
  nom_ext      TEXT    NOT NULL DEFAULT '',
  couleur_dom  INTEGER NOT NULL DEFAULT 0,    -- index dans PALETTE (regles.js)
  couleur_ext  INTEGER NOT NULL DEFAULT 4,
  competition  INTEGER NOT NULL DEFAULT 0,    -- 0 championnat, 1 coupe avec prolongations, 2 coupe avec t.a.b.
  categorie    INTEGER NOT NULL DEFAULT 1,    -- 0 U15 et moins, 1 U17, 2 U19, 3 seniors
  duree        INTEGER NOT NULL DEFAULT 45,   -- minutes par période
  carton_blanc INTEGER NOT NULL DEFAULT 1,
  role         INTEGER NOT NULL DEFAULT 0,    -- 0 central, 1 assistant
  notes        TEXT    NOT NULL DEFAULT '',   -- avant le match : numéro, consignes
  bilan        TEXT    NOT NULL DEFAULT '',   -- après le match : notes libres
  ressenti     INTEGER,                       -- 1 (très dur) à 5 (très bien), NULL si pas noté
  epreuve      TEXT    NOT NULL DEFAULT '',   -- "Départemental 1, poule A, J7"
  score_dom    INTEGER,                       -- score saisi à la main, NULL : celui de la timeline
  score_ext    INTEGER,
  indemnite    REAL,                          -- euros, kilomètres compris
  cree_le      TEXT    NOT NULL,
  modifie_le   TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS comptes_rendus (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  match_id INTEGER NOT NULL REFERENCES matchs(id) ON DELETE CASCADE,
  cle      TEXT    NOT NULL UNIQUE,           -- début du match + équipes : un renvoi ne crée pas de doublon
  recu_le  TEXT    NOT NULL,
  contenu  TEXT    NOT NULL,                  -- JSON envoyé par la montre, jamais modifié
  journal_corrige TEXT                        -- JSON, événements corrigés dans le dashboard, NULL sinon
);

CREATE INDEX IF NOT EXISTS comptes_rendus_par_match ON comptes_rendus (match_id);

CREATE TABLE IF NOT EXISTS traces (
  match_id INTEGER PRIMARY KEY REFERENCES matchs(id) ON DELETE CASCADE,
  nom      TEXT NOT NULL DEFAULT '',          -- nom du fichier Garmin
  recu_le  TEXT NOT NULL,
  points   TEXT NOT NULL,                     -- JSON, voir gps.js
  tours    TEXT NOT NULL,
  periodes TEXT NOT NULL DEFAULT 'null',      -- vraies heures de jeu, si corrigées
  terrain  TEXT NOT NULL DEFAULT 'null'       -- position du terrain, si corrigée
);

CREATE TABLE IF NOT EXISTS debriefs (
  match_id     INTEGER NOT NULL REFERENCES matchs(id) ON DELETE CASCADE,
  theme        TEXT    NOT NULL,              -- clé de THEMES (regles.js)
  evaluation   INTEGER,                       -- ancienne échelle à trois niveaux, remplacée par la table notes
  constat      TEXT    NOT NULL DEFAULT '',
  a_travailler TEXT    NOT NULL DEFAULT '',
  modifie_le   TEXT    NOT NULL,
  PRIMARY KEY (match_id, theme)
);

CREATE TABLE IF NOT EXISTS notes (
  match_id   INTEGER NOT NULL REFERENCES matchs(id) ON DELETE CASCADE,
  critere    TEXT    NOT NULL,                -- clé de CRITERES (regles.js), grille JAD
  niveau     INTEGER NOT NULL,                -- 1 MS, 2 PA, 3 QA, 4 PF
  auteur     TEXT    NOT NULL,                -- 'arbitre', 'observateur' ou 'propose'
  raison     TEXT    NOT NULL DEFAULT '',     -- ce qui justifie la note
  modifie_le TEXT    NOT NULL,
  PRIMARY KEY (match_id, critere)
);

CREATE TABLE IF NOT EXISTS conseils (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  theme   TEXT    NOT NULL,
  type    TEXT    NOT NULL,                   -- 'conseil', 'exercice' (à cocher) ou 'constat' (hors match)
  texte   TEXT    NOT NULL,
  fait    INTEGER NOT NULL DEFAULT 0,         -- exercice intégré
  cree_le TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS redactions (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  match_id INTEGER REFERENCES matchs(id) ON DELETE CASCADE, -- NULL : bilan de la saison
  type     TEXT NOT NULL,                     -- 'debrief', 'rapport' ou 'bilan'
  demande  TEXT NOT NULL,                     -- JSON : consignes et texte envoyés à Qwen
  etat     TEXT NOT NULL DEFAULT 'attente',   -- 'attente', 'en_cours', 'pret', 'echec'
  resultat TEXT NOT NULL DEFAULT 'null',      -- JSON, brouillon à relire
  erreur   TEXT,
  cree_le  TEXT NOT NULL,
  debut_le TEXT,
  fini_le  TEXT
);

CREATE TABLE IF NOT EXISTS exemples (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  note         TEXT    NOT NULL,              -- mots de l'arbitre
  theme        TEXT    NOT NULL,
  constat      TEXT    NOT NULL,              -- texte qu'il a validé
  a_travailler TEXT    NOT NULL DEFAULT '',
  corrige      INTEGER NOT NULL DEFAULT 0,    -- 1 : le brouillon de Qwen avait été corrigé
  cree_le      TEXT    NOT NULL,
  UNIQUE (note, theme)
);

CREATE TABLE IF NOT EXISTS enseignements (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  theme   TEXT,                               -- thème concerné, NULL si général
  texte   TEXT    NOT NULL UNIQUE,            -- conclusion d'une discussion avec Claude, validée par l'arbitre
  cree_le TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS echanges_claude (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  sujet        TEXT NOT NULL,                 -- 'saison' ou 'match-12'
  match_id     INTEGER REFERENCES matchs(id) ON DELETE CASCADE,
  question     TEXT NOT NULL,
  demande      TEXT NOT NULL,                 -- JSON : ce qui part chez Claude, et chez Qwen en secours
  etat         TEXT NOT NULL DEFAULT 'attente', -- 'attente', 'en_cours', 'pret', 'echec'
  reponse      TEXT NOT NULL DEFAULT '',
  propositions TEXT NOT NULL DEFAULT '[]',    -- JSON : exercice et conclusion à garder ou non
  erreur       TEXT,
  cree_le      TEXT NOT NULL,
  debut_le     TEXT,
  fini_le      TEXT
);

CREATE TABLE IF NOT EXISTS fiches (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  rubrique   TEXT    NOT NULL,                -- 'avant', 'formation', 'physique', 'placement', 'phrase', 'loi' ou 'conseil'
  groupe     TEXT    NOT NULL,
  titre      TEXT    NOT NULL,
  texte      TEXT    NOT NULL,                -- Markdown
  schema     TEXT    NOT NULL DEFAULT '',     -- SVG
  ordre      INTEGER NOT NULL DEFAULT 0,
  corrige_le TEXT,                            -- NULL : texte de la reprise, pas retouché
  UNIQUE (rubrique, groupe, titre)
);

CREATE TABLE IF NOT EXISTS preparation (
  match_id INTEGER NOT NULL REFERENCES matchs(id) ON DELETE CASCADE,
  etape    TEXT    NOT NULL,                  -- ligne de la checklist cochée
  PRIMARY KEY (match_id, etape)
);

CREATE TABLE IF NOT EXISTS echeances (
  id    INTEGER PRIMARY KEY AUTOINCREMENT,
  date  TEXT NOT NULL,                        -- "2027-01-10"
  titre TEXT NOT NULL,
  UNIQUE (date, titre)
);

CREATE TABLE IF NOT EXISTS compte (
  id        INTEGER PRIMARY KEY CHECK (id = 1), -- un seul arbitre par serveur
  nom       TEXT NOT NULL,                    -- prénom affiché à l'accueil
  sel       TEXT NOT NULL,
  empreinte TEXT NOT NULL                     -- scrypt du mot de passe, jamais le mot de passe
);

CREATE TABLE IF NOT EXISTS sessions (
  empreinte TEXT PRIMARY KEY,                 -- SHA-256 du jeton, jamais le jeton
  cree_le   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS questions (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  theme       TEXT    NOT NULL,
  question    TEXT    NOT NULL UNIQUE,
  choix       TEXT    NOT NULL,               -- JSON : le premier est le bon, [] pour une question ouverte
  explication TEXT    NOT NULL,
  source      TEXT    NOT NULL,
  ordre       INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS reponses_quiz (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  juste       INTEGER NOT NULL,
  le          TEXT    NOT NULL
);
CREATE INDEX IF NOT EXISTS reponses_par_question ON reponses_quiz (question_id);

CREATE TABLE IF NOT EXISTS echanges (
  id     INTEGER PRIMARY KEY AUTOINCREMENT,
  date   TEXT NOT NULL,
  type   TEXT NOT NULL,                       -- 'matchs' (téléchargement) ou 'compte_rendu' (envoi)
  detail TEXT NOT NULL DEFAULT ''
);
`;

// Colonnes ajoutées après la première version : une base existante les reçoit
// à l'ouverture, ses données sont conservées.
const COLONNES_AJOUTEES = {
  matchs: {
    nom_dom: "TEXT NOT NULL DEFAULT ''",
    nom_ext: "TEXT NOT NULL DEFAULT ''",
    bilan: "TEXT NOT NULL DEFAULT ''",
    ressenti: 'INTEGER',
    epreuve: "TEXT NOT NULL DEFAULT ''",
    score_dom: 'INTEGER',
    score_ext: 'INTEGER',
    indemnite: 'REAL',
  },
  comptes_rendus: { journal_corrige: 'TEXT' },
  // action filmée : numéro YouTube, début de l'action et seconde où la question se pose
  // `formation` : 1 pour une faute à juger, rangée par geste dans `theme`
  // `groupe` : rayon d'une carte de révision, dont `theme` est le paquet ; vide pour une question de quiz
  questions: {
    video: "TEXT NOT NULL DEFAULT ''", debut: 'REAL NOT NULL DEFAULT 0', arret: 'REAL NOT NULL DEFAULT 0', formation: 'INTEGER NOT NULL DEFAULT 0',
    groupe: "TEXT NOT NULL DEFAULT ''",
  },
  reponses_quiz: { choisi: "TEXT NOT NULL DEFAULT ''" }, // réponse donnée : dit si la faute a été manquée ou sifflée à tort
  // 'claude' ou 'qwen' : à qui la demande est confiée, et qui a répondu
  redactions: { choix: 'TEXT', par: 'TEXT' },
  echanges_claude: {
    choix: 'TEXT',
    par: 'TEXT',
    debrief: "TEXT NOT NULL DEFAULT ''",        // débrief du match, réécrit en entier à chaque échange
    valide: 'INTEGER NOT NULL DEFAULT 0',       // 1 : l'arbitre l'a validé, Qwen peut l'apprendre
  },
};

function ajouterColonnes(db) {
  for (const [table, colonnes] of Object.entries(COLONNES_AJOUTEES)) {
    const presentes = db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
    for (const [nom, type] of Object.entries(colonnes)) {
      if (!presentes.includes(nom)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${nom} ${type}`);
    }
  }
}

// Première version de `redactions` : un match était obligatoire. SQLite ne sait pas
// lever cette contrainte, la table est recréée avec son contenu.
function rendreLeMatchFacultatif(db) {
  const matchId = db.prepare('PRAGMA table_info(redactions)').all().find((c) => c.name === 'match_id');
  if (matchId.notnull === 0) return;
  const colonnes = 'id, match_id, type, demande, etat, resultat, erreur, cree_le, debut_le, fini_le';
  db.exec(`BEGIN;
    ALTER TABLE redactions RENAME TO redactions_v1;
    ${SCHEMA}
    INSERT INTO redactions (${colonnes}) SELECT ${colonnes} FROM redactions_v1;
    DROP TABLE redactions_v1;
    COMMIT;`);
}

export function ouvrirBase(chemin) {
  if (chemin !== ':memory:') {
    mkdirSync(dirname(chemin), { recursive: true });
  }
  const db = new DatabaseSync(chemin);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA);
  rendreLeMatchFacultatif(db);
  ajouterColonnes(db);
  return db;
}
