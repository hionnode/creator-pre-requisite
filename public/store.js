// Two places to keep your work, with the same five functions:
// a folder on your computer (through server.js), or this browser (on Cloudflare).
async function call(path, options) {
  const res = await fetch(path, options);
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `The server answered ${res.status}.`);
  return res;
}

const folder = {
  where: 'Saved in the data folder on this computer.',
  list: async () => (await call('/api/items')).json(),
  put: (item) => call(`/api/items/${item.id}`, { method: 'PUT', body: JSON.stringify(item) }),
  remove: (id) => call(`/api/items/${id}`, { method: 'DELETE' }),
  putImage: (id, blob) => call(`/api/images/${id}`, { method: 'PUT', body: blob }),
  getImage: async (id) => (await call(`/api/images/${id}`)).blob(),
  removeImage: (id) => call(`/api/images/${id}`, { method: 'DELETE' }),
};

function browser() {
  const open = new Promise((ok, no) => {
    const req = indexedDB.open('creator-pre-requisite', 1);
    req.onupgradeneeded = () => { req.result.createObjectStore('items', { keyPath: 'id' }); req.result.createObjectStore('images'); };
    req.onsuccess = () => ok(req.result);
    req.onerror = () => no(req.error);
  });
  const run = async (name, mode, work) => {
    const tx = (await open).transaction(name, mode);
    const req = work(tx.objectStore(name));
    return new Promise((ok, no) => { tx.oncomplete = () => ok(req.result); tx.onerror = tx.onabort = () => no(tx.error); });
  };
  return {
    where: 'Saved in this browser only. Clearing site data deletes it, so download a backup.',
    list: () => run('items', 'readonly', (s) => s.getAll()),
    put: (item) => run('items', 'readwrite', (s) => s.put(item)),
    remove: (id) => run('items', 'readwrite', (s) => s.delete(id)),
    putImage: (id, blob) => run('images', 'readwrite', (s) => s.put(blob, id)),
    getImage: (id) => run('images', 'readonly', (s) => s.get(id)),
    removeImage: (id) => run('images', 'readwrite', (s) => s.delete(id)),
  };
}

export const openStore = (config) => (config.storage === 'folder' ? folder : browser());
