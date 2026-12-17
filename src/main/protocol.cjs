// Registers the custom `pet://` protocol which serves the renderer + assets from disk.
// The Live2D library loads resources over XHR, which requires a real origin -> a custom
// privileged scheme works reliably under file:// restrictions and inside an asar archive.
const { protocol } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.moc3': 'application/octet-stream',
  '.woff2': 'font/woff2'
};

function registerScheme() {
  protocol.registerSchemesAsPrivileged([{
    scheme: 'pet',
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true }
  }]);
}

function serveApp(rootDir) {
  const root = path.resolve(rootDir);
  protocol.handle('pet', async (request) => {
    try {
      const url = new URL(request.url);
      let rel = decodeURIComponent(url.pathname).replace(/^\/+/, '');
      if (!rel) rel = 'src/renderer/pet/index.html';
      const abs = path.resolve(root, rel);
      if (abs !== root && !abs.startsWith(root + path.sep)) return new Response('Forbidden', { status: 403 });
      const data = await fs.promises.readFile(abs);
      const type = MIME[path.extname(abs).toLowerCase()] || 'application/octet-stream';
      return new Response(data, { status: 200, headers: { 'content-type': type, 'cache-control': 'no-store' } });
    } catch (err) {
      return new Response('Not found: ' + err.message, { status: 404 });
    }
  });
}

module.exports = { registerScheme, serveApp };
