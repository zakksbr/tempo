// Assemble l'extension à installer dans l'appli Claude (fichier .mcpb, une archive zip).
//   node assembler.js [sortie.mcpb] [adresse de Tempo, préremplie à l'installation]
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ici = dirname(fileURLToPath(import.meta.url));
const sortie = resolve(process.argv[2] ?? 'tempo.mcpb');
const adresse = process.argv[3];

const dossier = mkdtempSync(join(tmpdir(), 'tempo-mcpb-'));
mkdirSync(join(dossier, 'mcp'));
mkdirSync(join(dossier, 'server/src'), { recursive: true });
for (const f of ['index.js', 'outils.js', 'package.json']) cpSync(join(ici, f), join(dossier, 'mcp', f));
// les listes de Tempo (thèmes, critères, niveaux), partagées avec le serveur
cpSync(join(ici, '../server/src/regles.js'), join(dossier, 'server/src/regles.js'));
writeFileSync(join(dossier, 'server/package.json'), '{ "type": "module" }\n');
cpSync(join(ici, '../docs/logo/iphone/AppIcon-1024.png'), join(dossier, 'icone.png'));

const manifeste = JSON.parse(readFileSync(join(ici, 'manifest.json'), 'utf8'));
if (adresse) manifeste.user_config.adresse.default = adresse;
writeFileSync(join(dossier, 'manifest.json'), JSON.stringify(manifeste, null, 2));

rmSync(sortie, { force: true });
execFileSync('zip', ['-q', '-r', '-X', sortie, '.'], { cwd: dossier });
rmSync(dossier, { recursive: true });
console.log(`Extension prête : ${sortie}`);
