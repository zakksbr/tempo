// Dashboard Tempo.
// Téléphone : un écran à la fois, menu Accueil / Matchs / Préparer / Formation / Progrès en bas.
// Ordinateur (900 px et plus) : barre en haut, liste à gauche, match choisi à droite.
// Adresses : #/  #/matchs  #/match/12  #/match/12/debrief  #/match/12/modifier  #/nouveau
//            #/preparer/physique  #/formation/lois  #/progres  #/themes/placement  #/reglages
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api.js';
import { useRetour } from './retour.js';
import ListeMatchs from './vues/ListeMatchs.jsx';
import VueMatch from './vues/match/VueMatch.jsx';
import Formulaire from './vues/Formulaire.jsx';
import Reglages from './vues/Reglages.jsx';
import Accueil from './vues/accueil/Accueil.jsx';
import Preparer from './vues/fiches/Preparer.jsx';
import Formation from './vues/fiches/Formation.jsx';
import Progres from './vues/progres/Progres.jsx';
import PageTheme from './vues/theme/PageTheme.jsx';
import { Chargement, Logo } from './vues/Logo.jsx';

// À l'ouverture, le logo reste affiché le temps d'un tour d'aiguille.
const OUVERTURE_MS = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 900;

// Pages sans liste à côté.
const PAGES_SEULES = ['accueil', 'preparer', 'formation', 'progres', 'theme', 'reglages'];

function lireAdresse() {
  const morceaux = window.location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (morceaux[0] === 'match' && morceaux[1]) {
    return { page: morceaux[2] === 'modifier' ? 'modifier' : 'match', id: Number(morceaux[1]), debrief: morceaux[2] === 'debrief' };
  }
  if (morceaux[0] === 'themes' && morceaux[1]) return { page: 'theme', theme: morceaux[1] };
  if (morceaux[0] === 'nouveau') return { page: 'nouveau' };
  if (PAGES_SEULES.includes(morceaux[0])) return { page: morceaux[0], partie: morceaux[1] };
  return { page: morceaux[0] === 'matchs' ? 'liste' : 'accueil' };
}

function aller(chemin) {
  window.location.hash = chemin;
}

const RUBRIQUES = [
  { cle: 'accueil', nom: 'Accueil', adresse: '#/' },
  { cle: 'matchs', nom: 'Matchs', adresse: '#/matchs' },
  { cle: 'preparer', nom: 'Préparer', adresse: '#/preparer' },
  { cle: 'formation', nom: 'Formation', adresse: '#/formation/cartes' },
  { cle: 'progres', nom: 'Progrès', adresse: '#/progres' },
];

// Match ouvert d'office sur ordinateur : le prochain, sinon le dernier.
function matchParDefaut(matchs) {
  return matchs?.find((m) => m.aVenir) ?? matchs?.at(-1);
}

