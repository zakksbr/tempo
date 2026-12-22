// Ce qu'il faut travailler au prochain match : trois thèmes au plus, pourquoi, et un
// exercice déjà noté par l'arbitre. Coché, il passe dans les exercices intégrés.
import { useState } from 'react';
import { api } from '../../api.js';
import { THEMES } from '../../regles.js';

function Exercice({ exercices, onIntegre }) {
  const [rang, setRang] = useState(0);
  const [erreur, setErreur] = useState(null);
  const exercice = exercices[rang % exercices.length];

  function integrer() {
    api.modifierConseil(exercice.id, { fait: true }).then(onIntegre).catch((e) => setErreur(e.message));
  }

  return (
    <div className="exercice">
      <p><strong>À essayer :</strong> {exercice.texte}</p>
      <div>
        <button type="button" className="action fort" onClick={integrer}>C'est acquis</button>
        {exercices.length > 1 && <button type="button" className="action" onClick={() => setRang(rang + 1)}>Un autre exercice</button>}
      </div>
      {erreur && <p className="erreur">{erreur}</p>}
    </div>
  );
}

export default function Priorites({ priorites, onIntegre }) {
  return (
    <section>
      <h2>À travailler au prochain match</h2>
      {priorites.length === 0 && <p className="vide">Aucun thème ne ressort. Il faut au moins trois débriefs avec une évaluation.</p>}
      {priorites.map(({ theme, raisons, exercices }) => (
        <article key={theme} className="priorite">
          <h3><a href={`#/debriefs/themes/${theme}`}>{THEMES.find((t) => t.cle === theme).nom}</a></h3>
          <p className="raisons">{raisons.join(' ')}</p>
          {exercices.length > 0
            ? <Exercice key={exercices[0].id} exercices={exercices} onIntegre={onIntegre} />
            : <a className="action" href={`#/debriefs/themes/${theme}`}>Noter un exercice</a>}
        </article>
      ))}
    </section>
  );
}
