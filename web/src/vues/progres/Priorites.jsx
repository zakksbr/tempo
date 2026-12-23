// Ce qu'il faut travailler au prochain match : trois critères de la grille au plus, pourquoi, et un
// exercice déjà noté par l'arbitre. Coché, il passe dans les exercices intégrés.
import { useState } from 'react';
import { api } from '../../api.js';
import { CRITERES } from '../../regles.js';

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
      {priorites.length === 0 && <p className="vide">Aucun critère ne ressort. Il faut au moins trois matchs notés dans la grille.</p>}
      {priorites.map(({ critere, theme, raison, exercices }) => (
        <article key={critere} className="priorite">
          <h3><a href={`#/debriefs/themes/${theme}`}>{CRITERES.find((c) => c.cle === critere).nom}</a></h3>
          <p className="raisons">{raison}</p>
          {exercices.length > 0
            ? <Exercice key={exercices[0].id} exercices={exercices} onIntegre={onIntegre} />
            : <a className="action" href={`#/debriefs/themes/${theme}`}>Noter un exercice</a>}
        </article>
      ))}
    </section>
  );
}
