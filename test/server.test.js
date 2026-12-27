import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { makeServer } from '../server.js';

let dir, server, base;
before(async () => {
  dir = await mkdtemp(join(tmpdir(), 'cpr-'));
  server = await makeServer(dir);
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => { server.closeAllConnections(); server.close(); await rm(dir, { recursive: true }); });
const put = (path, body, origin = base) => fetch(base + path, { method: 'PUT', body, headers: { origin } });

test('saves, lists and deletes an item', async () => {
  const item = { id: 'item-0001', kind: 'idea', title: 'नमस्ते' };
  assert.equal((await put('/api/items/item-0001', JSON.stringify(item))).status, 204);
  assert.deepEqual(await (await fetch(`${base}/api/items`)).json(), [item]);
  assert.equal((await fetch(`${base}/api/items/item-0001`, { method: 'DELETE', headers: { origin: base } })).status, 204);
  assert.deepEqual(await readdir(join(dir, 'items')), []);
});
test('refuses changes from another website', async () => {
  assert.equal((await put('/api/items/item-0002', '{"id":"item-0002"}', 'https://example.com')).status, 403);
});
test('refuses a different host name', async () => {
  const status = await new Promise((ok, no) => request(`${base}/api/items`, { headers: { host: 'example.com' } }, (r) => { r.resume(); ok(r.statusCode); }).on('error', no).end());
  assert.equal(status, 403);
});
test('refuses bad ids, bad pictures and oversized items', async () => {
  assert.equal((await put('/api/items/..%2F..%2Fconfig', '{}')).status, 404);
  assert.equal((await put('/api/items/BAD_ID', '{}')).status, 400);
  assert.equal((await put('/api/images/item-0003', 'not a picture')).status, 415);
  const big = await put('/api/items/item-0004', 'x'.repeat(1_100_000)).then((r) => r.status, () => 'closed');
  assert.ok([413, 'closed'].includes(big));
  assert.deepEqual(await readdir(join(dir, 'items')), []);
});
test('never serves files outside public', async () => {
  for (const p of ['/..%2Fserver.js', '/..%2Fdata%2Fconfig.json', '/%2e%2e/package.json', '/data/config.json']) assert.equal((await fetch(base + p)).status, 404, p);
});
test('your config adds to the defaults', async () => {
  await writeFile(join(dir, 'config.json'), JSON.stringify({ targets: { idea: 5 } }));
  const c = await (await fetch(`${base}/config.json`)).json();
  assert.equal(c.storage, 'folder'); assert.equal(c.targets.idea, 5); assert.equal(c.targets.take, 30);
});
