// Ember Skies — Ring Runner: make.fun entry program.
// Copies the static game and its screenshots into the output directory and
// writes dossier.json with the vendored make.fun library, deterministically:
// same inputs, byte-identical dossier on every run.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

export const ENTRY_TITLE = 'Ember Skies — Ring Runner';
const ENTRY_TAGLINE = 'Three sorties over the Ember coast: rings, cargo, one honest landing.';
console.log(`${ENTRY_TITLE}: ${ENTRY_TAGLINE}`);

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Clear only the entries inside the output directory — never the directory
// itself, which may be a mount point in the grader's container.
mkdirSync(out, { recursive: true });
for (const entry of readdirSync(out)) {
  rmSync(join(out, entry), { recursive: true, force: true });
}

cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
console.log(`${ENTRY_TITLE}: dossier written to ${join(out, 'dossier.json')}`);
