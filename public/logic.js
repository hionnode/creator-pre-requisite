// Rules with no screen attached, so they can be tested on their own.
export const dayOf = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const STEPS = [
  { kind: 'save', name: 'Collect', time: '5 min', ask: 'Save one thing you love, or one that annoys you. Say why.' },
  { kind: 'page', name: 'Write', time: '20 min', ask: 'Fill one rough page. It only has to exist.' },
  { kind: 'speak', name: 'Speak', time: '10 min', ask: 'Close the page. Explain the idea out loud, right to the end.' },
  { kind: 'take', name: 'Record', time: '10 min', ask: 'Record one take on your phone. Keep it, even a bad one.' },
];
const SMALL = [STEPS[0], { ...STEPS[3], time: '60 sec', ask: 'Record 60 seconds on anything. Then you are finished for today.' }];

export function plan(items, date, small) {
  const did = new Set(items.filter((i) => i.date === date).map((i) => i.kind));
  const steps = (small ? SMALL : STEPS).map((s) => ({ ...s, done: did.has(s.kind) }));
  return { steps, next: steps.find((s) => !s.done) ?? null };
}

// A day counts with one save and one take. Missed days are never mentioned.
export function daysKept(items) {
  const days = {};
  for (const i of items) (days[i.date] ??= new Set()).add(i.kind);
  return Object.values(days).filter((k) => k.has('save') && k.has('take')).length;
}

export const promptFor = (prompts, date, skip = 0) => {
  if (!prompts.length) return '';
  const day = Math.round(Date.parse(`${date}T00:00:00Z`) / 86400000);
  return prompts[(((day + skip) % prompts.length) + prompts.length) % prompts.length];
};

export const safeUrl = (text) => { try { const u = new URL(text); return ['http:', 'https:'].includes(u.protocol) ? u.href : ''; } catch { return ''; } };
export const byTime = (a, b) => a.at.localeCompare(b.at);

const DAY = /^\d{4}-\d\d-\d\d$/;
const text = (v) => typeof v === 'string' && v.trim() !== '';

export function itemProblems(i) {
  if (!i || typeof i !== 'object' || Array.isArray(i)) return ['should be one object'];
  const out = [];
  if (!/^[a-z0-9-]{8,64}$/.test(i.id)) out.push('id should be 8 to 64 small letters, numbers or dashes');
  if (!['save', 'page', 'speak', 'take', 'idea'].includes(i.kind)) out.push('kind should be save, page, speak, take or idea');
  if (!DAY.test(i.date)) out.push('date should look like 2030-01-31');
  if (typeof i.at !== 'string' || Number.isNaN(Date.parse(i.at))) out.push('at should be a time like 2030-01-31T09:30:00.000Z');
  if (i.kind !== 'speak' && !text(i.title)) out.push('title is missing');
  if (i.kind === 'save' && !text(i.why)) out.push('why is missing');
  if (i.kind === 'save' && !['love', 'slop'].includes(i.verdict)) out.push('verdict should be love or slop');
  if (i.kind === 'take' && !(i.nerves >= 1 && i.nerves <= 10)) out.push('nerves should be 1 to 10');
  return out;
}

export function configProblems(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return ['should be one object'];
  const out = [];
  for (const k of ['start', 'end']) if (c[k] && !DAY.test(c[k])) out.push(`${k} should look like 2030-01-31`);
  if (c.start && c.end && c.end < c.start) out.push('end is before start');
  for (const k of ['prompts', 'aspects']) if (c[k] !== undefined && !(Array.isArray(c[k]) && c[k].length && c[k].every(text))) out.push(`${k} should be a list of lines`);
  for (const [k, n] of Object.entries(c.targets ?? {})) if (!['idea', 'page', 'take', 'save'].includes(k) || !(Number.isInteger(n) && n > 0)) out.push(`targets.${k} should be idea, page, take or save, with a whole number above 0`);
  for (const [k, t] of Object.entries(c.tools ?? {})) if (!['write', 'speak'].includes(k) || (t?.url && !safeUrl(t.url))) out.push(`tools.${k} should be write or speak, with a web address`);
  return out;
}
