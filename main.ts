// CLUEHOUND — hand-in program for u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.
//
// The game is the static site in game/ (plain HTML, CSS and ES modules, no
// libraries, no network). This program stages game/ and screenshots/ into
// the grader's output directory and asks the vendored make.fun library to
// summarise the entry as dossier.json, which is what the judge reads.
//
// Local run:  MAKEFUN_OUTPUT_DIR=out node main.ts
// (outside the grader /output is the destination). Node 22, stdlib only.
//
// Round-1 lesson (2026-12-03): the grader runs the program as user 65534
// with /bot read-only and /output a mount point it may not remove, so the
// entry must clear only the entries inside /output, never /output itself.

import { chmod, cp, mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier, DossierError, type DossierCaps,
} from './vendor/makefun-game.ts';

// The scorer's caps for this competition (competition.yaml, gate section):
// four screenshots of 256 KiB at most, 993 game files totalling 48 MiB,
// no game path over 1000 bytes, and the dossier text itself capped.
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const HERE = fileURLToPath(new URL('.', import.meta.url));
const DEST = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

async function exists(path: string): Promise<boolean> {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

// A staged copy keeps its source's mode, so a file copied out of the
// read-only repository is 0444 and its directories 0555. Make an entry
// writable (recursively) before removing it.
async function makeWritable(path: string): Promise<void> {
  const info = await stat(path);
  if (info.isDirectory()) {
    await chmod(path, 0o755);
    for (const entry of await readdir(path)) {
      await makeWritable(join(path, entry));
    }
  } else {
    await chmod(path, 0o644);
  }
}

async function tally(dir: string): Promise<number> {
  let n = 0;
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    n += entry.isDirectory() ? await tally(join(dir, entry.name)) : 1;
  }
  return n;
}

async function stageGame(): Promise<number> {
  const source = join(HERE, 'game');
  if (!(await exists(join(source, 'index.html')))) {
    throw new Error('game/index.html is missing — nothing for a browser to open');
  }
  await cp(source, join(DEST, 'game'), { recursive: true });
  return tally(join(DEST, 'game'));
}

async function stageShots(): Promise<string[]> {
  const source = join(HERE, 'screenshots');
  const names: string[] = [];
  if (await exists(source)) {
    await cp(source, join(DEST, 'screenshots'), { recursive: true });
    for (const name of await readdir(join(DEST, 'screenshots'))) {
      if (!name.startsWith('.')) names.push(name);
    }
  }
  names.sort();
  const max = CAPS.screenshots?.max ?? 4;
  if (names.length === 0) throw new Error('screenshots/ is empty — the first image by name is the cover');
  if (names.length > max) throw new Error(`screenshots/ holds ${names.length} images, the cap is ${max}`);
  return names;
}

async function main(): Promise<void> {
  // Clear the destination's CONTENTS, never the destination itself: in the
  // grader /output is a mount point the program may not remove (rm of /output
  // fails EACCES and the run exits 1 — that is what round 1 died on), and it
  // starts empty, so wiping the entries inside it is both enough and safe.
  // A stale file from an earlier run must never leak into the entry the
  // judge sees. Staged copies keep their source's read-only mode (0444), so
  // make each entry writable before removing it — otherwise a second run
  // into the same output directory cannot clear the first run's files.
  if (await exists(DEST)) {
    for (const entry of await readdir(DEST)) {
      await makeWritable(join(DEST, entry));
      await rm(join(DEST, entry), { recursive: true, force: true });
    }
  }
  await mkdir(join(DEST, 'game'), { recursive: true });
  await mkdir(join(DEST, 'screenshots'), { recursive: true });

  const gameFiles = await stageGame();
  const shots = await stageShots();
  console.log(`cluehound: staged ${gameFiles} game files, ${shots.length} screenshots (${shots.join(', ')})`);

  let dossier: string;
  try {
    dossier = buildDossier(DEST, CAPS);
  } catch (err) {
    if (err instanceof DossierError) {
      // buildDossier refuses at the first cap it meets and names the cap and
      // the path in its message — that is what a local run is for reading.
      console.error(`cluehound: dossier refused: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
  const dossierPath = join(DEST, 'dossier.json');
  await writeFile(dossierPath, dossier);
  console.log(`cluehound: wrote dossier.json (${(await stat(dossierPath)).size} bytes)`);
}

await main();
