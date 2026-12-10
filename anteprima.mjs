import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { extname, resolve, sep } from 'node:path';

const root = fileURLToPath(new URL('.', import.meta.url));
const types = {'.json':'application/json; charset=utf-8','.xml':'application/xml; charset=utf-8','.txt':'text/plain; charset=utf-8','.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.avif':'image/avif','.woff2':'font/woff2','.webp':'image/webp','.jpeg':'image/jpeg','.jpg':'image/jpeg'};

createServer(async (request, response) => {
  try {
    const address = new URL(request.url, 'http://localhost');
    const pathname = decodeURIComponent(address.pathname);
    const routed = /^\/(?:notizie|stampa|album|sezioni|filmati|produzioni)\/[a-z0-9-]+\/?$/.test(pathname);
    const asset = pathname === '/' ? '/index.html' : pathname;
    const builtAsset = routed ? '/pagina.html' : asset;
    const base = routed || asset === '/stile.css' ? resolve(root,'dist') : root;
    const file = resolve(base, '.' + builtAsset);
    const type = types[extname(file)];
    if (!type || !file.startsWith(resolve(root) + sep)) {
      response.writeHead(404).end();
      return;
    }
    const content = await readFile(file);
    response.writeHead(200, {'Content-Type': type, 'Cache-Control': 'no-store'}).end(content);
  } catch {
    response.writeHead(404).end('Pagina non trovata');
  }
}).listen(5482, '127.0.0.1', () => console.log('Anteprima su http://127.0.0.1:5482'));
