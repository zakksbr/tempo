// Fiche du match, ce qui s'y est passé en chiffres, rapports, export et suppression.
import { api } from '../../api.js';
import { CATEGORIES, COMPETITIONS, ROLES, joursAvant, nomDom, nomExt } from '../../regles.js';
import Lignes from '../Lignes.jsx';
import Rapports from '../redaction/Rapports.jsx';

const euros = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });

function lignesPeriodes(donnees) {
  return donnees.periodes.map((p) => [
    `Arrêts, ${p.libelle}`,
    p.arrets != null && [p.arrets, p.ta != null ? `temps additionnel +${p.ta}` : null].filter(Boolean).join(', '),
  ]).filter(([, valeur]) => valeur);
}

export default function Resume({ m, donnees, timeline, onSupprimer }) {
  function supprimer() {
    const perte = donnees ? ' La timeline, les données et les notes seront effacées définitivement.' : '';
    if (window.confirm(`Supprimer ${nomDom(m)} - ${nomExt(m)} ?${perte}`)) onSupprimer(m.id);
  }

  return (
    <div className="resume">
      <Lignes lignes={[
        ['Stade', m.stade],
        ['Compétition', m.epreuve || COMPETITIONS[m.competition]],
        ['En cas d\'égalité', m.epreuve && m.competition > 0 && COMPETITIONS[m.competition].replace('Coupe, ', '')],
        ['Catégorie', CATEGORIES[m.categorie]],
        ['Durée', `2 × ${m.duree} min`],
        ['Carton blanc', joursAvant(m.date) >= 0 && (m.carton_blanc ? 'Autorisé' : 'Non autorisé')],
        ['Rôle', ROLES[m.role]],
        ...(donnees ? [
          ['Tirs au but', donnees.tirsAuBut && donnees.tirsAuBut.join(' - ')],
          ['Cartons', donnees.cartons],
          ['Changements', donnees.remplacements],
          ...lignesPeriodes(donnees),
        ] : []),
        ['Indemnité', m.indemnite != null ? euros.format(m.indemnite) : null],
      ]} />
      {m.notes && (
        <section>
          <h2>Avant le match</h2>
          <p className="prose">{m.notes}</p>
        </section>
      )}
      {(timeline || joursAvant(m.date) < 0) && <Rapports m={m} timeline={timeline ?? []} />}
      <div className="bas-de-fiche">
        {donnees && <a className="action" href={api.lienExport(m.id)}>Exporter</a>}
        <button type="button" className="action danger" onClick={supprimer}>Supprimer le match</button>
      </div>
    </div>
  );
}
