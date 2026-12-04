// STARFALL PROSPECTOR — entrypoint: hands the game in.
// Copies game/ and screenshots/ from this repository into the output
// directory and writes /output/dossier.json with buildDossier from the
// vendored make.fun library (vendor/makefun-game.ts, kit copy, unchanged).
// Runs under Node 22 with the standard library only; no network, no install,
// no build step. Deterministic: the same repository always writes the same
// bytes (no timestamps, no randomness, files copied in directory order and
// the dossier is canonical JSON).
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// Resolve the repository from this file's own location, never from the
// process working directory: the grader runs main.ts with cwd=/, so a
// relative "game/" would point at the filesystem root, not the repository.
const REPO = process.env.MAKEFUN_BOT_DIR || dirname(fileURLToPath(import.meta.url));
const OUTPUT = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

function main(): void {
  const gameDir = join(REPO, 'game');
  const shotsDir = join(REPO, 'screenshots');
  if (!existsSync(gameDir) || !statSync(gameDir).isDirectory()) fail('game/ is missing');
  if (!existsSync(join(gameDir, 'index.html'))) fail('game/index.html is missing');
  if (!existsSync(shotsDir) || !statSync(shotsDir).isDirectory()) fail('screenshots/ is missing');
  const shots = readdirSync(shotsDir).filter((f) => !f.startsWith('.')).sort();
  if (shots.length < 3 || shots.length > 4) {
    fail(`screenshots/ must hold 3 or 4 images, found ${shots.length}`);
  }
  for (const shot of shots) {
    if (!/\.(png|jpe?g)$/i.test(shot)) fail(`screenshots/${shot}: not a PNG or JPEG`);
  }

  mkdirSync(OUTPUT, { recursive: true });
  // Start clean so a stale file from an earlier run can never leak in.
  for (const entry of readdirSync(OUTPUT)) {
    rmSync(join(OUTPUT, entry), { recursive: true, force: true });
  }
  cpSync(gameDir, join(OUTPUT, 'game'), { recursive: true });
  cpSync(shotsDir, join(OUTPUT, 'screenshots'), { recursive: true });

  const dossier = buildDossier(OUTPUT, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(OUTPUT, 'dossier.json'), dossier);
  console.log(
    `main.ts: wrote game/ + ${shots.length} screenshots + dossier.json (${dossier.length} bytes) to ${OUTPUT}`,
  );
}

main();
