// Verify asset closure, including the Three.js addon and its core-module import.
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../dist/', import.meta.url));
const html = await readFile(path.join(root, 'index.html'), 'utf8');
assert.ok(!html.includes('node_modules'), 'Published HTML must not depend on node_modules.');
const match = html.match(/<script type="importmap">([\s\S]*?)<\/script>/);
assert.ok(match, 'An import map must be present.');
const imports = JSON.parse(match[1]).imports;
assert.equal(imports.three, './vendor/three/build/three.module.js');
assert.equal(imports['three/addons/'], './vendor/three/examples/jsm/');

const pending = ['index.html', 'app.js', 'data/dna.json', 'vendor/three/LICENSE'];
const visited = new Set();
while (pending.length) {
  const relative = pending.pop();
  if (visited.has(relative)) continue;
  visited.add(relative);
  assert.ok(!relative.startsWith('../') && !path.isAbsolute(relative));
  const filename = path.join(root, relative);
  assert.ok((await stat(filename)).isFile(), `Missing published asset: ${relative}`);
  if (!/\.(js|html)$/.test(relative)) continue;
  const content = await readFile(filename, 'utf8');
  if (relative.endsWith('.html')) {
    for (const [, reference] of content.matchAll(/(?:src|href)="(\.\/[^"?#]+)(?:[^\"]*)"/g)) {
      if (!reference.endsWith('/')) pending.push(path.posix.normalize(reference));
    }
  } else {
    for (const [, specifier] of content.matchAll(/(?:from\s*|import\s*\()\s*['"]([^'"]+)['"]/g)) {
      const clean = specifier.split('?')[0];
      const resolved = clean === 'three' ? imports.three
        : clean.startsWith('three/addons/') ? imports['three/addons/'] + clean.slice('three/addons/'.length)
        : path.posix.join(path.posix.dirname(relative), clean);
      pending.push(path.posix.normalize(resolved));
    }
  }
}
assert.ok(visited.has('vendor/three/build/three.core.js'), 'Three.js core module must be included.');
assert.ok(visited.has('vendor/three/examples/jsm/controls/OrbitControls.js'), 'OrbitControls must be included.');
const data = JSON.parse(await readFile(path.join(root, 'data/dna.json'), 'utf8'));
assert.equal(data.accession_version, 'NC_002008.4');
console.log(`PASS: ${visited.size} linked assets resolve locally, including Three.js and OrbitControls.`);
