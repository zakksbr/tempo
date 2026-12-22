// Correction de la timeline depuis le dashboard : ajouter, corriger, supprimer un événement.
//
//   POST   /api/matchs/:id/evenements              nouvel événement
//   PUT    /api/matchs/:id/evenements/:evenement   événement corrigé
//   DELETE /api/matchs/:id/evenements/:evenement   événement supprimé
//   DELETE /api/matchs/:id/evenements              retour à la timeline d'origine
//
// Chaque appel renvoie le match complet. Le compte rendu de la montre n'est jamais
// modifié : le journal corrigé est gardé à côté (colonne `journal_corrige`).
import { validerEvenement } from './regles.js';

// Journal affiché, corrigé ou non, avec un identifiant stable par événement.
export function journalDe(contenu, corrige) {
  return (corrige ?? contenu.journal ?? []).map((e, i) => ({ ...e, id: e.id ?? i + 1 }));
}

// "45+2" -> instant approché (milieu de la minute) dans la bonne période, ou null
// si cette minute n'existe pas dans le match.
export function instantDe(minute, periodes) {
  const [base, ajoutees] = minute.split('+').map(Number);
  const finDe = (p) => p.depart + p.duree;
  const p = ajoutees == null
    ? periodes.find((x) => base <= finDe(x))
    : periodes.find((x) => base === finDe(x));
  if (!p) return null;
  const instant = p.debut + (base + (ajoutees ?? 0) - p.depart) * 60 - 30;
  return p.fin == null ? instant : Math.min(instant, p.fin);
}

export function routesEvenements(app, db, { lireMatch, compteRenduDe, detailDe }) {
  const enregistrer = db.prepare('UPDATE comptes_rendus SET journal_corrige = ? WHERE id = ?');

  // Retrouve le compte rendu, laisse `corriger(journal, contenu)` renvoyer le nouveau
  // journal (ou { statut, erreur }), l'enregistre et renvoie le match à jour.
  const route = (corriger) => (req, res) => {
    const m = lireMatch(Number(req.params.id));
    const cr = m && compteRenduDe(m.id);
    if (!cr) return res.status(404).json({ erreur: 'pas de timeline pour ce match' });
    const journal = corriger(req, cr.contenu);
    if (journal?.erreur) return res.status(journal.statut).json({ erreur: journal.erreur });
    enregistrer.run(journal && JSON.stringify(journal), cr.ligne.id);
    res.json(detailDe(m));
  };

  const INCONNU = { statut: 404, erreur: 'cet événement n\'existe plus, rechargez la page' };
  const refus = (erreur) => ({ statut: 400, erreur });

  // Un événement dont la minute change perd l'instant exact relevé par la montre (`saisi`).
  function lire(corps, contenu, ancien) {
    const { evenement, erreurs } = validerEvenement({ ...corps, type: ancien?.type ?? corps?.type });
    if (erreurs) return refus(erreurs.join(', '));
    if (ancien?.min === evenement.min) return { ...ancien, ...evenement };
    const ts = instantDe(evenement.min, contenu.periodes ?? []);
    if (ts == null) return refus(`minute ${evenement.min} : hors du match. Le temps additionnel se note 45+2 ou 90+3`);
    return { ...ancien, ...evenement, ts, saisi: true };
  }

  app.post('/api/matchs/:id/evenements', route((req, contenu) => {
    const nouveau = lire(req.body, contenu);
    if (nouveau.erreur) return nouveau;
    const id = Math.max(0, ...contenu.journal.map((e) => e.id)) + 1;
    return [...contenu.journal, { ...nouveau, id }];
  }));

  app.put('/api/matchs/:id/evenements/:evenement', route((req, contenu) => {
    const ancien = contenu.journal.find((e) => e.id === Number(req.params.evenement));
    if (!ancien || ancien.type === 'tab') return INCONNU;
    const corrige = lire(req.body, contenu, ancien);
    return corrige.erreur ? corrige : contenu.journal.map((e) => (e === ancien ? corrige : e));
  }));

  app.delete('/api/matchs/:id/evenements/:evenement', route((req, contenu) => {
    const id = Number(req.params.evenement);
    const garde = contenu.journal.filter((e) => e.id !== id || e.type === 'tab');
    return garde.length === contenu.journal.length ? INCONNU : garde;
  }));

  app.delete('/api/matchs/:id/evenements', route(() => null));
}
