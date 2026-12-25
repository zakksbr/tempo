// Onglet Formation : les fautes à juger, les lois du jeu et leur recherche, le quiz, les placements,
// les phrases prêtes.
import { useState } from 'react';
import { chercher, useFiches } from '../../fiches.js';
import Entete from '../Entete.jsx';
import { Chargement } from '../Logo.jsx';
import Fautes from '../quiz/Fautes.jsx';
import Quiz from '../quiz/Quiz.jsx';
import ListeFiches, { parGroupe } from './ListeFiches.jsx';

const PAGES = [
  { cle: 'fautes', nom: 'Fautes' },
  { cle: 'lois', nom: 'Lois', rubrique: 'loi', recherche: 'Main, blessé, carton blanc' },
  { cle: 'quiz', nom: 'Quiz' },
  { cle: 'placements', nom: 'Placements', rubrique: 'placement' },
  { cle: 'phrases', nom: 'Phrases', rubrique: 'phrase', recherche: 'Banc, main, capitaine' },
];

function Page({ page, fiches, relire }) {
  const [demande, setDemande] = useState('');
  const siennes = fiches.filter((f) => f.rubrique === page.rubrique);
  const cherche = demande.trim().length > 1;
  const trouvees = cherche ? chercher(siennes, demande) : [];
  if (siennes.length === 0) return <p className="vide">Rien ici pour l'instant.</p>;
  return (
    <div className={`fiches ${page.rubrique}`}>
      {page.recherche && (
        <input type="search" className="recherche" value={demande} onChange={(e) => setDemande(e.target.value)}
          aria-label={`Chercher dans ${page.nom}`} placeholder={page.recherche} enterKeyHint="search" />
      )}
      {cherche && trouvees.length === 0 && <p className="vide">Rien sur « {demande.trim()} ». Essayez un seul mot.</p>}
      <ListeFiches groupes={cherche ? [{ nom: '', fiches: trouvees }] : parGroupe(siennes)} demande={demande} onCorrige={relire} />
    </div>
  );
}

export default function Formation({ partie, grand }) {
  const { fiches, erreur, relire } = useFiches();
  const page = PAGES.find((p) => p.cle === partie) ?? PAGES[0];
  return (
    <div className="formation">
      {grand ? <h1>Formation</h1> : <Entete titre="Formation" />}
      <nav className="segments" aria-label="Formation">
        {PAGES.map((p) => <a key={p.cle} className={p === page ? 'actif' : ''} href={`#/formation/${p.cle}`} aria-current={p === page ? 'page' : undefined}>{p.nom}</a>)}
      </nav>
      {page.cle === 'fautes' && <Fautes />}
      {page.cle === 'quiz' && <Quiz />}
      {page.rubrique && erreur && <p className="erreur">Serveur injoignable : {erreur}</p>}
      {page.rubrique && !fiches && !erreur && <Chargement />}
      {page.rubrique && fiches && <Page key={page.cle} page={page} fiches={fiches} relire={relire} />}
    </div>
  );
}
