// Build: bundle the renderer entry points (ESM -> IIFE) and copy HTML + the
// core runtime into dist/. The model assets stay in assets/model and are served
// by the `pet://` protocol directly, so they are never duplicated.
import esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { patchElectronIcon } from './patch-electron-icon.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dev = process.argv.includes('--dev');
const D = 'dist';

const out = (p) => path.join(ROOT, D, p);

fs.mkdirSync(out('pet'), { recursive: true });
fs.mkdirSync(out('settings'), { recursive: true });
fs.mkdirSync(out('vendor'), { recursive: true });

const common = {
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: ['chrome120'],
  sourcemap: dev ? 'inline' : false,
  minify: !dev,
  loader: { '.json': 'json' },
  logLevel: 'info'
};

await esbuild.build({
  ...common,
  entryPoints: [path.join(ROOT, 'src/renderer/pet/main.js')],
  outfile: out('pet/pet.bundle.js')
});

await esbuild.build({
  ...common,
  entryPoints: [path.join(ROOT, 'src/renderer/settings/main.js')],
  outfile: out('settings/settings.bundle.js')
});

// Copy static files.
fs.copyFileSync(path.join(ROOT, 'src/renderer/pet/index.html'), out('pet/index.html'));
fs.copyFileSync(path.join(ROOT, 'src/renderer/settings/index.html'), out('settings/index.html'));

// Copy the Cubism Core runtime so the pet page can load it before the bundle.
const coreSrc = path.join(ROOT, 'resources/vendor/live2dcubismcore.min.js');
if (fs.existsSync(coreSrc)) {
  fs.copyFileSync(coreSrc, out('vendor/live2dcubismcore.min.js'));
} else {
  console.warn('[build] Cubism Core not found at resources/vendor/live2dcubismcore.min.js');
}

console.log('build complete -> dist/');

// Also patch electron.exe's embedded icon so Task Manager / Alt-Tab show the pet
// icon instead of Electron's (idempotent; skipped when already patched).
await patchElectronIcon();
