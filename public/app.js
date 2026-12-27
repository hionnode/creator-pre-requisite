import { openStore } from './store.js';
import { byTime, dayOf, daysKept, itemProblems, plan, promptFor, safeUrl } from './logic.js';

const main = document.getElementById('main');
const toastBox = document.getElementById('toast');
let config, store, items = [];
let small = false, picked = null, skip = 0, shownDay = dayOf();
let imageUrls = [];

function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else if (v === true) el.setAttribute(k, '');
    else if (v !== false && v != null) el.setAttribute(k, v);
  }
  el.append(...kids.flat().filter((k) => k != null && k !== false));
  return el;
}

let toastTimer;
function toast(text, bad = false) {
  toastBox.replaceChildren(h('div', { class: bad ? 'bad' : '' }, text));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastBox.replaceChildren(), bad ? 8000 : 3000);
}

// Half-written text survives a page change or a reload until it is saved.
const draftKey = (name) => `draft:${name}`;
function field(tag, name, props = {}) {
  const el = h(tag, { name, value: localStorage.getItem(draftKey(name)) ?? '', ...props });
  el.addEventListener('input', () => localStorage.setItem(draftKey(name), el.value));
  return el;
}
const clearDrafts = (...names) => names.forEach((n) => localStorage.removeItem(draftKey(n)));

async function add(kind, fields, picture) {
  const item = { id: crypto.randomUUID(), kind, date: dayOf(), at: new Date().toISOString(), ...fields };
  if (picture) { await store.putImage(item.id, picture); item.image = true; }
  await store.put(item);
  items.push(item);
}

async function remove(item, what) {
  if (!confirm(`Delete this ${what}? This can't be undone.`)) return;
  try {
    await store.remove(item.id);
    items = items.filter((i) => i !== item);
    if (item.image) await store.removeImage(item.id);
    render();
  } catch (e) { toast(`Not deleted. ${e.message}`, true); }
}

// Runs a form once, keeps what was typed if saving fails.
function onSave(work, message) {
  return async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const buttons = [...form.querySelectorAll('button')];
    const data = new FormData(form, event.submitter);
    buttons.forEach((b) => { b.disabled = true; });
    try { await work(data); picked = null; render(); main.focus(); toast(message); }
    catch (e) { buttons.forEach((b) => { b.disabled = false; }); toast(`Not saved. ${e.message}`, true); }
  };
}

