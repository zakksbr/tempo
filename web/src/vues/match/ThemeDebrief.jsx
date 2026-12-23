// Un thème du débrief d'un match : lu d'un coup d'œil, ouvert pour être rempli.
import { useId, useState } from 'react';
import { api } from '../../api.js';
import { useEnregistrement } from '../../enregistrement.js';
import EtatEnregistrement from '../EtatEnregistrement.jsx';
import Paragraphes from '../Paragraphes.jsx';
import ZoneTexte from '../ZoneTexte.jsx';

const VIDE = { constat: '', a_travailler: '' };

export default function ThemeDebrief({ matchId, theme, debrief, onChange, onEnregistre }) {
  const [ouvert, setOuvert] = useState(false);
  const id = useId();
  const d = debrief ?? VIDE;
  const { noter, etat, reessayer } = useEnregistrement(async (valeur) => {
    await api.noterDebrief(matchId, theme.cle, valeur);
    onEnregistre();
  });

  function changer(changement) {
    const suivant = { ...VIDE, ...d, ...changement };
    onChange({ ...suivant, theme: theme.cle });
    noter(suivant);
  }

  return (
    <section className="theme">
      <h3>
        <button type="button" aria-expanded={ouvert} aria-controls={id} onClick={() => setOuvert(!ouvert)}>
          <span>{theme.nom}</span>
          {!d.constat && !d.a_travailler && !ouvert && <span className="precision">à remplir</span>}
        </button>
      </h3>
      <div id={id}>
        {ouvert ? (
          <>
            <label htmlFor={`${id}-constat`}>Constat</label>
            <ZoneTexte id={`${id}-constat`} rows={3} maxLength={5000} valeur={d.constat} onChange={(constat) => changer({ constat })}
              placeholder="Ce qui s'est passé, avec la minute" />
            <label htmlFor={`${id}-travail`}>À travailler</label>
            <ZoneTexte id={`${id}-travail`} rows={2} maxLength={2000} valeur={d.a_travailler} onChange={(a_travailler) => changer({ a_travailler })}
              placeholder="Ce que je change au prochain match" />
          </>
        ) : (
          <>
            <Paragraphes texte={d.constat} />
            {d.a_travailler && <p className="a-travailler">À travailler : {d.a_travailler}</p>}
          </>
        )}
      </div>
      {(ouvert || etat.echec) && <EtatEnregistrement etat={etat} reessayer={reessayer} />}
    </section>
  );
}
