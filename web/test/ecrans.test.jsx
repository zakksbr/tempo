// Écrans, avec un faux serveur : ce qu'on voit, ce qui est envoyé, et ce qui se passe quand ça rate.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MATCH, TIMELINE, simuler } from './serveur.js';

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  window.scrollTo = () => {};
  Element.prototype.scrollTo = () => {}; // absents de jsdom
  window.location.hash = '';
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); vi.resetModules(); });

const ouvrir = async (hash) => {
  window.location.hash = hash;
  window.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} }); // sans animation d'ouverture, disposition d'ordinateur
  const { default: App } = await import('../src/App.jsx');
  return render(<App onQuitter={() => {}} />);
};
const detail = (reste = {}) => ({ match: MATCH, debriefs: [], notes: [], score: [1, 0], compteRendu: { corrige: false, timeline: TIMELINE, donnees: { periodes: [], cartons: 1, remplacements: 0 } }, ...reste });

const carte = (id, reste) => ({
  id, groupe: 'Les fautes', theme: 'Main', question: `Carte ${id}`, choix: [], explication: 'Au bas de l\'aisselle.', source: '[Loi 12](https://a.fr/loi)', video: '', debut: 0, arret: 0, formation: false, juste: null, le: null, choisi: '', ...reste,
});

describe('formulaire d\'un match', () => {
  test('serveur absent à l\'ouverture, puis de retour : la fiche se remplit, elle n\'écrase pas le match', async () => {
    const s = simuler({ 'GET /api/matchs': new Error('réseau'), 'PUT /api/matchs/12': (f) => ({ ...f, id: 12 }) });
    await ouvrir('#/match/12/modifier');
    await screen.findAllByText(/pas de réponse, vérifiez Tailscale/);
    s.table['GET /api/matchs'] = [MATCH];
    act(() => { window.dispatchEvent(new Event('focus')); });
    expect((await screen.findByLabelText('Stade')).value).toBe('Bel-Air');
    fireEvent.change(screen.getByLabelText('Stade'), { target: { value: 'Le Parc' } });
    fireEvent.click(screen.getByText('Enregistrer'));
    await waitFor(() => expect(s.envoyees('PUT /api/matchs/12')).toHaveLength(1));
    expect(s.envoyees('PUT /api/matchs/12')[0]).toMatchObject({ stade: 'Le Parc', equipe_dom: 'LIL', categorie: 2, carton_blanc: false, indemnite: 42.5 });
  });

  test('catégorie U15 : la durée passe à 40 minutes ; un refus s\'affiche et la saisie reste', async () => {
    simuler({ 'POST /api/matchs': new Error('équipe domicile : abréviation de 1 à 6 caractères') });
    await ouvrir('#/nouveau');
    fireEvent.change(await screen.findByLabelText('Catégorie'), { target: { value: '0' } });
    expect(screen.getByLabelText('Minutes par période').value).toBe('40');
    fireEvent.change(screen.getAllByLabelText('Abréviation')[0], { target: { value: 'lil' } });
    fireEvent.submit(screen.getByText('Enregistrer').closest('form'));
    await screen.findByText(/abréviation de 1 à 6/);
    expect(screen.getAllByLabelText('Abréviation')[0].value).toBe('LIL');
    expect(screen.getByText('Enregistrer').disabled).toBe(false);
  });
});