// Sur ordinateur, le panneau de droite n'est jamais vide : une adresse de liste ouvre un élément.
function adressePrecise(adresse, matchs, grand) {
  if (!grand || adresse.page !== 'liste') return adresse;
  const m = matchParDefaut(matchs);
  return m ? { page: 'match', id: m.id } : adresse;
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

// `demo` : données inventées. `onQuitter` : déconnexion.
export default function App({ demo, onQuitter }) {
  const [adresse, setAdresse] = useState(lireAdresse);
  const [matchs, setMatchs] = useState(null);
  const [suivi, setSuivi] = useState({ debriefs: [], notes: [], niveaux: {}, conseils: [] });
  const [erreur, setErreur] = useState(null);
  const [ouvert, setOuvert] = useState(OUVERTURE_MS === 0);
  const grand = useGrandEcran();
  const panneau = useRef(null); // ce qui défile sur ordinateur ; sur téléphone, c'est la page

  useEffect(() => {
    const changer = () => setAdresse(lireAdresse());
    window.addEventListener('hashchange', changer);
    return () => window.removeEventListener('hashchange', changer);
  }, []);

  useEffect(() => {
    const minuterie = setTimeout(() => setOuvert(true), OUVERTURE_MS);
    return () => clearTimeout(minuterie);
  }, []);

  // une nouvelle page s'ouvre en haut, pas là où la précédente était défilée
  useEffect(() => {
    window.scrollTo(0, 0);
    panneau.current?.scrollTo(0, 0);
  }, [adresse]);

  const recharger = useCallback(() => {
    Promise.all([api.matchs(), api.debriefs()])
      .then(([l, s]) => { setMatchs(l); setSuivi(s); setErreur(null); })
      .catch((e) => setErreur(e.message));
  }, []);
  useEffect(recharger, [recharger]);
  useRetour(recharger);

  if (!ouvert || (!matchs && !erreur)) return <Chargement pleinePage />;

  const { page, id, theme, debrief, partie } = adressePrecise(adresse, matchs, grand);
  const matchFiche = matchs?.find((m) => m.id === id);

  async function enregistrer(fiche) {
    const m = page === 'modifier' ? await api.modifier(id, fiche) : await api.creer(fiche);
    recharger();
    aller(`/match/${m.id}`);
  }

  async function supprimer(idMatch) {
    await api.supprimer(idMatch);
    recharger();
    aller('/matchs');
  }

  let contenu = null;
  if (page === 'match') {
    contenu = <VueMatch key={`${id}-${debrief}`} id={id} grand={grand} debriefDabord={debrief} onSupprimer={supprimer} onModifie={recharger} />;
  } else if (page === 'theme') {
    contenu = <PageTheme key={theme} cle={theme} matchs={matchs ?? []} suivi={suivi} grand={grand} onModifie={recharger} />;
  } else if (page === 'modifier' || page === 'nouveau') {
    contenu = (
      <Formulaire
        key={`${page}-${matchFiche?.id ?? ''}`} // le formulaire se remplit à son ouverture : il attend le match
        initial={page === 'modifier' ? matchFiche : null}
        attente={page === 'modifier' && !matchFiche}
        grand={grand}
        onEnregistrer={enregistrer}
        onAnnuler={() => aller(page === 'modifier' ? `/match/${id}` : '/matchs')}
      />
    );
  } else if (page === 'accueil') {
    contenu = <Accueil grand={grand} />;
  } else if (page === 'reglages') {
    contenu = <Reglages grand={grand} demo={demo} onQuitter={onQuitter} />;
  } else if (page === 'preparer') {
    contenu = <Preparer partie={partie} matchs={matchs ?? []} grand={grand} />;
  } else if (page === 'formation') {
    contenu = <Formation partie={partie} grand={grand} />;
  } else if (page === 'progres') {
    contenu = <Progres matchs={matchs ?? []} suivi={suivi} grand={grand} onModifie={recharger} />;
  }

  const liste = <ListeMatchs matchs={matchs} erreur={erreur} selection={id} grand={grand} />;
  const rubrique = page === 'reglages' ? null : page === 'theme' ? 'progres' : RUBRIQUES.find((r) => r.cle === page)?.cle ?? 'matchs';
  const menu = RUBRIQUES.map(({ cle, nom, adresse: href }) => (
    <a key={cle} className={`onglet${cle === rubrique ? ' actif' : ''}`} href={href}>{nom}</a>
  ));

  const bandeau = demo && (
    <p className="bandeau-demo">Démo, données inventées. <button type="button" className="action" onClick={onQuitter}>Quitter</button></p>
  );

  if (grand) {
    return (
      <div className="ordi">
        {bandeau}
        <header className="barre">
          <Logo taille={32} />
          <span className="marque">Tempo</span>
          {menu}
          <span className="espace" />
          <a className={`onglet${page === 'reglages' ? ' actif' : ''}`} href="#/reglages">Réglages</a>
          <a className="bouton" href="#/nouveau">Ajouter un match</a>
        </header>
        {PAGES_SEULES.includes(page) ? (
          <main ref={panneau} className={`panneau seul${page === 'reglages' ? '' : ' large'}`}>{contenu}</main>
        ) : (
          <div className="corps">
            <aside className="cote">{liste}</aside>
            <main ref={panneau} className="panneau">{contenu ?? <p className="vide">Ajoutez votre premier match.</p>}</main>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="tel">
      <div className="defile">{bandeau}{contenu ?? liste}</div>
      {(!contenu || RUBRIQUES.some((r) => r.cle === page)) && <nav className="menu">{menu}</nav>}
    </div>
  );
}
