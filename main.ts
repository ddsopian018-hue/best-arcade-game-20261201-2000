// Ember Harvest — the hand-in program (Node 22, standard library only).
// It copies this repository's game/ and screenshots/ to /output (or to
// MAKEFUN_OUTPUT_DIR outside the grader) and writes /output/dossier.json,
// the summary the judge reads, with the vendored make.fun library.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: the dossier text is capped at 160 KiB, at most 4
// screenshots of at most 256 KiB each, game/ at most 993 files and 48 MiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  // The grader runs this program twice and compares the bytes, so the log
  // line below is the only stdout it should ever produce from this branch.
  const shots = readFileSync(join(out, 'dossier.json'), 'utf8');
  console.log(`ember-harvest: dossier written to ${join(out, 'dossier.json')} (${statSync(join(out, 'dossier.json')).size} bytes, ${shots.length} chars read back)`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`ember-harvest: dossier refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
