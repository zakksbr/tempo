// Un match : fiche s'il est à venir, timeline et données s'il est terminé
// (maquettes 11.2 et 12.1).
import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { CATEGORIES, COMPETITIONS, PALETTE, ROLES, dateLongue } from '../regles.js';
import Equipe from './Equipe.jsx';

function Icone({ ligne }) {
  if (ligne.type === 'carton') {
    const fond = { J: '#F2C94C', R: '#EB5757', B: '#FFFFFF' }[ligne.couleur];
    return <span className="carton" style={{ background: fond }} />;
  }
  const textes = { but: 'BUT', remplacement: 'CHGT', blessure: 'BLES.', fin: 'FIN', tab: 'TAB' };
  return <span className={`mot ${ligne.type}`}>{textes[ligne.type]}</span>;
}

// "2 · Comportement antisportif" : numéro en évidence, précision dessous.
function Texte({ texte }) {
  const [principal, ...reste] = texte.split(' · ');
  return (
    <span className="texte">
      <span className="principal">{principal}</span>
      {reste.length > 0 && <span className="secondaire">{reste.join(' · ')}</span>}
    </span>
  );
}

// Frise du match : un trait vertical continu, l'équipe à domicile à gauche,
// l'équipe à l'extérieur à droite, les fins de période en travers.
function Timeline({ lignes, m }) {
  if (lignes.length === 0) return <p className="vide">Aucun événement.</p>;
  return (
    <div className="frise">
      <div className="frise-tete">
        <span className="gauche"><span className="carre" style={{ background: PALETTE[m.couleur_dom] }} />{m.equipe_dom}</span>
        <span />
        <span className="droite">{m.equipe_ext}<span className="carre" style={{ background: PALETTE[m.couleur_ext] }} /></span>
      </div>
      {lignes.map((l, i) => {
        if (l.type === 'fin' || l.type === 'tab') {
          return (
            <div key={i} className="frise-fin">
              <span className="gauche minute">{l.min}</span>
              <span />
              <span className="droite">{l.texte}</span>
            </div>
          );
        }
        const contenu = [
          <span key="m" className="minute">{l.min}</span>,
          <span key="i" className="icone"><Icone ligne={l} /></span>,
          <Texte key="t" texte={l.detail ?? l.texte} />,
        ];
        return (
          <div key={i} className="frise-ev">
            <span className="gauche">{l.eq === 0 ? contenu.slice().reverse() : null}</span>
            <span />
            <span className="droite">{l.eq === 1 ? contenu : null}</span>
          </div>
        );
      })}
    </div>
  );
}

function Donnees({ d }) {
  const lignes = [];
  for (const p of d.periodes) {
    const valeur = [p.arrets != null ? `arrêts ${p.arrets}` : null, p.ta != null ? `+${p.ta}` : null].filter(Boolean).join(' · ');
    if (valeur) lignes.push([p.libelle, valeur]);
  }
  if (d.distance != null) lignes.push(['Distance', `${(d.distance / 1000).toFixed(2).replace('.', ',')} km`]);
  if (d.fcMoyenne != null) lignes.push(['Fréquence cardiaque', `moy. ${d.fcMoyenne}${d.fcMax != null ? ` · max ${d.fcMax}` : ''}`]);
  if (d.tirsAuBut) lignes.push(['Tirs au but', `${d.tirsAuBut[0]}-${d.tirsAuBut[1]}`]);
  lignes.push(['Cartons', String(d.cartons)]);
  lignes.push(['Changements', String(d.remplacements)]);
  lignes.push(['Sprints (18 km/h et plus)', String(d.sprints)]);
  if (d.sprints > 0) {
    lignes.push(['Vitesse max en sprint', `${d.vitesseMax} km/h`]);
    lignes.push(['Distance en sprint', `${d.distanceSprints} m`]);
  }
  return (
    <div>
      {lignes.map(([cle, valeur]) => (
        <div key={cle} className="champ"><span>{cle}</span><span className="valeur">{valeur}</span></div>
      ))}
    </div>
  );
}

function Fiche({ m, onSupprimer }) {
  const champs = [
    ['Compétition', COMPETITIONS[m.competition]],
    ['Catégorie', CATEGORIES[m.categorie]],
    ['Durée', `2 × ${m.duree} min`],
    ['Carton blanc', m.carton_blanc ? 'Autorisé' : 'Non autorisé'],
    ['Rôle', ROLES[m.role]],
  ];
  if (m.stade) champs.push(['Stade', m.stade]);
  return (
    <div>
      {champs.map(([cle, valeur]) => (
        <div key={cle} className="champ"><span>{cle}</span><span className="valeur">{valeur}</span></div>
      ))}
      {m.notes && <div className="notes"><span className="cle">Notes</span><p>{m.notes}</p></div>}
      <button type="button" className="danger" onClick={() => {
        if (window.confirm(`Supprimer ${m.nom_dom || m.equipe_dom} - ${m.nom_ext || m.equipe_ext} ?`)) onSupprimer(m.id);
      }}>Supprimer le match</button>
    </div>
  );
}

export default function VueMatch({ id, grand, onSupprimer }) {
  const [detail, setDetail] = useState(null);
  const [erreur, setErreur] = useState(null);
  const [onglet, setOnglet] = useState('timeline');

  useEffect(() => {
    api.match(id).then(setDetail).catch((e) => setErreur(e.message));
  }, [id]);

  if (erreur) return <p className="erreur">{erreur}</p>;
  if (!detail) return <p className="vide">Chargement…</p>;
  const { match: m, compteRendu: cr } = detail;

  const entete = (
    <div className="entete-match">
      <span className="detail">{dateLongue(m.date)} · {CATEGORIES[m.categorie]}</span>
      <div className="affiche">
        <span className="equipes grandes">
          <Equipe nom={m.nom_dom} abreviation={m.equipe_dom} couleur={m.couleur_dom} />
          <Equipe nom={m.nom_ext} abreviation={m.equipe_ext} couleur={m.couleur_ext} />
        </span>
        {cr && <span className="score-grand">{cr.score[0]}-{cr.score[1]}</span>}
      </div>
    </div>
  );

  const actions = (
    <span className="actions">
      {cr && <a className="action" href={api.lienExport(m.id)}>Exporter</a>}
      <a className="action" href={`#/match/${m.id}/modifier`}>Modifier</a>
    </span>
  );

  return (
    <div className="vue-match">
      <div className="nav">
        {grand ? <span /> : <a className="action" href="#/">Matchs</a>}
        {actions}
      </div>
      {entete}
      {!cr && <Fiche m={m} onSupprimer={onSupprimer} />}
      {cr && grand && (
        <div className="colonnes">
          <section className="large"><h2 className="section">Timeline</h2><Timeline lignes={cr.timeline} m={m} /></section>
          <section><h2 className="section">Données</h2><Donnees d={cr.donnees} /></section>
        </div>
      )}
      {cr && !grand && (
        <>
          <div className="segments">
            <button type="button" className={onglet === 'timeline' ? 'actif' : ''} onClick={() => setOnglet('timeline')}>Timeline</button>
            <button type="button" className={onglet === 'donnees' ? 'actif' : ''} onClick={() => setOnglet('donnees')}>Données</button>
          </div>
          {onglet === 'timeline' ? <Timeline lignes={cr.timeline} m={m} /> : <Donnees d={cr.donnees} />}
        </>
      )}
    </div>
  );
}
