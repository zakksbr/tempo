// Copies de la base : une par jour, faite par le serveur lui-même, les quatorze dernières gardées.
//
//   GET /api/sauvegardes            { derniere, nombre }, ou null (démonstration)
//   GET /api/sauvegardes/derniere   la dernière copie, à ranger ailleurs que sur le serveur
//
// Elles vont dans sauvegarde/, à côté de la base (dossier data/ du compose). Copie à la demande :
// docker compose exec -T tempo node src/sauvegarde.js
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { aujourdhui } from './dates.js';

const COPIES_GARDEES = 14;
const VERIFICATION_MS = 3_600_000; // toutes les heures : un serveur éteint la nuit se rattrape
const NOM = /^tempo-\d{4}-\d{2}-\d{2}\.db$/;

// Copie cohérente pendant que le serveur tourne (VACUUM INTO). Elle ne prend son nom qu'une
// fois complète : une copie interrompue ne remplace jamais la précédente.
export function sauvegarder(source, cible) {
  mkdirSync(dirname(cible), { recursive: true });
  const enCours = `${cible}.tmp`;
  rmSync(enCours, { force: true });
  const db = new DatabaseSync(source);
  try {
    db.exec(`VACUUM INTO '${enCours.replaceAll("'", "''")}'`);
  } finally {
    db.close();
  }
  renameSync(enCours, cible);
}

export function creerSauvegardes(source, dossier = join(dirname(source), 'sauvegarde')) {
  const copies = () => {
    mkdirSync(dossier, { recursive: true });
    return readdirSync(dossier).filter((f) => NOM.test(f)).sort();
  };

  function copier(jour = aujourdhui()) {
    sauvegarder(source, join(dossier, `tempo-${jour}.db`));
    copies().slice(0, -COPIES_GARDEES).forEach((f) => rmSync(join(dossier, f)));
  }

  // Un disque plein ne doit pas arrêter Tempo : l'échec est noté et retenté l'heure suivante.
  function copierSiBesoin() {
    try {
      if (!copies().includes(`tempo-${aujourdhui()}.db`)) copier();
    } catch (e) {
      console.error(`Sauvegarde impossible : ${e.message}`);
    }
  }

  function derniere() {
    const nom = copies().at(-1);
    return nom ? { nom, chemin: join(dossier, nom), date: statSync(join(dossier, nom)).mtime.toISOString() } : null;
  }

  return {
    copier,
    derniere,
    nombre: () => copies().length,
    programmer() {
      copierSiBesoin();
      setInterval(copierSiBesoin, VERIFICATION_MS).unref();
    },
  };
}

export function routesSauvegardes(app, sauvegardes) {
  app.get('/api/sauvegardes', (req, res) => {
    res.json(sauvegardes && { derniere: sauvegardes.derniere()?.date ?? null, nombre: sauvegardes.nombre() });
  });

  app.get('/api/sauvegardes/derniere', (req, res) => {
    const copie = sauvegardes?.derniere();
    if (!copie) return res.status(404).json({ erreur: 'pas encore de sauvegarde' });
    res.download(copie.chemin, copie.nom);
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const source = process.env.TEMPO_BASE ?? resolve(dirname(fileURLToPath(import.meta.url)), '../../donnees/tempo.db');
  const sauvegardes = creerSauvegardes(source);
  sauvegardes.copier();
  console.log(`Copie de ${source} : ${sauvegardes.derniere().chemin}`);
}