describe('page d\'un match', () => {
  test('timeline : corriger un carton envoie la minute, le motif et l\'équipe', async () => {
    const s = simuler({ 'GET /api/matchs': [MATCH], 'GET /api/matchs/12': detail(), 'GET /api/matchs/12/physique': new Error('indisponible'), 'PUT /api/matchs/12/evenements/2': detail() });
    await ouvrir('#/match/12');
    fireEvent.click(await screen.findByText('Faute grossière'));
    expect(screen.getByLabelText('Minute').value).toBe('45');
    expect(screen.getByLabelText('Temps additionnel').value).toBe('2');
    fireEvent.change(screen.getByLabelText('Numéro'), { target: { value: '6' } });
    fireEvent.click(screen.getByText('Enregistrer'));
    await waitFor(() => expect(s.envoyees('PUT /api/matchs/12/evenements/2')).toEqual([{ type: 'carton', eq: 1, num: '6', entrant: '', c: 'R', motif: 'E4', min: '45+2' }]));
  });

  test('timeline : l\'équipe est exigée, une couleur changée efface le motif', async () => {
    const { default: SaisieEvenement } = await import('../src/vues/match/SaisieEvenement.jsx');
    const envoyer = vi.fn(async () => {});
    render(<SaisieEvenement ligne={null} equipes={['LIL', 'ROC']} onEnregistrer={envoyer} onFermer={() => {}} />);
    fireEvent.click(screen.getByText('Carton'));
    fireEvent.change(screen.getByLabelText('Motif'), { target: { value: 'A6' } });
    fireEvent.click(screen.getByText('Rouge'));
    expect(screen.getByLabelText('Motif').value).toBe('');
    fireEvent.change(screen.getByLabelText('Minute'), { target: { value: '60' } });
    fireEvent.submit(screen.getByText('Enregistrer').closest('form'));
    screen.getByText('Choisissez l\'équipe');
    expect(envoyer).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('ROC'));
    fireEvent.submit(screen.getByText('Enregistrer').closest('form'));
    await waitFor(() => expect(envoyer).toHaveBeenCalledWith({ type: 'carton', eq: 1, num: '', entrant: '', c: 'R', motif: '', min: '60' }));
  });

  test('score saisi à la main : ce qui manque à la timeline est dit', async () => {
    const { default: Timeline } = await import('../src/vues/match/Timeline.jsx');
    render(<Timeline m={MATCH} score={[3, 0]} compteRendu={{ timeline: TIMELINE, corrige: false }} onModifie={() => {}} />);
    screen.getByText('Score final 3 - 0 : il manque 2 buts de Entente des Lilas dans la timeline.');
  });

  test('match illisible, puis de retour : l\'erreur disparaît', async () => {
    const s = simuler({ 'GET /api/matchs': [MATCH], 'GET /api/matchs/12': new Error('réseau') });
    await ouvrir('#/match/12');
    await screen.findByText('pas de réponse, vérifiez Tailscale');
    s.table['GET /api/matchs/12'] = detail();
    s.table['GET /api/matchs/12/physique'] = new Error('indisponible');
    act(() => { window.dispatchEvent(new Event('focus')); });
    await screen.findByText('Ajouter un événement');
    expect(screen.queryByText('pas de réponse, vérifiez Tailscale')).toBeNull();
  });
});

describe('enregistrement sans bouton', () => {
  async function monter(envoyer) {
    const { useEnregistrement } = await import('../src/enregistrement.js');
    let outils;
    function Essai() { outils = useEnregistrement(envoyer); return <p>{outils.etat.texte}</p>; }
    const vue = render(<Essai />);
    return { ...vue, noter: (v) => act(() => outils.noter(v)), reessayer: () => act(async () => { outils.reessayer(); }) };
  }
  const passer = (ms) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

  test('seule la dernière frappe part, un texte vidé aussi', async () => {
    vi.useFakeTimers();
    const envoyer = vi.fn(async () => {});
    const { noter } = await monter(envoyer);
    noter('a'); noter('ab'); noter('abc');
    await passer(799);
    expect(envoyer).not.toHaveBeenCalled();
    await passer(1);
    expect(envoyer.mock.calls).toEqual([['abc']]);
    screen.getByText('Enregistré');
    noter('');
    await passer(800);
    expect(envoyer.mock.calls).toEqual([['abc'], ['']]);
  });

  test('échec : signalé, gardé, renvoyé ; une saisie plus récente passe devant', async () => {
    vi.useFakeTimers();
    let panne = true;
    const envoyer = vi.fn(async () => { if (panne) throw new Error('coupé'); });
    const { noter, reessayer } = await monter(envoyer);
    noter('a');
    await passer(800);
    screen.getByText('Pas enregistré : coupé');
    noter('b');
    panne = false;
    await reessayer();
    expect(envoyer.mock.calls).toEqual([['a'], ['b']]);
    await passer(5000);
    expect(envoyer).toHaveBeenCalledTimes(2);
  });

  test('écran quitté avant la fin du délai : envoyé quand même', async () => {
    const envoyer = vi.fn(async () => {});
    const { noter, unmount } = await monter(envoyer);
    noter('dernier mot');
    unmount();
    await waitFor(() => expect(envoyer.mock.calls).toEqual([['dernier mot']]));
  });
});