async function shrink(file) {
  let bitmap;
  try { bitmap = await createImageBitmap(file); } catch { throw new Error('This browser cannot open that picture. Try a JPEG or PNG.'); }
  const scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
  const canvas = h('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('The picture could not be made smaller.'))), 'image/jpeg', 0.85));
}

const choice = (name, value, text, props = {}) => h('div', { class: 'choice' }, h('input', { type: 'radio', name, value, 'aria-label': text, ...props }), h('span', { 'aria-hidden': 'true' }, text));

function saveForm() {
  return h('form', { onsubmit: onSave(async (d) => {
    const link = d.get('link').trim();
    if (link && !safeUrl(link)) throw new Error('The link should start with http:// or https://');
    const file = d.get('picture');
    await add('save', { title: d.get('what').trim(), why: d.get('why').trim(), link, aspect: d.get('aspect'), verdict: d.get('verdict') }, file.size ? await shrink(file) : null);
    clearDrafts('what', 'why', 'link');
  }, 'On your wall') },
  h('label', {}, 'What is it?', field('input', 'what', { required: true, maxlength: 200 })),
  h('label', {}, 'Why does it work, or not?', field('input', 'why', { required: true, maxlength: 1000 })),
  h('div', { class: 'two' },
    h('label', {}, 'Link (optional)', field('input', 'link', { inputmode: 'url' })),
    h('label', {}, 'Picture (optional)', h('input', { type: 'file', name: 'picture', accept: 'image/*' }))),
  h('label', {}, 'What does it train?', h('select', { name: 'aspect' }, config.aspects.map((a) => h('option', {}, a)))),
  h('div', { class: 'row' }, h('button', { class: 'primary', name: 'verdict', value: 'love' }, 'Love it'), h('button', { name: 'verdict', value: 'slop' }, 'Slop')));
}

function toolLink(name, text) {
  const tool = config.tools[name];
  const url = safeUrl(tool?.url);
  if (!url) return null;
  return h('div', {}, h('a', { class: 'btn', href: url, target: '_blank', rel: 'noopener' }, text),
    tool.start && h('p', { class: 'small muted' }, 'Page not opening? Start it first: ', h('code', {}, tool.start)));
}

const FORMS = {
  save: saveForm,
  page() {
    const tool = toolLink('write', 'Open your writing tool');
    const idea = h('p', { class: 'ask' }, promptFor(config.prompts, dayOf(), skip));
    return h('div', { class: 'card' }, h('span', { class: 'label' }, 'An idea, if you need one'), idea,
      h('div', { class: 'row' }, h('button', { class: 'plain', type: 'button', onclick: () => { skip += 1; idea.textContent = promptFor(config.prompts, dayOf(), skip); } }, 'Another idea')),
      tool,
      h('form', { onsubmit: onSave(async (d) => { await add('page', { title: d.get('title').trim(), text: d.get('text') }); clearDrafts('title', 'text'); }, 'Page kept') },
        h('label', {}, 'What was the page about?', field('input', 'title', { required: true, maxlength: 200 })),
        h('label', {}, tool ? 'Your page (optional, if you wrote it elsewhere)' : 'Your page', field('textarea', 'text', { required: !tool })),
        h('div', {}, h('button', { class: 'primary' }, 'Page is done'))));
  },
  speak: () => h('div', { class: 'card' }, toolLink('speak', 'Open your recorder'),
    h('p', { class: 'muted' }, 'Lose your place? Say so out loud and keep going to the end.'),
    h('form', { onsubmit: onSave(() => add('speak', {}), 'Said out loud') }, h('div', {}, h('button', { class: 'primary' }, 'I said it out loud')))),
  take: () => h('form', { onsubmit: onSave(async (d) => { await add('take', { title: d.get('about').trim(), nerves: Number(d.get('nerves')), file: d.get('file').trim() }); clearDrafts('about', 'file'); }, 'Take kept') },
    h('fieldset', {}, h('legend', {}, 'Before you record: how nervous are you?'),
      h('div', { class: 'scale' }, Array.from({ length: 10 }, (_, i) => choice('nerves', i + 1, String(i + 1), { required: true }))),
      h('p', { class: 'small muted' }, '1 is calm, 10 is terrified.')),
    h('label', {}, 'What was it about?', field('input', 'about', { required: true, maxlength: 200 })),
    h('label', {}, 'Where is the video? (optional)', field('input', 'file', { placeholder: 'File name or folder', maxlength: 500 })),
    h('div', {}, h('button', { class: 'primary' }, 'Keep this take'))),
};

function today() {
  const { steps, next } = plan(items, dayOf(), small);
  const step = steps.find((s) => s.kind === picked && !s.done) ?? next;
  const kept = daysKept(items);
  const date = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const early = config.start && dayOf() < config.start;
  return [
    h('div', { class: 'row spread' }, h('span', { class: 'label' }, date), h('button', { class: 'plain', onclick: () => { small = !small; picked = null; render(); } }, small ? 'Do the full day' : 'Bad day? Do the small version')),
    h('div', { class: 'today' },
      h('section', { class: 'card mine' }, step
        ? [h('span', { class: 'label' }, step.time), h('h1', {}, step === next ? `Next: ${step.name.toLowerCase()}` : step.name), h('p', { class: 'ask' }, step.ask), FORMS[step.kind]()]
        : [h('h1', {}, 'Done for today'), h('p', { class: 'ask' }, 'Everything you made is saved. Come back tomorrow.')]),
      h('aside', { class: 'card lab' }, h('h2', {}, small ? 'The small version' : 'Today'),
        h('ul', { class: 'steps' }, steps.map((s) => h('li', {}, h('button', { class: s.done ? 'done' : s === step ? 'here' : '', disabled: s.done, 'aria-current': s === step ? 'step' : null, onclick: () => { picked = s.kind; render(); } }, h('span', {}, s.name), h('span', {}, s.done ? 'done' : s.time))))),
        h('p', { class: 'muted' }, kept ? `${kept} ${kept === 1 ? 'day' : 'days'} kept so far.` : early ? 'Your month has not started yet. Early practice still counts.' : 'One save and one take make a day.'))),
  ];
}

function picture(item) {
  const img = h('img', { class: 'shot', alt: item.title, hidden: true });
  store.getImage(item.id).then((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    if (!main.contains(img)) return URL.revokeObjectURL(url);
    imageUrls.push(url); img.src = url; img.hidden = false;
  }).catch((e) => toast(`A picture could not be opened. ${e.message}`, true));
  return img;
}

function wall() {
  const saves = items.filter((i) => i.kind === 'save').sort(byTime).reverse();
  const cards = h('div', { class: 'wall' });
  const draw = (aspect) => cards.replaceChildren(...saves.filter((s) => !aspect || s.aspect === aspect).map((s) => h('article', { class: 'card mine' },
    s.image && picture(s), h('span', { class: `tag ${s.verdict === 'love' ? 'love' : 'slop'}` }, `${s.verdict === 'love' ? 'Love it' : 'Slop'} · ${s.aspect}`),
    h('h2', {}, s.title), h('p', {}, s.why),
    h('div', { class: 'row spread' }, safeUrl(s.link) ? h('a', { href: safeUrl(s.link), target: '_blank', rel: 'noopener noreferrer' }, 'Open link') : h('span', { class: 'small muted' }, s.date), h('button', { class: 'plain', onclick: () => remove(s, 'save') }, 'Delete')))));
  const filter = h('select', { onchange: (e) => draw(e.target.value) }, h('option', { value: '' }, `Everything (${saves.length})`),
    config.aspects.map((a) => h('option', { value: a }, `${a} (${saves.filter((s) => s.aspect === a).length})`)));
  queueMicrotask(() => draw(''));
  return [h('h1', {}, 'Taste wall'), h('p', { class: 'ask' }, 'Save things you love and things that annoy you. The reason is what trains your eye.'),
    h('details', { class: 'card', open: !saves.length }, h('summary', {}, 'Add one'), saveForm()),
    saves.length ? h('label', {}, 'Show', filter) : h('p', { class: 'muted' }, 'Your saves will appear here.'), cards];
}

const NAMES = { idea: 'Ideas', page: 'Rough pages', take: 'Takes', save: 'Saved things' };
function bank() {
  const of = (kind) => items.filter((i) => i.kind === kind).sort(byTime).reverse();
  const row = (i, what, extra) => h('li', {}, h('div', {}, i.text ? h('details', {}, h('summary', {}, i.title), h('p', { class: 'text' }, i.text)) : i.title, extra && h('p', { class: 'small muted' }, extra)), h('button', { class: 'plain', 'aria-label': `Delete ${i.title}`, onclick: () => remove(i, what) }, 'Delete'));
  const list = (kind, what, empty, extra = () => '') => of(kind).length ? h('ul', { class: 'list' }, of(kind).map((i) => row(i, what, extra(i)))) : h('p', { class: 'muted' }, empty);
  const takes = of('take');
  return [h('h1', {}, 'Your bank'),
    h('section', { class: 'card lab' }, h('h2', {}, config.end ? `Goals for ${new Date(`${config.end}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}` : 'Goals'),
      Object.entries(NAMES).map(([kind, name]) => { const n = of(kind).length, goal = config.targets[kind] || 1; const fill = h('div', { class: 'fill' }); fill.style.width = `${Math.min(100, (n / goal) * 100)}%`; return h('div', { class: 'meter' }, h('span', {}, name), h('div', { class: 'track' }, fill), h('span', { class: 'num' }, `${n} / ${goal}`)); })),
    h('div', { class: 'two' },
      h('section', { class: 'card mine' }, h('h2', {}, 'Ideas'),
        h('form', { onsubmit: onSave(async (d) => { await add('idea', { title: d.get('idea').trim() }); clearDrafts('idea'); }, 'Idea kept') }, h('label', {}, 'One idea, one line', field('input', 'idea', { required: true, maxlength: 500 })), h('div', {}, h('button', { class: 'primary' }, 'Keep idea'))),
        list('idea', 'idea', 'No ideas yet.')),
      h('section', { class: 'card mine' }, h('h2', {}, 'Rough pages'), list('page', 'page', 'Pages you finish appear here.', (i) => i.date)),
      h('section', { class: 'card mine' }, h('h2', {}, 'Takes'), takes.length > 1 && h('p', {}, `Nerves: ${takes.at(-1).nerves} before your first take, ${takes[0].nerves} before your latest.`),
        list('take', 'take', 'Takes you keep appear here.', (i) => `${i.date} · nerves ${i.nerves}${i.file ? ` · ${i.file}` : ''}`))),
    h('section', { class: 'card' }, h('h2', {}, 'Backup'), h('p', {}, store.where),
      h('div', { class: 'row' }, h('button', { onclick: backup }, 'Download a backup')),
      h('label', {}, 'Restore from a backup', h('input', { type: 'file', accept: '.json,application/json', onchange: restore })),
      h('p', { class: 'small muted' }, 'Restoring adds to what is here. It deletes nothing.'))];
}

const toDataUrl = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
function fromDataUrl(text) {
  const [head, data] = String(text).split(',');
  if (head !== 'data:image/jpeg;base64') throw new Error('A picture in this backup is not a JPEG.');
  return new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type: 'image/jpeg' });
}

async function backup() {
  try {
    const images = {};
    for (const i of items.filter((x) => x.image)) images[i.id] = await toDataUrl(await store.getImage(i.id));
    const url = URL.createObjectURL(new Blob([JSON.stringify({ app: 'creator-pre-requisite', version: 1, items, images })], { type: 'application/json' }));
    h('a', { href: url, download: `creator-pre-requisite-${dayOf()}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  } catch (e) { toast(`No backup made. ${e.message}`, true); }
}

async function restore(event) {
  try {
    const file = event.target.files[0];
    if (!file) return;
    const data = JSON.parse(await file.text());
    if (data.app !== 'creator-pre-requisite' || !Array.isArray(data.items)) throw new Error('That file is not a backup from this app.');
    const have = new Set(items.map((i) => i.id));
    const fresh = data.items.filter((i) => !have.has(i.id));
    if (fresh.some((i) => itemProblems(i).length)) throw new Error('That backup is damaged, so nothing was added.');
    for (const i of fresh) {
      if (i.image) await store.putImage(i.id, fromDataUrl(data.images?.[i.id]));
      await store.put(i);
      items.push(i);
    }
    render(); toast(`${fresh.length} added`);
  } catch (e) { toast(`Restore stopped. ${e.message}`, true); }
}

const PAGES = { '#/': today, '#/wall': wall, '#/bank': bank };
function render() {
  imageUrls.forEach((u) => URL.revokeObjectURL(u));
  imageUrls = [];
  shownDay = dayOf();
  const here = PAGES[location.hash] ? location.hash : '#/';
  document.querySelectorAll('nav a').forEach((a) => (a.getAttribute('href') === here ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  main.replaceChildren(...PAGES[here]().flat().filter(Boolean));
}

window.addEventListener('hashchange', () => { picked = null; render(); window.scrollTo(0, 0); main.focus(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && store && shownDay !== dayOf()) { small = false; picked = null; render(); } });

try {
  const res = await fetch('config.json');
  if (!res.ok) throw new Error(`Settings answered ${res.status}.`);
  config = await res.json();
  store = openStore(config);
  items = await store.list();
  render();
} catch (e) {
  main.replaceChildren(h('h1', {}, 'This did not open'), h('p', {}, e.message), h('p', {}, 'Your saved work has not been changed. If you run this on your computer, start it with ', h('code', {}, 'npm start'), ' and reload.'));
}
