import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const listed = JSON.parse(sw.match(/const FILES = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"').replace(/,\s*\]/, ']'));
const under = (dir) => fs.readdirSync(path.join(root, dir), { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile()).map((e) => path.relative(root, path.join(e.parentPath, e.name)).replace(/\\/g, '/'));

test('the offline list names every file the app needs, and nothing that is missing', () => {
  const needed = ['./', 'index.html', 'styles.css', 'photo.css', ...under('src'), ...under('img'), ...under('fonts').filter((f) => !f.endsWith('.txt'))];
  assert.deepEqual([...listed].sort(), needed.sort());
});

test('the worker only ever removes its own caches', () => {
  assert.match(sw, /startsWith\('cvsim-'\)/); // CV Mastery shares this origin
});
