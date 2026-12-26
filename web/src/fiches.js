// Fiches de l'arbitre : lecture, recherche, et heures d'avant-match.
import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';

let connues = null; // gardées d'une page à l'autre

export function useFiches() {
  const [fiches, setFiches] = useState(connues);
  const [erreur, setErreur] = useState(null);
  const relire = useCallback(() => api.fiches()
    .then((liste) => { connues = liste; setFiches(liste); setErreur(null); })
    .catch((e) => setErreur(e.message)), []);
  useEffect(() => { relire(); }, [relire]);
  return { fiches, erreur, relire };
}

// ---- Recherche ----

const LONGUEUR_RACINE = 5;
const EXTRAITS = 3;

const sansAccent = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const motsDe = (t) => sansAccent(t).match(/[a-z0-9]+/g) ?? [];

// Un mot cherché en trouve un autre s'ils commencent pareil : « blessé » trouve « blessure ».
const ressemble = (cherche) => (mot) => mot.startsWith(cherche.slice(0, LONGUEUR_RACINE));

export function motTrouve(mot, demande) {
  return motsDe(demande).some((c) => motsDe(mot).some(ressemble(c)));
}

// Ligne de Markdown -> texte à lire : une ligne de tableau devient une phrase.
function enPhrase(ligne) {
  const net = ligne.replace(/\*\*/g, '').replace(/\[([^\]]+)\]\(https:[^\s)]+\)/g, '$1').trim();
  if (!net.startsWith('|')) return net.replace(/^(-|\d+\.)\s+/, '');
  const [debut, ...suite] = net.split('|').map((c) => c.trim()).filter((c) => c && c !== '—');
  return [debut, suite.join(', ')].filter(Boolean).join(' : ');
}

// Points d'un texte pour les mots cherchés : un mot exact compte plus qu'un début de mot.
function noter(texte, cherches) {
  const mots = motsDe(texte);
  return cherches.reduce((total, c) => total + (mots.includes(c) ? 3 : mots.some(ressemble(c)) ? 1 : 0), 0);
}

// Fiches où figurent tous les mots, les plus proches d'abord -> [{ fiche, extraits }]
export function chercher(fiches, demande) {
  const cherches = motsDe(demande);
  if (cherches.length === 0) return [];
  return fiches
    .filter((f) => cherches.every((c) => motsDe(`${f.titre} ${f.texte}`).some(ressemble(c))))
    .map((fiche) => {
      const lignes = fiche.texte.split('\n')
        .filter((l, i, toutes) => /\p{L}/u.test(l) && !toutes[i + 1]?.startsWith('| ---')).map(enPhrase) // sans les titres de colonnes
        .map((texte) => ({ texte, points: noter(texte, cherches) }))
        .filter((l) => l.points > 0).sort((a, b) => b.points - a.points);
      return { fiche, extraits: lignes.slice(0, EXTRAITS).map((l) => l.texte), points: 2 * noter(fiche.titre, cherches) + (lignes[0]?.points ?? 0) };
    })
    .sort((a, b) => b.points - a.points);
}

// ---- Heures ----

// « H − 1 h 15 » -> 75 minutes avant le coup d'envoi, ou null.
function minutesAvant(repere) {
  const m = repere.match(/^H\s*[−-]\s*(?:(\d+)\s*h)?\s*(\d+)?/);
  return m && (m[1] || m[2]) ? 60 * Number(m[1] ?? 0) + Number(m[2] ?? 0) : null;
}

// Étape « H − 45 : Consignes » -> { quand: '14:15', quoi: 'Consignes' }. `coupEnvoi` : '15:00' ou null.
export function lireEtape(ligne, coupEnvoi) {
  const [, repere, quoi] = ligne.match(/^-?\s*(.+?) : (.+)$/) ?? [null, '', ligne];
  const avant = minutesAvant(repere);
  if (avant == null || !coupEnvoi) return { quand: repere, quoi };
  const [h, min] = coupEnvoi.split(':').map(Number);
  const minutes = (h * 60 + min - avant + 1440) % 1440;
  return { quand: `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`, quoi };
}
