// Un thème par ligne, avec son bilan. Le toucher lance une série sur ce thème.
import { accord } from '../../nombres.js';
import { composer, parTheme } from '../../quiz.js';

// `mot` et `juste` : ce qui est compté. `choisir(questions)` : la série tirée d'un thème.
export default function Themes({ titre, mot, juste = 'juste', questions, onCommencer, choisir = composer }) {
  return (
    <section className="niveau">
      <h2>{titre}</h2>
      <ul>
        {parTheme(questions).map((t) => (
          <li key={t.nom}>
            <button type="button" onClick={() => onCommencer(choisir(t.questions))}>
              <span>{t.nom}</span><span className="compte">{t.vues ? `${accord(t.justes, juste)} sur ${t.questions.length}` : accord(t.questions.length, mot)}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
