// make.fun entry: copy static game/ and screenshots/ to out, verify no external resources, write dossier.json.
// Run with: node --experimental-strip-types main.ts  (or MAKEFUN_OUTPUT_DIR=out node main.ts)
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync, lstatSync, openSync, readSync, closeSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier, DossierError, DOSSIER_MAX_IMAGES, DOSSIER_MAX_BYTES, GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES, htmlFacts, isRelativeRef, type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function checkNoExternalResources(html: string): string[] {
  const problems: string[] = [];
  const facts = htmlFacts(html);
  const refs = [
    ...facts.scripts.filter((s) => s.src !== null).map((s) => ({ tag: 'script', ref: s.src! })),
    ...facts.links.map((l) => ({ tag: 'link', ref: l.href })),
    ...facts.resources.map((r) => ({ tag: r.tag, ref: r.src })),
  ];
  for (const { tag, ref } of refs) {
    if (!isRelativeRef(ref)) problems.push(`game/index.html: <${tag}> references a non-relative or external resource: ${ref}`);
  }
  for (const m of html.matchAll(/\b(?:src|href)\s*=\s*["']([^"']*)["']/gi)) {
    const ref = m[1]!;
    if (/^(?:https?:)?\/\//i.test(ref)) problems.push(`game/index.html: external http(s) resource reference: ${ref}`);
  }
  return problems;
}

function refusalLines(dir: string, caps: DossierCaps): string[] {
  const found: string[] = [];
  const n = (v: number) => v.toLocaleString('en-US');
  const isDir = (p: string) => { try { return lstatSync(p).isDirectory(); } catch { return false; } };
  const list = (p: string) => { try { return readdirSync(p, { withFileTypes: true }); } catch { return []; } };

  const gameDir = join(dir, 'game');
  if (!isDir(gameDir)) {
    found.push('dossier: game/ is missing or not a directory');
  } else {
    let entries = 0, bytes = 0;
    const stack = [''];
    const files: { path: string; size: number }[] = [];
    while (stack.length > 0) {
      const rel = stack.pop()!;
      for (const e of list(rel === '' ? gameDir : join(gameDir, rel))) {
        const path = rel === '' ? e.name : `${rel}/${e.name}`;
        entries++;
        const st = lstatSync(join(gameDir, path));
        if (Buffer.byteLength(path) > (caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES)) {
          found.push(`dossier cap: game/${path} exceeds path_max_bytes`);
        }
        if (st.isDirectory()) stack.push(path);
        else if (st.isFile()) { bytes += st.size; files.push({ path, size: st.size }); }
        else found.push(`dossier: game/${path} is a symlink or special file`);
      }
    }
    if (entries > (caps.game_max_files ?? Infinity)) {
      found.push(`dossier cap: game/ has ${n(entries)} entries (max ${n(caps.game_max_files ?? 0)})`);
    }
    if (bytes > (caps.game_max_bytes ?? Infinity)) {
      found.push(`dossier cap: game/ has ${n(bytes)} bytes (max ${n(caps.game_max_bytes ?? 0)})`);
    }
    const index = files.find((f) => f.path === 'index.html');
    if (!index) found.push('dossier: game/index.html is missing');
    else if (index.size > INDEX_HTML_MAX_BYTES) found.push(`dossier cap: game/index.html is ${n(index.size)} bytes`);
  }

  const shotsDir = join(dir, 'screenshots');
  if (!isDir(shotsDir)) {
    found.push('dossier: screenshots/ is missing');
  } else {
    const shots = list(shotsDir).filter((e) => e.isFile() && !e.name.startsWith('.')).map((e) => e.name).sort();
    if (shots.length === 0) found.push('dossier: screenshots/ has no image');
    if (shots.length > (caps.screenshots?.max ?? DOSSIER_MAX_IMAGES)) {
      found.push(`dossier cap: screenshots/ has ${shots.length} images (max ${caps.screenshots?.max})`);
    }
    for (const name of shots) {
      const size = lstatSync(join(shotsDir, name)).size;
      if (size > (caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES)) {
        found.push(`dossier cap: screenshots/${name} is ${n(size)} bytes (max ${n(caps.screenshots?.max_bytes ?? 0)})`);
      }
      const head = Buffer.alloc(8);
      const fd = openSync(join(shotsDir, name), 'r');
      try { readSync(fd, head, 0, 8, 0); } finally { closeSync(fd); }
      const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        found.push(`dossier: screenshots/${name} is neither PNG nor JPEG`);
      }
    }
  }
  return found;
}

function refusalReport(dir: string, err: Error): string {
  let found: string[] = [];
  try { found = refusalLines(dir, caps); } catch { /* keep buildDossier's message */ }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length} reasons):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

const html = readFileSync(join(out, 'game', 'index.html'), 'utf8');
const external = checkNoExternalResources(html);
if (external.length > 0) {
  console.error(`main.ts: refusing entry: ${external.join('\n  ')}`);
  process.exitCode = 1;
} else {
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
    console.log(`dossier.json written to ${out} (${lstatSync(join(out, 'dossier.json')).size} bytes)`);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(refusalReport(out, err));
    process.exitCode = 1;
  }
}
