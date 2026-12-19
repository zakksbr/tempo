// Copie cohérente de la base pendant que le serveur tourne (VACUUM INTO) :
// restic peut ensuite sauvegarder cette copie sans risque de fichier à moitié écrit.
// Sur le serveur, avant restic :
//   docker compose -f /srv/apps/tempo/docker-compose.yml exec -T tempo node src/sauvegarde.js
// Copie écrite par défaut dans /donnees/sauvegarde/tempo.db (soit /srv/apps/tempo/data/sauvegarde/).
import { DatabaseSync } from 'node:sqlite';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export function sauvegarder(source, cible) {
  mkdirSync(dirname(cible), { recursive: true });
  if (existsSync(cible)) rmSync(cible);
  const db = new DatabaseSync(source);
  db.exec(`VACUUM INTO '${cible.replaceAll("'", "''")}'`);
  db.close();
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const ici = dirname(fileURLToPath(import.meta.url));
  const source = process.env.TEMPO_BASE ?? resolve(ici, '../../donnees/tempo.db');
  const cible = process.argv[2] ?? join(dirname(source), 'sauvegarde', 'tempo.db');
  sauvegarder(source, cible);
  console.log(`Copie de ${source} : ${cible}`);
}
