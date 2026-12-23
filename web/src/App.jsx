// Dashboard Tempo.
// Téléphone : un écran à la fois, menu Matchs / Débriefs / Progrès / Montre en bas.
// Ordinateur (900 px et plus) : barre en haut, liste à gauche, match ou thème choisi à droite.
// Adresses : #/  #/match/12  #/match/12/modifier  #/nouveau  #/montre
//            #/progres  #/debriefs  #/debriefs/12  #/debriefs/12/grille
//            #/debriefs/themes  #/debriefs/themes/placement
import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import { THEMES } from './regles.js';
import { useRetour } from './retour.js';
import ListeMatchs from './vues/ListeMatchs.jsx';
import VueMatch from './vues/match/VueMatch.jsx';
import Formulaire from './vues/Formulaire.jsx';
import Montre from './vues/Montre.jsx';
import ListeDebriefs from './vues/debriefs/ListeDebriefs.jsx';
import PageTheme from './vues/debriefs/PageTheme.jsx';
import Progres from './vues/progres/Progres.jsx';
import { Chargement, Logo } from './vues/Logo.jsx';

// À l'ouverture, le logo reste affiché le temps d'un tour d'aiguille.
const OUVERTURE_MS = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 900;

// Pages sans liste à côté.
const PAGES_SEULES = ['progres', 'montre'];

function lireAdresse() {
  const morceaux = window.location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (morceaux[0] === 'match' && morceaux[1]) {
    return { page: morceaux[2] === 'modifier' ? 'modifier' : 'match', id: Number(morceaux[1]) };
  }
  if (morceaux[0] === 'debriefs') {
    const parTheme = morceaux[1] === 'themes';
    return { page: 'debriefs', parTheme, theme: parTheme ? morceaux[2] : undefined, onglet: morceaux[2] === 'grille' ? 'Grille' : 'Débrief', id: parTheme ? undefined : Number(morceaux[1]) || undefined };
  }
  if (morceaux[0] === 'nouveau') return { page: 'nouveau' };
  if (PAGES_SEULES.includes(morceaux[0])) return { page: morceaux[0] };
  return { page: 'liste' };
}

function aller(chemin) {
  window.location.hash = chemin;
}

const RUBRIQUES = [
  { cle: 'matchs', nom: 'Matchs', adresse: '#/' },
  { cle: 'debriefs', nom: 'Débriefs', adresse: '#/debriefs' },
  { cle: 'progres', nom: 'Progrès', adresse: '#/progres' },
  { cle: 'montre', nom: 'Montre', adresse: '#/montre' },
];

// Match ouvert d'office sur ordinateur : le prochain, sinon le dernier.
function matchParDefaut(matchs) {
  return matchs?.find((m) => m.aVenir) ?? matchs?.at(-1);
}

const dernierPasse = (matchs) => matchs?.findLast((m) => !m.aVenir);

// Sur ordinateur, le panneau de droite n'est jamais vide : une adresse de liste ouvre un élément.
function adressePrecise(adresse, matchs, grand) {
  if (!grand) return adresse;
  if (adresse.page === 'liste') {
    const m = matchParDefaut(matchs);
    return m ? { page: 'match', id: m.id } : adresse;
  }
  if (adresse.page === 'debriefs') {
    return adresse.parTheme
      ? { ...adresse, theme: adresse.theme ?? THEMES[0].cle }
      : { ...adresse, id: adresse.id ?? dernierPasse(matchs)?.id };
  }
  return adresse;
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
  const [suivi, setSuivi] = useState({ debriefs: [], notes: [], niveaux: {}, conseils: [] });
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
    Promise.all([api.matchs(), api.debriefs()])
      .then(([l, s]) => { setMatchs(l); setSuivi(s); setErreur(null); })
      .catch((e) => setErreur(e.message));
  }, []);
  useEffect(recharger, [recharger]);
  useRetour(recharger);

  if (!ouvert || (!matchs && !erreur)) return <Chargement pleinePage />;

  const { page, id, parTheme, theme, onglet } = adressePrecise(adresse, matchs, grand);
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
    contenu = <VueMatch key={id} id={id} grand={grand} onSupprimer={supprimer} onModifie={recharger} />;
  } else if (page === 'debriefs' && theme) {
    contenu = <PageTheme key={theme} cle={theme} matchs={matchs ?? []} suivi={suivi} grand={grand} onModifie={recharger} />;
  } else if (page === 'debriefs' && id) {
    contenu = <VueMatch key={`debrief-${id}-${onglet}`} id={id} grand={grand} debriefDabord={onglet} onSupprimer={supprimer} onModifie={recharger} />;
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
  } else if (page === 'progres') {
    contenu = <Progres matchs={matchs ?? []} suivi={suivi} grand={grand} onModifie={recharger} />;
  }

  const liste = page === 'debriefs'
    ? <ListeDebriefs matchs={matchs ?? []} erreur={erreur} parTheme={parTheme} selection={theme ?? id} grand={grand} />
    : <ListeMatchs matchs={matchs} erreur={erreur} selection={id} grand={grand} />;
  const rubrique = ['debriefs', ...PAGES_SEULES].includes(page) ? page : 'matchs';
  const menu = RUBRIQUES.map(({ cle, nom, adresse: href }) => (
    <a key={cle} className={`onglet${cle === rubrique ? ' actif' : ''}`} href={href}>{nom}</a>
  ));

  if (grand) {
    return (
      <div className="ordi">
        <header className="barre">
          <Logo taille={32} />
          <span className="marque">Tempo</span>
          {menu}
          <span className="espace" />
          <a className="bouton" href="#/nouveau">Ajouter un match</a>
        </header>
        {PAGES_SEULES.includes(page) ? (
          <main className={`panneau seul${page === 'progres' ? ' large' : ''}`}>{contenu}</main>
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
      <div className="defile">{contenu ?? liste}</div>
      {(!contenu || PAGES_SEULES.includes(page)) && <nav className="menu">{menu}</nav>}
    </div>
  );
}
