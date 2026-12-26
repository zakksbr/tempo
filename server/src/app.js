// API REST de Tempo et service du dashboard React (web/dist).
//
//   Dashboard
//   GET    /api/matchs                    liste des matchs (à venir et terminés)
//   GET    /api/matchs/:id                fiche, et timeline si la montre l'a envoyée
//   POST   /api/matchs                    nouveau match
//   PUT    /api/matchs/:id                modification
//   PUT    /api/matchs/:id/bilan          notes d'après-match et ressenti
//   DELETE /api/matchs/:id                suppression, compte rendu compris
//   GET    /api/matchs/:id/export         compte rendu en Markdown (?format=json pour le JSON brut)
//   GET    /api/montre                    état de la montre : derniers échanges
//   Débriefs et conseils par thème : voir debriefs.js
//   Correction de la timeline : voir evenements.js
//   Fichier Garmin, heatmap et sprints : voir physique.js
//   Critères à travailler : voir progres.js
//   Débrief et questions, par Claude ou Qwen : voir discussions.js ; rapports : voir rapports.js
//   Ce que Qwen retient : voir memoire.js
//   Avant-match, placements, phrases et lois du jeu : voir fiches.js
//   Quiz : voir quiz.js ; accueil et échéances : voir accueil.js
//   Connexion et démonstration : voir acces.js
//
//   Montre (via l'appli Garmin Connect de l'iPhone)
//   GET    /api/montre/matchs             matchs à venir, format compact
//   POST   /api/montre/comptes-rendus     compte rendu d'un match terminé
import express from 'express';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { validerBilan, validerCompteRendu, validerMatch, indexCouleur, dureeParDefaut } from './regles.js';
import { aujourdhui, horodatage, libelles, versLocal } from './dates.js';
import { debriefsDuMatch, notesDuMatch, routesDebriefs } from './debriefs.js';
import { routesDiscussions } from './discussions.js';
import { adresseInconnue, repondreErreur } from './erreurs.js';
import { journalDe, routesEvenements } from './evenements.js';
import { routesFiches } from './fiches.js';
import { routesQuiz } from './quiz.js';
import { routesAccueil } from './accueil.js';
import { routesMemoire } from './memoire.js';
import { routesPhysique } from './physique.js';
import { routesProgres } from './progres.js';
import { routesRapports } from './rapports.js';
import { creerRelais } from './relais.js';
import { routesSauvegardes } from './sauvegarde.js';
import { construireTimeline, donnees, enMarkdown, score } from './timeline.js';

// 'a_faire', 'a_valider' (une note, un texte ou un changement attend l'arbitre) ou 'fait'
function etatDuDebrief(auteurs, enAttente) {
  if (enAttente || auteurs.some((n) => n.auteur === 'propose')) return 'a_valider';
  return auteurs.length > 0 ? 'fait' : 'a_faire';
}

