// Onglet Formation : les cartes de révision, les fautes à juger, les lois du jeu, le quiz, les
// placements, les phrases prêtes, et une recherche dans le tout.
import { useState } from 'react';
import { useFiches } from '../../fiches.js';
import Cartes from '../cartes/Cartes.jsx';
import Entete from '../Entete.jsx';
import { Chargement } from '../Logo.jsx';
import Fautes from '../quiz/Fautes.jsx';
import Quiz from '../quiz/Quiz.jsx';
import ListeFiches, { parGroupe } from './ListeFiches.jsx';
import Recherche from './Recherche.jsx';

const PAGES = [
  { cle: 'cartes', nom: 'Cartes' },
  { cle: 'fautes', nom: 'Fautes' },
  { cle: 'lois', nom: 'Lois', rubrique: 'loi' },
  { cle: 'quiz', nom: 'Quiz' },
  { cle: 'placements', nom: 'Placements', rubrique: 'placement' },
  { cle: 'phrases', nom: 'Phrases', rubrique: 'phrase' },
];

function Page({ page, fiches, relire }) {
  const siennes = fiches.filter((f) => f.rubrique === page.rubrique);
  if (siennes.length === 0) return <p className="vide">Rien ici pour l'instant.</p>;
  return <div className={`fiches ${page.rubrique}`}><ListeFiches groupes={parGroupe(siennes)} onCorrige={relire} /></div>;
}

export default function Formation({ partie, grand }) {
  const { fiches, erreur, relire } = useFiches();
  const [saisie, setSaisie] = useState('');
  const page = PAGES.find((p) => p.cle === partie) ?? PAGES[0];
  const demande = saisie.trim();
  const cherche = demande.length > 1;
  return (
    <div className="formation">
      {grand ? <h1>Formation</h1> : <Entete titre="Formation" />}
      <input type="search" className="recherche" value={saisie} onChange={(e) => setSaisie(e.target.value)}
        aria-label="Chercher dans la formation" placeholder="Chercher : main, blessé, capitaine" enterKeyHint="search" />
      <nav className="segments" aria-label="Formation">
        {PAGES.map((p) => (
          <a key={p.cle} className={p === page && !cherche ? 'actif' : ''} href={`#/formation/${p.cle}`} onClick={() => setSaisie('')}
            aria-current={p === page && !cherche ? 'page' : undefined}>{p.nom}</a>
        ))}
      </nav>
      {(page.rubrique || cherche) && erreur && <p className="erreur">Serveur injoignable : {erreur}</p>}
      {cherche && <Recherche demande={demande} fiches={fiches} onCorrige={relire} />}
      {/* gardée pendant une recherche : la série en cours continue ensuite */}
      <div hidden={cherche}>
        {page.cle === 'cartes' && <Cartes />}
        {page.cle === 'fautes' && <Fautes />}
        {page.cle === 'quiz' && <Quiz />}
        {page.rubrique && !fiches && !erreur && <Chargement />}
        {page.rubrique && fiches && <Page key={page.cle} page={page} fiches={fiches} relire={relire} />}
      </div>
    </div>
  );
}
