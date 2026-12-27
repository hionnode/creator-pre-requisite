// Reads the data folder and names anything the app can't use. It changes nothing.
import { readFile, readdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { configProblems, itemProblems } from './public/logic.js';

const here = dirname(fileURLToPath(import.meta.url));
const dir = resolve(process.env.DATA_DIR || join(here, 'data'));
const problems = [];
const missing = (e) => e.code === 'ENOENT';
const defaults = JSON.parse(await readFile(join(here, 'public', 'config.json'), 'utf8'));
let mine = {};
try {
  mine = JSON.parse(await readFile(join(dir, 'config.json'), 'utf8'));
  problems.push(...configProblems(mine).map((p) => `config.json: ${p}`));
} catch (e) { if (!missing(e)) problems.push(`config.json: ${e.message}`); }

const names = (await readdir(join(dir, 'items')).catch((e) => { if (missing(e)) return []; throw e; })).filter((n) => n.endsWith('.json'));
for (const name of names) {
  try {
    const item = JSON.parse(await readFile(join(dir, 'items', name), 'utf8'));
    problems.push(...itemProblems(item).map((p) => `items/${name}: ${p}`));
    if (`${item?.id}.json` !== name) problems.push(`items/${name}: the file name should be the id`);
    const aspects = Array.isArray(mine?.aspects) ? mine.aspects : defaults.aspects;
    if (item?.kind === 'save' && !aspects.includes(item.aspect)) problems.push(`items/${name}: "${item.aspect}" is not in your aspects`);
  } catch (e) { problems.push(`items/${name}: ${e.message}`); }
}
console.log(problems.length ? `Fix these in ${dir}:\n- ${problems.join('\n- ')}` : `All good: ${names.length} saved ${names.length === 1 ? 'item' : 'items'} in ${dir}`);
process.exitCode = problems.length ? 1 : 0;
