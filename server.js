// Local server. It listens on this computer only and keeps your work in data/.
import { createServer } from 'node:http';
import { mkdir, readFile, readdir, rename, unlink, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const PUBLIC = join(HERE, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml' };
const ID = /^[a-z0-9-]{8,64}$/;
const MAX = { items: 1_000_000, images: 5_000_000 };

class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }

async function body(req, limit) {
  const parts = [];
  let size = 0;
  for await (const part of req) {
    size += part.length;
    if (size > limit) throw new HttpError(413, 'That is too big to save.');
    parts.push(part);
  }
  return Buffer.concat(parts);
}

// Write to a second file first, so a crash can't leave half a file behind.
async function save(path, content) {
  const temp = `${path}.${randomUUID()}.tmp`;
  await writeFile(temp, content);
  await rename(temp, path);
}

async function readJson(path, missing) {
  try { return JSON.parse(await readFile(path, 'utf8')); }
  catch (e) {
    if (e.code === 'ENOENT') return missing;
    throw new HttpError(500, `Could not read ${path}: ${e.message}`);
  }
}

export async function makeServer(dataDir) {
  const items = join(dataDir, 'items');
  const images = join(dataDir, 'images');
  await mkdir(items, { recursive: true });
  await mkdir(images, { recursive: true });

  async function config() {
    const base = await readJson(join(PUBLIC, 'config.json'), {});
    const mine = await readJson(join(dataDir, 'config.json'), {});
    return { ...base, ...mine, targets: { ...base.targets, ...mine.targets }, tools: { ...base.tools, ...mine.tools }, storage: 'folder' };
  }

  async function handle(req, res) {
    const send = (status, content = '', type = TYPES['.json']) => { res.writeHead(status, { 'content-type': type }); res.end(content); };
    const json = (value) => send(200, JSON.stringify(value));

    // Other websites must not be able to read or change your work.
    const port = req.socket.localPort;
    if (![`localhost:${port}`, `127.0.0.1:${port}`].includes(req.headers.host)) throw new HttpError(403, 'Open this from localhost.');
    const write = req.method !== 'GET' && req.method !== 'HEAD';
    if (write && req.headers.origin !== `http://${req.headers.host}`) throw new HttpError(403, 'Changes must come from the app itself.');

    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (path === '/config.json' && !write) return json(await config());

    if (path === '/api/items' && !write) {
      const names = (await readdir(items)).filter((n) => n.endsWith('.json'));
      return json(await Promise.all(names.map((n) => readJson(join(items, n)))));
    }

    const match = path.match(/^\/api\/(items|images)\/([^/]+)$/);
    if (match) {
      const [, kind, id] = match;
      if (!ID.test(id)) throw new HttpError(400, 'Bad id.');
      const file = kind === 'items' ? join(items, `${id}.json`) : join(images, `${id}.jpg`);
      if (req.method === 'PUT') {
        const content = await body(req, MAX[kind]);
        if (kind === 'items') {
          let item;
          try { item = JSON.parse(content); } catch { throw new HttpError(400, 'That is not valid JSON.'); }
          if (item?.id !== id) throw new HttpError(400, 'The id does not match.');
          await save(file, JSON.stringify(item, null, 2));
        } else {
          if (content[0] !== 0xff || content[1] !== 0xd8) throw new HttpError(415, 'Pictures must be JPEG.');
          await save(file, content);
        }
        return send(204);
      }
      if (req.method === 'DELETE') {
        await unlink(file).catch((e) => { if (e.code !== 'ENOENT') throw e; });
        return send(204);
      }
      if (kind === 'images' && !write) return send(200, await readFile(file), 'image/jpeg');
      throw new HttpError(405, 'Not allowed.');
    }

    if (write || path.startsWith('/api/')) throw new HttpError(404, 'Not found.');
    const file = resolve(PUBLIC, `.${path === '/' ? '/index.html' : path}`);
    if (!file.startsWith(PUBLIC + sep) || !TYPES[extname(file)]) throw new HttpError(404, 'Not found.');
    send(200, await readFile(file), TYPES[extname(file)]);
  }

  return createServer((req, res) => {
    res.setHeader('content-security-policy', "default-src 'self'; img-src 'self' blob: data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('referrer-policy', 'no-referrer');
    res.setHeader('cache-control', 'no-store');
    handle(req, res).catch((e) => {
      const status = e.status ?? (e.code === 'ENOENT' ? 404 : e instanceof URIError ? 400 : 500);
      if (status === 500) console.error(e);
      if (!res.headersSent) res.writeHead(status, { 'content-type': TYPES['.json'], connection: 'close' });
      res.end(JSON.stringify({ error: e.message }));
    });
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const port = Number(process.env.PORT || 4880);
  const dataDir = resolve(process.env.DATA_DIR || join(HERE, 'data'));
  const server = await makeServer(dataDir);
  server.on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `Port ${port} is busy. Try: PORT=${port + 1} npm start` : e.message); process.exit(1); });
  server.listen(port, '127.0.0.1', () => console.log(`Open http://localhost:${port}\nYour work is saved in ${dataDir}`));
}
