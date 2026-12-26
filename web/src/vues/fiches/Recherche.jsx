// Recherche dans toute la formation : cartes, fautes, lois, placements et phrases.
import { useEffect, useState } from 'react';
import { api } from '../../api.js';
import { chercher } from '../../fiches.js';
import { estCarte } from '../../quiz.js';
import ListeFiches from './ListeFiches.jsx';

const DEBUT = 8; // résultats montrés d'abord, par partie
const PARTIES = [['formation', 'Fautes'], ['loi', 'Lois'], ['placement', 'Placements'], ['phrase', 'Phrases']];

const enFiche = (carte) => ({ id: `carte-${carte.id}`, titre: carte.question, texte: carte.explication, source: carte.source });

function Partie({ nom, trouvees, demande, onCorrige }) {
  const [toutes, setToutes] = useState(false);
  if (trouvees.length === 0) return null;
  return (
    <>
      <ListeFiches groupes={[{ nom: `${nom} (${trouvees.length})`, fiches: toutes ? trouvees : trouvees.slice(0, DEBUT) }]} demande={demande} onCorrige={onCorrige} />
      {!toutes && trouvees.length > DEBUT && <p className="suite"><button type="button" className="action" onClick={() => setToutes(true)}>Voir les {trouvees.length - DEBUT} autres</button></p>}
    </>
  );
}

export default function Recherche({ demande, fiches, onCorrige }) {
  const [cartes, setCartes] = useState(null);
  const [erreur, setErreur] = useState(null);
  useEffect(() => { api.quiz().then((l) => setCartes(l.filter(estCarte).map(enFiche))).catch((e) => setErreur(e.message)); }, []);
  if (!fiches || (!cartes && !erreur)) return null;
  const parties = [
    { nom: 'Cartes', trouvees: chercher(cartes ?? [], demande) },
    ...PARTIES.map(([rubrique, nom]) => ({ nom, trouvees: chercher(fiches.filter((f) => f.rubrique === rubrique), demande) })),
  ];
  return (
    <div className="fiches" role="region" aria-label="Résultats">
      {erreur && <p className="erreur">Cartes non lues : {erreur}</p>}
      {parties.every((p) => p.trouvees.length === 0) && <p className="vide">Rien sur « {demande} ». Essayez un seul mot.</p>}
      {parties.map((p) => <Partie key={`${p.nom}-${demande}`} nom={p.nom} trouvees={p.trouvees} demande={demande} onCorrige={onCorrige} />)}
    </div>
  );
}
