// Tiny static file server for local play and tests (no dependencies).
// node tools/serve.js [port]   -> http://localhost:8080/
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(import.meta.url), '../..');
const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.md': 'text/plain',
};

export function serve(port = 8080) {
  const server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = normalize(join(ROOT, path.endsWith('/') ? path + 'index.html' : path));
    if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    try {
      const body = await readFile(file);
      const part = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');                  // a piece of a file, as browsers ask for music
      if (part && Number(part[1]) < body.length) {
        const a = Number(part[1]), b = Math.min(part[2] ? Number(part[2]) : Infinity, body.length - 1);
        res.writeHead(206, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'content-range': `bytes ${a}-${b}/${body.length}`, 'accept-ranges': 'bytes', 'cache-control': 'no-store' }).end(body.subarray(a, b + 1)); return;
      }
      res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store', 'accept-ranges': 'bytes' });
      res.end(body);
    } catch {
      res.writeHead(404).end('not found');
    }
  });
  return new Promise(ok => server.listen(port, '127.0.0.1', () => ok(server)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.argv[2]) || 8080;
  serve(port).then(() => console.log(`http://localhost:${port}/`));
}