export function creerApp(db, { dossierWeb, claude = null, qwen = null, sauvegardes = null } = {}) {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  const lireMatch = db.prepare('SELECT * FROM matchs WHERE id = ?');
  const lireCompteRendu = db.prepare('SELECT * FROM comptes_rendus WHERE match_id = ? ORDER BY id DESC LIMIT 1');
  const noterEchange = db.prepare('INSERT INTO echanges (date, type, detail) VALUES (?, ?, ?)');

  function versApi(m) {
    return { ...m, carton_blanc: m.carton_blanc === 1 };
  }

  function compteRenduDe(id) {
    const ligne = lireCompteRendu.get(id);
    if (!ligne) return null;
    const contenu = JSON.parse(ligne.contenu);
    return { ligne, contenu: { ...contenu, journal: journalDe(contenu, JSON.parse(ligne.journal_corrige)) } };
  }

  // Score saisi à la main s'il y en a un, sinon celui des buts de la timeline.
  function scoreDe(m, cr) {
    if (m.score_dom != null) return [m.score_dom, m.score_ext];
    return cr ? score(cr.contenu) : null;
  }

  // Fiche, débriefs, score et timeline : tout ce qu'affiche la page d'un match.
  function detailDe(m) {
    const cr = compteRenduDe(m.id);
    return {
      match: versApi(m),
      debriefs: debriefsDuMatch(db, m.id),
      notes: notesDuMatch(db, m.id),
      score: scoreDe(m, cr),
      compteRendu: cr && {
        recuLe: cr.ligne.recu_le,
        corrige: cr.ligne.journal_corrige != null,
        timeline: construireTimeline(cr.contenu, scoreDe(m, cr)),
        donnees: donnees(cr.contenu),
      },
    };
  }

  // ---- Dashboard ----

  app.get('/api/matchs', (req, res) => {
    const matchs = db.prepare('SELECT * FROM matchs ORDER BY date ASC').all();
    const auteurs = Map.groupBy(db.prepare('SELECT DISTINCT match_id, auteur FROM notes').all(), (n) => n.match_id);
    const enAttente = new Set(db.prepare("SELECT match_id FROM echanges_claude WHERE debrief <> '' AND valide = 0").all().map((e) => e.match_id));
    const auj = aujourdhui();
    res.json(matchs.map((m) => {
      const cr = compteRenduDe(m.id);
      const aVenir = cr == null && m.date.slice(0, 10) >= auj;
      return {
        ...versApi(m),
        debrief: aVenir || m.role === 1 ? null : etatDuDebrief(auteurs.get(m.id) ?? [], enAttente.has(m.id)),
        termine: cr != null,
        aVenir,
        score: scoreDe(m, cr),
      };
    }));
  });

  app.get('/api/matchs/:id', (req, res) => {
    const m = lireMatch.get(Number(req.params.id));
    if (!m) return res.status(404).json({ erreur: 'match introuvable' });
    res.json(detailDe(m));
  });

  app.post('/api/matchs', (req, res) => {
    const { match, erreurs } = validerMatch(req.body);
    if (erreurs) return res.status(400).json({ erreurs });
    const maintenant = horodatage();
    const r = db.prepare(`INSERT INTO matchs (date, stade, equipe_dom, equipe_ext, nom_dom, nom_ext, couleur_dom, couleur_ext,
        competition, categorie, duree, carton_blanc, role, notes, epreuve, score_dom, score_ext, indemnite, cree_le, modifie_le)
      VALUES (:date, :stade, :equipe_dom, :equipe_ext, :nom_dom, :nom_ext, :couleur_dom, :couleur_ext,
        :competition, :categorie, :duree, :carton_blanc, :role, :notes, :epreuve, :score_dom, :score_ext, :indemnite, :cree_le, :modifie_le)`)
      .run({ ...match, cree_le: maintenant, modifie_le: maintenant });
    res.status(201).json(versApi(lireMatch.get(Number(r.lastInsertRowid))));
  });

  app.put('/api/matchs/:id', (req, res) => {
    const id = Number(req.params.id);
    const actuel = lireMatch.get(id);
    if (!actuel) return res.status(404).json({ erreur: 'match introuvable' });
    // champs facultatifs absents de la requête : gardés
    const { nom_dom, nom_ext, epreuve, score_dom, score_ext, indemnite } = actuel;
    const { match, erreurs } = validerMatch({ nom_dom, nom_ext, epreuve, score_dom, score_ext, indemnite, ...req.body });
    if (erreurs) return res.status(400).json({ erreurs });
    db.prepare(`UPDATE matchs SET date = :date, stade = :stade, equipe_dom = :equipe_dom, equipe_ext = :equipe_ext,
        nom_dom = :nom_dom, nom_ext = :nom_ext, couleur_dom = :couleur_dom, couleur_ext = :couleur_ext, competition = :competition, categorie = :categorie,
        duree = :duree, carton_blanc = :carton_blanc, role = :role, notes = :notes,
        epreuve = :epreuve, score_dom = :score_dom, score_ext = :score_ext, indemnite = :indemnite, modifie_le = :modifie_le
      WHERE id = :id`).run({ ...match, modifie_le: horodatage(), id });
    res.json(versApi(lireMatch.get(id)));
  });

  app.put('/api/matchs/:id/bilan', (req, res) => {
    const id = Number(req.params.id);
    const actuel = lireMatch.get(id);
    if (!actuel) return res.status(404).json({ erreur: 'match introuvable' });
    const { bilan, erreurs } = validerBilan({ bilan: actuel.bilan, ressenti: actuel.ressenti, ...req.body });
    if (erreurs) return res.status(400).json({ erreurs });
    db.prepare('UPDATE matchs SET bilan = :bilan, ressenti = :ressenti, modifie_le = :modifie_le WHERE id = :id')
      .run({ ...bilan, modifie_le: horodatage(), id });
    res.json(versApi(lireMatch.get(id)));
  });

  app.delete('/api/matchs/:id', (req, res) => {
    db.prepare('DELETE FROM matchs WHERE id = ?').run(Number(req.params.id));
    res.status(204).end();
  });

  app.get('/api/matchs/:id/export', (req, res) => {
    const m = lireMatch.get(Number(req.params.id));
    if (!m) return res.status(404).json({ erreur: 'match introuvable' });
    const cr = compteRenduDe(m.id);
    if (!cr) return res.status(404).json({ erreur: 'pas encore de compte rendu pour ce match' });
    if (req.query.format === 'json') {
      return res.json({ match: versApi(m), compteRendu: cr.contenu });
    }
    // attachment() écrit aussi les noms hors de l'alphabet latin, comme « ŒUF »
    res.attachment(`${m.date.slice(0, 10)}-${m.equipe_dom}-${m.equipe_ext}.md`.toLowerCase())
      .type('text/markdown; charset=utf-8')
      .send(enMarkdown(m, cr.contenu, construireTimeline(cr.contenu, scoreDe(m, cr)), scoreDe(m, cr), { debriefs: debriefsDuMatch(db, m.id), notes: notesDuMatch(db, m.id) }));
  });

  const debriefs = routesDebriefs(app, db);
  routesEvenements(app, db, { lireMatch: (id) => lireMatch.get(id), compteRenduDe, detailDe });
  const physiqueDe = routesPhysique(app, db, compteRenduDe);
  const services = { relais: creerRelais({ claude, qwen }), lireMatch: (id) => lireMatch.get(id), detailDe, physiqueDe };
  const memoire = routesMemoire(app, db);
  const prioritesDuMoment = routesProgres(app, db, memoire);
  routesDiscussions(app, db, { ...services, debriefs, memoire, prioritesDuMoment });
  routesRapports(app, db, services);
  routesFiches(app, db, services);
  routesQuiz(app, db);
  routesAccueil(app, db, { versApi });
  routesSauvegardes(app, sauvegardes);

  app.get('/api/montre', (req, res) => {
    const dernier = (type) => db.prepare('SELECT * FROM echanges WHERE type = ? ORDER BY id DESC LIMIT 1').get(type) ?? null;
    const telechargement = dernier('matchs');
    res.json({
      derniereSynchro: telechargement?.date ?? null,
      matchsCharges: telechargement ? JSON.parse(telechargement.detail) : [],
      dernierCompteRendu: dernier('compte_rendu')?.date ?? null,
      comptesRendus: db.prepare("SELECT COUNT(*) AS n FROM echanges WHERE type = 'compte_rendu'").get().n,
    });
  });

  // ---- Montre ----

  // Matchs à venir (à partir d'aujourd'hui), au format compact lu par la montre.
  // Réponse : un objet (la montre attend un dictionnaire JSON).
  app.get('/api/montre/matchs', (req, res) => {
    const matchs = db.prepare(`SELECT m.* FROM matchs m
      WHERE substr(m.date, 1, 10) >= ? AND NOT EXISTS (SELECT 1 FROM comptes_rendus c WHERE c.match_id = m.id)
      ORDER BY m.date ASC LIMIT 20`).all(aujourdhui());
    const compacts = matchs.map((m) => ({
      id: m.id, ...libelles(m.date), stade: m.stade,
      dom: m.equipe_dom, ext: m.equipe_ext, cdom: m.couleur_dom, cext: m.couleur_ext,
      comp: m.competition, cat: m.categorie, duree: m.duree, blanc: m.carton_blanc === 1, role: m.role,
    }));
    noterEchange.run(horodatage(), 'matchs', JSON.stringify(compacts.map((m) => m.id)));
    res.json({ matchs: compacts });
  });

  // Compte rendu d'un match terminé. Rattaché au match du dashboard s'il en vient,
  // sinon (match créé sur la montre) un match est créé à partir du compte rendu.
  // Un renvoi du même compte rendu ne crée pas de doublon.
  app.post('/api/montre/comptes-rendus', (req, res) => {
    const cr = req.body;
    if (!validerCompteRendu(cr)) return res.status(400).json({ erreur: 'compte rendu incomplet' });
    const cle = `${cr.debut}-${cr.equipes.join('-')}`;
    const existant = db.prepare('SELECT match_id FROM comptes_rendus WHERE cle = ?').get(cle);
    if (existant) {
      return res.json({ id: existant.match_id, deja: true });
    }
    let matchId = Number.isInteger(cr.matchId) && lireMatch.get(cr.matchId) ? cr.matchId : null;
    if (matchId == null) {
      const categorie = Number.isInteger(cr.categorie) ? cr.categorie : 1;
      const maintenant = horodatage();
      const r = db.prepare(`INSERT INTO matchs (date, stade, notes, equipe_dom, equipe_ext, couleur_dom, couleur_ext,
          competition, categorie, duree, carton_blanc, role, cree_le, modifie_le)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
        versLocal(cr.debut), String(cr.stade ?? '').slice(0, 80), String(cr.notes ?? '').slice(0, 500),
        String(cr.equipes[0]).slice(0, 12), String(cr.equipes[1]).slice(0, 12),
        indexCouleur(cr.couleurs?.[0]), indexCouleur(cr.couleurs?.[1]),
        Number.isInteger(cr.competition) ? cr.competition : 0, categorie,
        Number.isInteger(cr.duree) ? cr.duree : dureeParDefaut(categorie),
        cr.cartonBlanc === false ? 0 : 1, cr.role === 1 ? 1 : 0, maintenant, maintenant);
      matchId = Number(r.lastInsertRowid);
    }
    db.prepare('INSERT INTO comptes_rendus (match_id, cle, recu_le, contenu) VALUES (?, ?, ?, ?)')
      .run(matchId, cle, horodatage(), JSON.stringify(cr));
    // un match saisi après coup (import) n'est pas un échange avec la montre
    if (!cr.reconstitue) noterEchange.run(horodatage(), 'compte_rendu', String(matchId));
    res.status(201).json({ id: matchId });
  });

  app.use('/api', adresseInconnue);

  // ---- Dashboard React (web/dist), routes inconnues renvoyées vers index.html ----
  if (dossierWeb && existsSync(join(dossierWeb, 'index.html'))) {
    // le nom de ces fichiers change avec leur contenu : le navigateur peut les garder
    app.use('/assets', express.static(join(dossierWeb, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false }));
    app.use(express.static(dossierWeb));
    app.get(/.*/, (req, res) => res.sendFile(join(dossierWeb, 'index.html')));
  }

  app.use(repondreErreur);

  return app;
}
