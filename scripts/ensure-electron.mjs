// electron@45.5.0 no longer ships a postinstall script: `npm install` only
// installs the JS wrapper and never downloads the Electron binary. This
// postinstall step makes sure node_modules/electron/dist/electron.exe exists,
// triggering Electron's own install.js when it is missing.
//
// Set ELECTRON_SKIP_BINARY_DOWNLOAD=1 to skip the download (then run
// `node node_modules/electron/install.js` manually later).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const electronDir = path.join(ROOT, 'node_modules', 'electron');
const distExe = path.join(electronDir, 'dist', process.platform === 'win32' ? 'electron.exe' : 'electron');

if (fs.existsSync(distExe)) process.exit(0);

if (process.env.ELECTRON_SKIP_BINARY_DOWNLOAD) {
  console.warn('[electron] binary download skipped (ELECTRON_SKIP_BINARY_DOWNLOAD is set).');
  console.warn('[electron] Run `node node_modules/electron/install.js` before starting the app.');
  process.exit(0);
}

const installJs = path.join(electronDir, 'install.js');
if (!fs.existsSync(installJs)) {
  console.warn('[electron] node_modules/electron/install.js not found — run `npm install` first.');
  process.exit(0);
}

console.log('[electron] binary not found, downloading via node_modules/electron/install.js ...');
const r = spawnSync(process.execPath, [installJs], { stdio: 'inherit', cwd: ROOT });
if (r.status !== 0 || !fs.existsSync(distExe)) {
  console.warn('[electron] download failed or incomplete.');
  console.warn('[electron] Retry: node node_modules/electron/install.js');
  console.warn('[electron] Or download electron-v45.5.0-win32-x64.zip manually from GitHub Releases, extract it to node_modules/electron/dist and write "electron.exe" to node_modules/electron/path.txt.');
}
// Never fail `npm install` itself: the app still needs model setup, and a
// network hiccup can be retried without reinstalling all dependencies.
process.exit(0);