describe('accueil', () => {
  const fiche = (numero) => ({ id: numero, titre: `Fiche ${numero}`, texte: 'x', numero, total: 3 });

  test('une autre fiche toutes les dix minutes, celle qu\'on choisit reste jusque-là', async () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 26, 10, 5) });
    let numero = 1;
    const s = simuler({ 'GET /api/accueil': () => ({ nom: 'Zak', match: null, fiche: fiche(numero), echeances: [] }), 'GET /api/accueil?fiche=2': { nom: 'Zak', match: null, fiche: fiche(2), echeances: [] } });
    const { default: Accueil } = await import('../src/vues/accueil/Accueil.jsx');
    render(<Accueil />);
    const passer = (ms) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
    await passer(10);
    screen.getByText('Fiche 1');
    await act(async () => { fireEvent.click(screen.getByText('Une autre')); });
    screen.getByText('Fiche 2');
    await act(async () => { window.dispatchEvent(new Event('focus')); });
    screen.getByText('Fiche 2');
    numero = 3;
    await passer(5 * 60 * 1000 + 1500);
    screen.getByText('Fiche 3');
    expect(s.envoyees('GET /api/accueil')).toHaveLength(3);
  });
});

describe('fiches', () => {
  test('Markdown : gras, listes, tableaux, liens en https seulement, rien d\'exécuté', async () => {
    const { default: Texte } = await import('../src/vues/fiches/Texte.jsx');
    const { container } = render(<Texte texte={'**Gras** et « dit »\n\n1. Un\n2. Deux\n\n| Cas | Reprise |\n| --- | --- |\n| Main | Coup franc |\n\n<img src=x onerror=alert(1)> [ici](javascript:alert(1)) [là](https://a.fr/b)\n\nSource : FFF'} />);
    expect(container.querySelector('strong').textContent).toBe('Gras');
    expect(container.querySelector('.dite').textContent).toBe('«\u00a0dit\u00a0»');
    expect(container.querySelectorAll('ol li')).toHaveLength(2);
    expect(container.querySelector('td').dataset.titre).toBe('Reprise');
    expect([...container.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual(['https://a.fr/b']);
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('.provenance').textContent).toBe('Source\u00a0: FFF');
  });

  test('recherche dans toute la formation : trouve, surligne, et le dit quand il n\'y a rien', async () => {
    simuler({
      'GET /api/fiches': [{ id: 1, rubrique: 'loi', groupe: 'Jeu', titre: 'Joueur blessé', texte: 'La blessure sérieuse arrête le jeu.' }],
      'GET /api/quiz': [carte(1, { question: 'Un joueur saigne ?', explication: 'Il sort, comme un blessé.' }), carte(2, { groupe: '', question: 'Blessé : question de quiz' })],
    });
    const { default: Formation } = await import('../src/vues/fiches/Formation.jsx');
    const { container } = render(<Formation partie="lois" />);
    await screen.findByText('Joueur blessé');
    const champ = screen.getByLabelText('Chercher dans la formation');
    fireEvent.change(champ, { target: { value: 'blesse' } });
    await screen.findByText('Cartes (1)');
    screen.getByText('Lois (1)');
    expect([...container.querySelectorAll('mark')].map((m) => m.textContent)).toEqual(['blessé.', 'blessure']);
    expect(screen.queryByText('Blessé : question de quiz')).toBeNull();
    fireEvent.click(screen.getByText(/Un joueur saigne/));
    expect(container.querySelector('.provenance a').getAttribute('href')).toBe('https://a.fr/loi');
    fireEvent.change(champ, { target: { value: 'hors-jeu' } });
    screen.getByText(/Rien sur « hors-jeu »/);
  });

  test('serveur coupé puis revenu : l\'erreur disparaît avec les fiches', async () => {
    const s = simuler({ 'GET /api/fiches': new Error('réseau') });
    const { useFiches } = await import('../src/fiches.js');
    function Essai() { const { fiches, erreur, relire } = useFiches(); return <button type="button" onClick={relire}>{erreur ?? 'sans erreur'}, {fiches?.length ?? 'rien'}</button>; }
    render(<Essai />);
    await screen.findByText(/Tailscale/);
    s.table['GET /api/fiches'] = [{ id: 1 }];
    fireEvent.click(screen.getByRole('button'));
    await screen.findByText('sans erreur, 1');
  });
});

describe('cartes de révision', () => {
  test('retourner, dire si on savait, revoir celles qu\'on ne savait pas', async () => {
    const s = simuler({ 'GET /api/quiz': [carte(1), carte(2, { theme: 'Hors-jeu', juste: true }), carte(3, { groupe: '' })], 'POST /api/quiz/1/reponses': {} });
    const { default: Cartes } = await import('../src/vues/cartes/Cartes.jsx');
    const { container } = render(<Cartes />);
    await screen.findByText('Réviser 2 cartes');
    screen.getByText('1 sue sur 1');
    fireEvent.click(screen.getByText('Main'));
    expect(screen.queryByText(/Au bas/)).toBeNull();
    fireEvent.click(screen.getByText('Retourner la carte'));
    screen.getByText(/Au bas/);
    expect(container.querySelector('.provenance').textContent).toBe('Source\u00a0: Loi 12');
    fireEvent.click(screen.getByText('À revoir'));
    await waitFor(() => expect(s.envoyees('POST /api/quiz/1/reponses')).toEqual([{ juste: false }]));
    screen.getByText('0 sue sur 1');
    fireEvent.click(screen.getByText('Refaire ces cartes'));
    fireEvent.click(container.querySelector('.recto'));
    fireEvent.click(screen.getByText('Je savais'));
    screen.getByText('1 sue sur 1');
  });
});

describe('fautes à juger', () => {
  const faute = (id, reste) => ({ id, theme: 'Main', question: `Action ${id}`, choix: ['Pénalty', 'Je laisse jouer', 'Pénalty et rouge'], explication: 'Bras écarté.', source: 'FFF', video: '', debut: 0, arret: 0, formation: true, juste: null, le: null, choisi: '', ...reste });

  test('le bilan, puis une série : la réponse part avec le choix donné, le score suit', async () => {
    const s = simuler({ 'GET /api/quiz': [faute(1, { juste: false, choisi: 'Je laisse jouer' })], 'POST /api/quiz/1/reponses': {} });
    const { default: Fautes } = await import('../src/vues/quiz/Fautes.jsx');
    const { container } = render(<Fautes />);
    await screen.findByText('1 action jugée : 1 faute manquée.');
    fireEvent.click(screen.getByText('Juger 1 action'));
    expect([...container.querySelectorAll('.reponses button')].map((b) => b.textContent)).toEqual(['Je laisse jouer', 'Pénalty', 'Pénalty et rouge']);
    fireEvent.click(screen.getByText('Pénalty et rouge'));
    screen.getByText('Bonne réponse');
    screen.getByText('Votre réponse');
    expect([...container.querySelectorAll('.reponses button')].every((b) => b.disabled)).toBe(true);
    await waitFor(() => expect(s.envoyees('POST /api/quiz/1/reponses')).toEqual([{ juste: false, choisi: 'Pénalty et rouge' }]));
    fireEvent.click(screen.getByText('Voir le résultat'));
    screen.getByText('0 juste sur 1');
    fireEvent.click(screen.getByText('Refaire ces questions'));
    fireEvent.click(screen.getByText('Pénalty'));
    await waitFor(() => expect(s.envoyees('POST /api/quiz/1/reponses')).toHaveLength(2));
    expect(s.envoyees('POST /api/quiz/1/reponses')[1]).toEqual({ juste: true, choisi: 'Pénalty' });
  });

  test('le quiz ne mélange pas les fautes à juger avec ses questions', async () => {
    simuler({ 'GET /api/quiz': [faute(1), faute(2, { formation: false, theme: 'Hors-jeu' })] });
    const { default: Quiz } = await import('../src/vues/quiz/Quiz.jsx');
    render(<Quiz />);
    await screen.findByText('1 question', { selector: '.bouton' });
    expect(screen.queryByText('Main')).toBeNull();
  });
});

describe('accès', () => {
  test('session expirée en cours de route : retour à la connexion', async () => {
    const s = simuler({ 'GET /api/compte': { installe: true, connecte: true, demo: false, nom: 'Zak' }, 'GET /api/accueil': { nom: 'Zak', match: null, fiche: null, echeances: [] } });
    window.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} });
    const { default: Acces } = await import('../src/vues/acces/Acces.jsx');
    render(<Acces />);
    await screen.findByText(/Bonjour Zak/);
    s.table['GET /api/compte'] = { installe: true, connecte: false, demo: false, nom: null };
    act(() => { window.dispatchEvent(new Event('tempo:deconnecte')); });
    await screen.findByText('Se connecter');
  });

  test('mot de passe refusé : la raison du serveur, en phrase', async () => {
    simuler({ 'POST /api/connexion': new Error('trop d\'essais, attendez 2 min') });
    const { default: Connexion } = await import('../src/vues/acces/Connexion.jsx');
    render(<Connexion premierLancement={false} onEntre={() => {}} />);
    fireEvent.change(screen.getByLabelText('Mot de passe'), { target: { value: 'x' } });
    fireEvent.submit(screen.getByText('Se connecter').closest('form'));
    expect((await screen.findByRole('alert')).textContent).toBe('Trop d\'essais, attendez 2 min.');
  });
});

