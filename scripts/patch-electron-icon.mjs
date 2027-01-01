// Replace the icon resource embedded in node_modules/electron/dist/electron.exe
// with the pet icon (assets/icon.ico), so Windows Task Manager / Alt-Tab / shortcuts
// show the whale instead of Electron's default atom icon. Setting the BrowserWindow
// `icon` only affects the window; Task Manager reads the executable's PE resources.
//
// Uses the pure-JS `resedit` library (no native binary, no code signing needed for
// this unsigned dev build). The patched executable is written to a temp file and
// atomically renamed over the original. A stamp file makes repeated builds cheap:
// the patch is skipped when both the exe and icon.ico are unchanged.
//
// Safe to run on non-Windows (no-op). If electron.exe is currently running it is
// locked, so the patch is skipped with a warning (the running instance keeps its
// current icon; the next build after it exits will patch).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

export async function patchElectronIcon() {
  if (process.platform !== 'win32') return;
  const distDir = path.join(ROOT, 'node_modules', 'electron', 'dist');
  const exePath = path.join(distDir, 'electron.exe');
  const icoPath = path.join(ROOT, 'assets', 'icon.ico');
  if (!fs.existsSync(exePath) || !fs.existsSync(icoPath)) return;

  const stampPath = path.join(distDir, '.whale-icon-stamp');
  const icoHash = sha256(fs.readFileSync(icoPath));
  const stampFor = (p) => {
    const st = fs.statSync(p);
    return `${icoHash}|${st.size}|${Math.round(st.mtimeMs)}`;
  };
  try {
    if (fs.readFileSync(stampPath, 'utf8') === stampFor(exePath)) return; // already patched
  } catch { /* no stamp yet */ }

  const tmpPath = exePath + '.whale-tmp';
  try {
    const PELibrary = await import('pe-library');
    const ResEdit = await import('resedit');
    const data = fs.readFileSync(exePath);
    const exe = PELibrary.NtExecutable.from(data, { ignoreCert: true });
    const res = PELibrary.NtExecutableResource.from(exe);

    // Replace every icon group with our icon (electron.exe has one group, id 1).
    const iconFile = ResEdit.Data.IconFile.from(fs.readFileSync(icoPath));
    const groups = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries);
    for (const g of groups) {
      ResEdit.Resource.IconGroupEntry.replaceIconsForResource(
        res.entries, g.id, g.lang, iconFile.icons.map((item) => item.data)
      );
    }

    // Make Task Manager's process description read "Deepseek Whale Pet" instead of
    // "Electron" (keep Electron's version numbers and copyright intact).
    const viList = ResEdit.Resource.VersionInfo.fromEntries(res.entries);
    for (const vi of viList) {
      for (const lang of vi.getAllLanguagesForStringValues()) {
        const cur = vi.getStringValues(lang);
        vi.setStringValues(lang, {
          ...cur,
          FileDescription: 'Deepseek Whale Pet',
          ProductName: 'Deepseek Whale Pet'
        });
      }
      vi.outputToResourceEntries(res.entries);
    }

    res.outputResource(exe);
    fs.writeFileSync(tmpPath, Buffer.from(exe.generate()));
    fs.renameSync(tmpPath, exePath);
    fs.writeFileSync(stampPath, stampFor(exePath));
    console.log('[icon] electron.exe icon -> assets/icon.ico (Task Manager will show the whale)');
  } catch (err) {
    try { if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath); } catch {}
    console.warn('[icon] electron.exe icon patch skipped:', err.message);
  }
}

// Allow running directly: `node scripts/patch-electron-icon.mjs`
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await patchElectronIcon();
}
