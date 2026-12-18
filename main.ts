// main.ts — hand-in program: copies game/ and screenshots/ to the output
// directory and writes dossier.json with the kit's buildDossier.
import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// Clear only the entries inside the output directory: the directory itself
// may be a grader mount we cannot remove or recreate.
function clearInside(dir: string): void {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
    return;
  }
  for (const name of readdirSync(dir)) {
    rmSync(join(dir, name), { recursive: true, force: true });
  }
}

function copyTree(from: string, to: string): number {
  let files = 0;
  mkdirSync(to, { recursive: true });
  for (const name of readdirSync(from)) {
    const src = join(from, name);
    const dst = join(to, name);
    if (statSync(src).isDirectory()) {
      files += copyTree(src, dst);
    } else {
      cpSync(src, dst);
      // The grader reads /output as another user: keep copies world-readable
      // whatever mode the repository checkout carried.
      chmodSync(dst, 0o644);
      files += 1;
    }
  }
  return files;
}

clearInside(outDir);
const gameFiles = copyTree(join(here, 'game'), join(outDir, 'game'));
const shotFiles = copyTree(join(here, 'screenshots'), join(outDir, 'screenshots'));

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outDir, 'dossier.json'), dossier, { mode: 0o644 });
chmodSync(join(outDir, 'dossier.json'), 0o644);
if (shotFiles < 3 || shotFiles > 4) {
  throw new Error(`expected 3 or 4 screenshots, found ${shotFiles}`);
}
console.log(`crosswind-compass: ${gameFiles} game files, ${shotFiles} screenshots, dossier ${dossier.length} bytes`);
