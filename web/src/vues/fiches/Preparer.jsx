// Onglet Préparer : ce qu'il faut avant le prochain match. Les heures sont calculées d'après le
// coup d'envoi, la checklist repart de zéro à chaque match.
import { useEffect, useState } from 'react';
import { api } from '../../api.js';
import { lireEtape, useFiches } from '../../fiches.js';
import { CRITERES, dateLongue, heure, nomDom, nomExt } from '../../regles.js';
import Entete from '../Entete.jsx';
import { Chargement } from '../Logo.jsx';
import { Correction } from './Fiche.jsx';
import ListeFiches from './ListeFiches.jsx';

const lignesDe = (fiche) => fiche?.texte.split('\n').map((l) => l.replace(/^-\s+/, '').trim()).filter(Boolean) ?? [];

function ProchainMatch({ m }) {
  if (!m) {
    return (
      <p className="vide">Pas de match à venir. <a className="action" href="#/nouveau">Ajouter un match</a></p>
    );
  }
  return (
    <a className="prochain" href={`#/match/${m.id}`}>
      <strong>{nomDom(m)} - {nomExt(m)}</strong>
      <span>{dateLongue(m.date)}{m.stade && `, ${m.stade}`}</span>
    </a>
  );
}

// Une ligne par critère à travailler : ce qu'il faut essayer, sinon pourquoi.
function EnTete({ priorites }) {
  if (priorites.length === 0) return null;
  return (
    <section>
      <h2>À garder en tête</h2>
      <ul className="en-tete">
        {priorites.map((p) => (
          <li key={p.critere}><strong>{CRITERES.find((c) => c.cle === p.critere).nom}</strong>{p.exercices[0]?.texte ?? p.raison}</li>
        ))}
      </ul>
    </section>
  );
}

// Titre d'une fiche montrée ligne par ligne, et de quoi la corriger.
function Section({ fiche, onCorrige, children }) {
  const [enCorrection, setEnCorrection] = useState(false);
  return (
    <section>
      <div className="titre-section">
        <h2>{fiche.titre}</h2>
        {!enCorrection && <button type="button" className="action" onClick={() => setEnCorrection(true)}>Modifier</button>}
      </div>
      {enCorrection
        ? <Correction fiche={fiche} onFerme={(change) => { setEnCorrection(false); if (change) onCorrige(); }} />
        : children}
    </section>
  );
}

function Checklist({ m, etapes }) {
  const [cochees, setCochees] = useState([]);
  const [erreur, setErreur] = useState(null);
  useEffect(() => {
    if (m) api.preparation(m.id).then(setCochees).catch((e) => setErreur(e.message));
  }, [m]);

  // cochée tout de suite à l'écran, remise comme avant si le serveur ne répond pas
  function cocher(etape, fait) {
    setErreur(null);
    setCochees((avant) => (fait ? [...avant, etape] : avant.filter((e) => e !== etape)));
    api.cocher(m.id, etape, fait).then(setCochees).catch((e) => {
      setErreur(`Pas enregistré : ${e.message}`);
      setCochees((avant) => (fait ? avant.filter((x) => x !== etape) : [...avant, etape]));
    });
  }

  const faites = etapes.filter((e) => cochees.includes(e)).length;
  return (
    <>
      <p className="explication">{m ? `${faites} sur ${etapes.length}` : 'Elle se coche dès qu\'un match est prévu.'}</p>
      {erreur && <p className="erreur">{erreur}</p>}
      <ul className="conseils checklist">
        {etapes.map((etape) => {
          const fait = cochees.includes(etape);
          return (
            <li key={etape}>
              <label className={fait ? 'fait' : ''}>
                <input type="checkbox" checked={fait} disabled={!m} onChange={() => cocher(etape, !fait)} />{etape}
              </label>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Deroule({ etapes, coupEnvoi }) {
  return (
    <dl className="deroule">
      {etapes.map((ligne) => {
        const { quand, quoi } = lireEtape(ligne, coupEnvoi);
        return <div key={ligne}><dt>{quand}</dt><dd>{quoi}</dd></div>;
      })}
    </dl>
  );
}

export default function Preparer({ matchs, grand }) {
  const { fiches, erreur, relire } = useFiches();
  const [priorites, setPriorites] = useState([]);
  useEffect(() => { api.progres().then((p) => setPriorites(p.priorites)).catch(() => {}); }, []);

  const m = matchs.find((x) => x.aVenir) ?? null;
  const siennes = fiches?.filter((f) => f.rubrique === 'avant') ?? [];
  const fiche = (titre) => siennes.find((f) => f.titre === titre);
  const [checklist, deroule] = [fiche('Checklist'), fiche('Le déroulé')];
  const autres = siennes.filter((f) => f !== checklist && f !== deroule);
  return (
    <div className="preparer">
      {grand ? <h1>Avant le match</h1> : <Entete titre="Avant le match" />}
      <ProchainMatch m={m} />
      {erreur && <p className="erreur">Serveur injoignable : {erreur}</p>}
      {!fiches && !erreur && <Chargement />}
      {fiches && (
        <div className={grand ? 'deux-colonnes-egales' : undefined}>
          <div>
            <EnTete priorites={priorites} />
            {checklist && <Section fiche={checklist} onCorrige={relire}><Checklist m={m} etapes={lignesDe(checklist)} /></Section>}
          </div>
          <div>
            {deroule && <Section fiche={deroule} onCorrige={relire}><Deroule etapes={lignesDe(deroule)} coupEnvoi={m && heure(m.date)} /></Section>}
            <ListeFiches groupes={[{ nom: '', fiches: autres.map((f) => ({ fiche: f })) }]} onCorrige={relire} />
          </div>
        </div>
      )}
    </div>
  );
}
