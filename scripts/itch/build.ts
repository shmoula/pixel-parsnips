/**
 * 030 (D2) — `npm run build:itch`: the itch.io HTML5 upload.
 *
 * itch.io serves a web game from a subpath inside an iframe, so the build must
 * use relative asset paths (`base: './'`). The Vercel build (`npm run build`,
 * absolute base, `dist/`) is left untouched; this one goes to `dist-itch/` and is
 * zipped with `index.html` at the archive root, as itch.io requires.
 *
 * See docs/itch-build.md for upload settings and the in-embed check-list.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { build, loadEnv } from 'vite';
import { createZip, type ZipEntry } from './zip';

const OUT_DIR = 'dist-itch';
const ZIP_PATH = 'release/pixel-parsnips-itch.zip';

function shortSha(): string {
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD']).toString().trim();
  } catch {
    return 'nogit';
  }
}

function listFiles(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? listFiles(full) : [full];
  });
}

/** A `src` / `href` attribute and its value: double-quoted, single-quoted or unquoted. */
const URL_ATTR = /\b(?:src|href)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi;

/** Any root-absolute `src` / `href` (`/…`, not `//host`) would 404 under itch's subpath. */
export function findAbsoluteRefs(html: string): string[] {
  return [...html.matchAll(URL_ATTR)]
    .map(m => m[1] ?? m[2] ?? m[3])
    .filter(value => value.startsWith('/') && !value.startsWith('//'));
}

async function main(): Promise<void> {
  // Stamp the build so its events are told apart from a local 'dev' build.
  // process.env beats .env files in Vite's env loading.
  const version = `itch-${shortSha()}`;
  process.env.VITE_APP_VERSION = version;

  if (!loadEnv('production', process.cwd(), 'VITE_').VITE_POSTHOG_KEY) {
    console.warn('[build:itch] VITE_POSTHOG_KEY is not set: this build will send no analytics.');
  }

  await build({ base: './', build: { outDir: OUT_DIR, emptyOutDir: true } });

  const html = readFileSync(join(OUT_DIR, 'index.html'), 'utf8');
  const absolute = findAbsoluteRefs(html);
  if (absolute.length > 0) {
    throw new Error(`[build:itch] index.html still has absolute paths: ${absolute.join(', ')}`);
  }

  const entries: ZipEntry[] = listFiles(OUT_DIR)
    .map(file => ({ name: relative(OUT_DIR, file).split(sep).join('/'), data: readFileSync(file) }))
    // index.html first, then the rest in a stable order.
    .sort((a, b) => (a.name === 'index.html' ? -1 : b.name === 'index.html' ? 1 : a.name.localeCompare(b.name)));

  mkdirSync(dirname(ZIP_PATH), { recursive: true });
  const zip = createZip(entries);
  writeFileSync(ZIP_PATH, zip);
  console.log(`[build:itch] ${version}: ${entries.length} files, ${(zip.length / 1024).toFixed(0)} KB → ${ZIP_PATH}`);
}

// Run only as a script, so tests can import the helpers.
if (process.argv[1] && /build\.ts$/.test(process.argv[1])) {
  main().catch(err => {
    console.error(err);
    process.exit(1);
  });
}
