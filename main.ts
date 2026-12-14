// Lantern Tide — entry builder.
// Copies game/ and screenshots/ to the output directory and writes
// dossier.json via the vendored make.fun helper. Fully deterministic:
// sorted walks, no timestamps, byte-identical on every run.
import { cpSync, mkdirSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

mkdirSync(outDir, { recursive: true });
for (const part of ['game', 'screenshots']) {
  const src = join(here, part);
  if (!existsSync(src)) throw new Error(`missing ${part}/ next to main.ts`);
  cpSync(src, join(outDir, part), { recursive: true });
}

const shots = readdirSync(join(here, 'screenshots')).filter((n) => /\.(jpe?g|png)$/i.test(n)).sort();
if (shots.length < 3 || shots.length > 4) {
  throw new Error(`screenshots/ must hold 3 or 4 images, found ${shots.length}`);
}

const dossier = buildDossier(here, {
  text_max_bytes: 4 * 1024 * 1024,
  screenshots: { max: 4, max_bytes: 4 * 1024 * 1024 },
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
console.log(`Lantern Tide: wrote game/, screenshots/ and dossier.json (${dossier.length} bytes) to ${outDir}`);
