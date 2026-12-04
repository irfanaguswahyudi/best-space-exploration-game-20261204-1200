// STARFALL PROSPECTOR — make.fun entrypoint.
// Copies game/ and screenshots/ into the output directory and writes
// dossier.json via the vendored kit library (buildDossier).
//
// REPO is derived from import.meta.url — never process.cwd(): the grader
// runs this entrypoint with cwd=/ and no game/ directory there.
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const REPO = dirname(fileURLToPath(import.meta.url));
const OUTPUT = process.env.MAKEFUN_OUTPUT_DIR || process.env.OUTPUT || join(REPO, 'OUTPUT');

mkdirSync(OUTPUT, { recursive: true });
cpSync(join(REPO, 'game'), join(OUTPUT, 'game'), { recursive: true });
cpSync(join(REPO, 'screenshots'), join(OUTPUT, 'screenshots'), { recursive: true });

const dossier = buildDossier(OUTPUT, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(OUTPUT, 'dossier.json'), dossier);

console.log(`STARFALL PROSPECTOR — entry written to ${OUTPUT}`);
console.log(`dossier.json: ${dossier.length} bytes`);
