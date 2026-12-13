// Packages this directory's entry for make.fun: copies game/ and screenshots/ beside this file into
// the output directory, then writes dossier.json there with the vendored make.fun dossier builder.
// If buildDossier turns the entry away, every reason it would give is printed (not just the first)
// and the exit code is 1, so one local run lists everything to fix.
//
//   bun main.ts                         # writes /output
//   MAKEFUN_OUTPUT_DIR=out bun main.ts  # writes out/ instead

import {
  closeSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  readdirSync,
  readSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  buildDossier,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const entryDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's limits (reference/gate.json): text_max_bytes shapes the dossier; the others refuse an
// entry the scorer would refuse (5 screenshots or one over 256 KiB; over 993 files in game/, over
// 48 MiB of game files, or a game/ path over 1000 bytes, all beside /output's own 1000-entry cap).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

deployEntry();

try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  console.error(refusalReport(outputDir, 'game', caps, error));
  process.exitCode = 1;
}

/** Puts the entry's static files where buildDossier expects them: game/ and screenshots/ under the output directory. */
function deployEntry(): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(entryDir, 'game'), join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  const sourceShots = join(entryDir, 'screenshots');
  if (existsSync(sourceShots)) cpSync(sourceShots, join(outputDir, 'screenshots'), { recursive: true });
}

// ---- dossier refusals: this block is the same in every make.fun game and app kit's main.ts ----

type Root = 'game' | 'app';

/**
 * Everything buildDossier would refuse in `dir` under `caps`, one line each, though buildDossier itself stops at the
 * first: a cap (`dossier cap:`) with the path over it and what was measured, or another broken rule (`dossier:`).
 * `root` names the tree the kit hands in. Only directory listings and each screenshot's first 8 bytes are read.
 */
function dossierRefusals(dir: string, root: Root, caps: DossierCaps): string[] {
  const reasons: string[] = [];
  const n = (value: number): string => value.toLocaleString('en-US');
  const capOf = (key: 'max_files' | 'max_bytes' | 'path_max_bytes'): number | undefined =>
    (caps as unknown as Record<string, number | undefined>)[`${root}_${key}`];
  const isDirectory = (path: string): boolean => {
    try {
      return lstatSync(path).isDirectory();
    } catch {
      return false;
    }
  };
  const readEntries = (path: string, shown: string) => {
    try {
      return readdirSync(path, { withFileTypes: true });
    } catch {
      reasons.push(`dossier: ${shown} cannot be read`);
      return [];
    }
  };

  // game/ or app/, walked as buildDossier walks it: each file, directory and link is an entry, file sizes are summed.
  const treeDir = join(dir, root);
  const maxEntries = capOf('max_files') ?? Infinity;
  const maxTreeBytes = capOf('max_bytes') ?? Infinity;
  const maxPathBytes = capOf('path_max_bytes') ?? GAME_PATH_MAX_BYTES;
  if (!isDirectory(treeDir)) {
    reasons.push(`dossier: ${root}/ is missing or not a directory (it is a directory of static files, its index.html at its root)`);
  } else {
    const files: { path: string; bytes: number }[] = [];
    const directories: string[] = [];
    const longPaths: string[] = [];
    // How many entries lie under each name at the tree's root, at any depth: what a count over the cap is made of.
    const under = new Map<string, number>();
    let entries = 0;
    const stack = [''];
    while (stack.length > 0) {
      const rel = stack.pop()!;
      const label = rel === '' ? `${root}/` : `${root}/${rel}/`;
      for (const entry of readEntries(rel === '' ? treeDir : join(treeDir, rel), label)) {
        const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
        const pathBytes = Buffer.byteLength(path);
        if (pathBytes > maxPathBytes) longPaths.push(`dossier cap: ${root}/${path} is a path of ${n(pathBytes)} bytes (max ${n(maxPathBytes)})`);
        entries++;
        const top = path.split('/')[0]!;
        const stat = lstatSync(join(treeDir, path));
        if (stat.isDirectory()) {
          directories.push(path);
          stack.push(path);
        } else if (stat.isFile()) {
          files.push({ path, bytes: stat.size });
        } else {
          reasons.push(`dossier: ${root}/${path} is a symbolic link or special file (${root}/ holds plain files and directories only)`);
        }
        if (rel !== '') under.set(top, (under.get(top) ?? 0) + 1);
      }
    }
    reasons.push(...longPaths.slice(0, 5));
    if (longPaths.length > 5) reasons.push(`dossier cap: ... and ${n(longPaths.length - 5)} more paths under ${root}/ over ${n(maxPathBytes)} bytes`);
    if (entries > maxEntries) {
      const busiest = [...under]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([top, count]) => `${root}/${top}/ (${n(count)})`);
      reasons.push(`dossier cap: ${root}/ has ${n(entries)} files and directories (max ${n(maxEntries)})${busiest.length > 0 ? `; the most in ${busiest.join(', ')}` : ''}`);
    }
    const totalBytes = files.reduce((sum, file) => sum + file.bytes, 0);
    if (totalBytes > maxTreeBytes) {
      const largest = [...files]
        .sort((a, b) => b.bytes - a.bytes)
        .slice(0, 3)
        .map((file) => `${root}/${file.path} (${n(file.bytes)} bytes)`);
      reasons.push(`dossier cap: ${root}/'s files come to ${n(totalBytes)} bytes (max ${n(maxTreeBytes)}); the largest: ${largest.join(', ')}`);
    }
    const index = files.find((file) => file.path === 'index.html');
    if (directories.includes('index.html')) reasons.push(`dossier: ${root}/index.html is a directory, not the page`);
    else if (index === undefined) reasons.push(`dossier: ${root}/index.html is missing (the page a browser opens, at ${root}/'s root)`);
    else if (index.bytes > INDEX_HTML_MAX_BYTES) reasons.push(`dossier cap: ${root}/index.html is ${n(index.bytes)} bytes (max ${n(INDEX_HTML_MAX_BYTES)})`);
  }

  // screenshots/: its plain, non-hidden files, in name order, as buildDossier reads them.
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDirectory(shotsDir)) {
    reasons.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  } else {
    const shots = readEntries(shotsDir, 'screenshots/')
      .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
      .map((entry) => entry.name)
      .sort();
    if (shots.length === 0) reasons.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > maxShots) reasons.push(`dossier cap: screenshots/ has ${n(shots.length)} files (max ${n(maxShots)}): ${shots.join(', ')}`);
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const path = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) reasons.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      const bytes = lstatSync(path).size;
      if (bytes > maxShotBytes) reasons.push(`dossier cap: screenshots/${name} is ${n(bytes)} bytes (max ${n(maxShotBytes)})`);
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!head.equals(pngMagic) && !isJpeg) {
        reasons.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`);
      }
    }
  }
  return reasons;
}

/** What main.ts prints when buildDossier refuses: every reason dossierRefusals finds, then buildDossier's own words. */
function refusalReport(dir: string, root: Root, caps: DossierCaps, err: Error): string {
  let reasons: string[] = [];
  try {
    reasons = dossierRefusals(dir, root, caps);
  } catch {
    // Something changed under the walk: buildDossier's own words below still name what it refused.
  }
  if (reasons.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${reasons.length === 1 ? '1 reason' : `${reasons.length} reasons`}):`,
    ...reasons.map((reason) => `  ${reason}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
