import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';

/* Dev server only: the live site publishes Gniazdo LAB next to this page at /lab/ (see
   .github/workflows/deploy.yml). Here the same address serves the files from ../lab, so the
   link on the booking screen opens the real lab page and not this page again. */
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json',
  '.otf': 'font/otf', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json',
};
const siteRoot = path.resolve(__dirname, '..');
const serveLab = (): Plugin => ({
  name: 'serve-lab',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const url = (req.url ?? '').split('?')[0];
      // /lab/ itself, and the site's shared /assets/ the lab page loads (its fonts)
      if (!url.startsWith('/lab/') && url !== '/lab' && !url.startsWith('/assets/')) return next();
      if (url === '/lab') { res.statusCode = 302; res.setHeader('Location', '/lab/'); return res.end(); }
      const file = path.join(siteRoot, decodeURIComponent(url.endsWith('/') ? `${url}index.html` : url));
      if (!file.startsWith(siteRoot) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return next();
      res.setHeader('Content-Type', TYPES[path.extname(file)] ?? 'application/octet-stream');
      res.setHeader('Cache-Control', 'no-store'); // always the file as it is now
      fs.createReadStream(file).pipe(res);
    });
  },
});

// base './' so the built folder also works when opened from any sub-path
export default defineConfig({ plugins: [react(), serveLab()], base: './' });