describe('progrès et débrief', () => {
  test('exercice coché acquis : enregistré, listes relues', async () => {
    const s = simuler({ 'PUT /api/conseils/7': {} });
    const { default: Priorites } = await import('../src/vues/progres/Priorites.jsx');
    const relire = vi.fn();
    render(<Priorites priorites={[{ critere: 'lois', theme: 'lecture', raison: 'x', exercices: [{ id: 7, texte: 'Relire la loi 12' }, { id: 5, texte: 'Autre' }] }]} onIntegre={relire} />);
    fireEvent.click(screen.getByText('Un autre exercice'));
    screen.getByText('Autre');
    fireEvent.click(screen.getByText('Un autre exercice'));
    fireEvent.click(screen.getByText('C\'est acquis'));
    await waitFor(() => expect(relire).toHaveBeenCalled());
    expect(s.envoyees('PUT /api/conseils/7')).toEqual([{ fait: true }]);
  });

  test('grille : toucher un critère, le noter, enlever la note', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const s = simuler({ 'PUT /api/matchs/12/notes/lois': {} });
    const { default: GrilleMatch } = await import('../src/vues/grille/GrilleMatch.jsx');
    const { useState } = await import('react');
    function Essai() { const [notes, setNotes] = useState([]); return <GrilleMatch matchId={12} notes={notes} onNotes={(f) => setNotes(f)} onEnregistre={() => {}} />; }
    render(<Essai />);
    fireEvent.click(screen.getByText('Remplir la grille à la main'));
    fireEvent.click(screen.getByText('Lois du jeu et exécution des remises en jeu'));
    const choix = within(screen.getByRole('radiogroup'));
    fireEvent.click(choix.getByText('À améliorer'));
    await waitFor(() => expect(s.envoyees('PUT /api/matchs/12/notes/lois')).toHaveLength(1), { timeout: 3000 });
    expect(s.envoyees('PUT /api/matchs/12/notes/lois')[0]).toMatchObject({ niveau: 2, auteur: 'arbitre' });
    fireEvent.click(choix.getByText('À améliorer'));
    await waitFor(() => expect(s.envoyees('PUT /api/matchs/12/notes/lois')[1]).toMatchObject({ niveau: null }), { timeout: 3000 });
  });
});

test('écran en erreur : un message et de quoi repartir, pas une page blanche', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const { default: Secours } = await import('../src/vues/Secours.jsx');
  function Casse() { throw new Error('oups'); }
  render(<Secours><Casse /></Secours>);
  screen.getByText('Recharger Tempo');
});

test('texte pas encore envoyé : il survit à un changement d\'onglet, un par match', async () => {
  const { useBrouillon } = await import('../src/brouillons.js');
  function Champ({ cle }) { const [texte, setTexte] = useBrouillon(cle); return <input aria-label="faits" value={texte} onChange={(e) => setTexte(e.target.value)} />; }
  const vue = render(<Champ cle="rapport-1" />);
  fireEvent.change(screen.getByLabelText('faits'), { target: { value: 'Tacle par derrière' } });
  vue.unmount();
  const autre = render(<Champ cle="rapport-2" />);
  expect(screen.getByLabelText('faits').value).toBe('');
  autre.unmount();
  render(<Champ cle="rapport-1" />);
  expect(screen.getByLabelText('faits').value).toBe('Tacle par derrière');
});
