// Dashboard Tempo.
// Téléphone : un écran à la fois, onglets Matchs / Montre en bas.
// Ordinateur (900 px et plus) : barre en haut, liste des matchs à gauche, match choisi à droite.
// Adresses : #/  #/match/12  #/match/12/modifier  #/nouveau  #/montre
import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import ListeMatchs from './vues/ListeMatchs.jsx';
import VueMatch from './vues/match/VueMatch.jsx';
import Formulaire from './vues/Formulaire.jsx';
import Montre from './vues/Montre.jsx';
import { Chargement, Logo } from './vues/Logo.jsx';

// À l'ouverture, le logo reste affiché le temps d'un tour d'aiguille.
const OUVERTURE_MS = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 900;

function lireAdresse() {
  const morceaux = window.location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (morceaux[0] === 'match' && morceaux[1]) {
    return { page: morceaux[2] === 'modifier' ? 'modifier' : 'match', id: Number(morceaux[1]) };
  }
  if (morceaux[0] === 'nouveau') return { page: 'nouveau' };
  if (morceaux[0] === 'montre') return { page: 'montre' };
  return { page: 'liste' };
}

function aller(chemin) {
  window.location.hash = chemin;
}

// Match ouvert d'office sur ordinateur : le prochain, sinon le dernier.
function matchParDefaut(matchs) {
  return matchs?.find((m) => m.aVenir) ?? matchs?.at(-1);
}

function useGrandEcran() {
  const requete = '(min-width: 900px)';
  const [grand, setGrand] = useState(() => window.matchMedia(requete).matches);
  useEffect(() => {
    const m = window.matchMedia(requete);
    const changer = () => setGrand(m.matches);
    m.addEventListener('change', changer);
    return () => m.removeEventListener('change', changer);
  }, []);
  return grand;
}

export default function App() {
  const [adresse, setAdresse] = useState(lireAdresse);
  const [matchs, setMatchs] = useState(null);
  const [erreur, setErreur] = useState(null);
  const [ouvert, setOuvert] = useState(OUVERTURE_MS === 0);
  const grand = useGrandEcran();

  useEffect(() => {
    const changer = () => setAdresse(lireAdresse());
    window.addEventListener('hashchange', changer);
    return () => window.removeEventListener('hashchange', changer);
  }, []);

  useEffect(() => {
    const minuterie = setTimeout(() => setOuvert(true), OUVERTURE_MS);
    return () => clearTimeout(minuterie);
  }, []);

  const recharger = useCallback(() => {
    api.matchs().then((l) => { setMatchs(l); setErreur(null); }).catch((e) => setErreur(e.message));
  }, []);
  useEffect(recharger, [recharger]);

  if (!ouvert || (!matchs && !erreur)) return <Chargement pleinePage />;

  const parDefaut = grand && adresse.page === 'liste' ? matchParDefaut(matchs) : null;
  const { page, id } = parDefaut ? { page: 'match', id: parDefaut.id } : adresse;
  const matchFiche = matchs?.find((m) => m.id === id);

  async function enregistrer(fiche) {
    const m = page === 'modifier' ? await api.modifier(id, fiche) : await api.creer(fiche);
    recharger();
    aller(`/match/${m.id}`);
  }

  async function supprimer(idMatch) {
    await api.supprimer(idMatch);
    recharger();
    aller('/');
  }

  let contenu = null;
  if (page === 'match') {
    contenu = <VueMatch key={id} id={id} grand={grand} onSupprimer={supprimer} />;
  } else if (page === 'modifier' || page === 'nouveau') {
    contenu = (
      <Formulaire
        key={`${page}-${id ?? ''}`}
        initial={page === 'modifier' ? matchFiche : null}
        attente={page === 'modifier' && !matchFiche}
        grand={grand}
        onEnregistrer={enregistrer}
        onAnnuler={() => aller(page === 'modifier' ? `/match/${id}` : '/')}
      />
    );
  } else if (page === 'montre') {
    contenu = <Montre grand={grand} />;
  }

  const liste = (
    <ListeMatchs matchs={matchs} erreur={erreur} selection={id} grand={grand} />
  );
  const ongletMontre = page === 'montre';

  if (grand) {
    return (
      <div className="ordi">
        <header className="barre">
          <Logo taille={32} />
          <span className="marque">Tempo</span>
          <a className={`onglet${ongletMontre ? '' : ' actif'}`} href="#/">Matchs</a>
          <a className={`onglet${ongletMontre ? ' actif' : ''}`} href="#/montre">Montre</a>
          <span className="espace" />
          <a className="bouton" href="#/nouveau">Ajouter un match</a>
        </header>
        {ongletMontre ? (
          <main className="panneau seul">{contenu}</main>
        ) : (
          <div className="corps">
            <aside className="cote">{liste}</aside>
            <main className="panneau">{contenu ?? <p className="vide">Ajoutez votre premier match.</p>}</main>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="tel">
      <div className="defile">{page === 'liste' ? liste : contenu}</div>
      {(page === 'liste' || page === 'montre') && (
        <nav className="menu">
          <a className={ongletMontre ? '' : 'actif'} href="#/">Matchs</a>
          <a className={ongletMontre ? 'actif' : ''} href="#/montre">Montre</a>
        </nav>
      )}
    </div>
  );
}
