// Build a self-contained Pages artifact without committing installed dependencies.
import { copyFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const destination = path.join(root, 'dist');
const applicationFiles = ['app.js', 'model.js', 'research.js', 'research-ui.js',
  'style.css', 'research.css', 'data/dna.json'];
const vendorFiles = ['build/three.module.js', 'build/three.core.js',
  'examples/jsm/controls/OrbitControls.js', 'LICENSE'];
const expected = new Set(['index.html', '.nojekyll', 'build-info.json', ...applicationFiles,
  ...vendorFiles.map(file => `vendor/three/${file}`)]);

async function filesUnder(directory, prefix = '') {
  let entries;
  try { entries = await readdir(directory, { withFileTypes: true }); }
  catch (error) { if (error.code === 'ENOENT') return []; throw error; }
  const files = [];
  for (const entry of entries) {
    const relative = prefix + entry.name;
    if (entry.isSymbolicLink()) throw new Error(`Build output cannot contain symlinks: ${relative}`);
    if (entry.isDirectory()) files.push(...await filesUnder(path.join(directory, entry.name), relative + '/'));
    else files.push(relative);
  }
  return files;
}

// Refuse unexpected existing files instead of deleting them or publishing them.
for (const file of await filesUnder(destination)) {
  if (!expected.has(file)) throw new Error(`Unexpected file in dist: ${file}. Review it before rebuilding.`);
}
await mkdir(destination, { recursive: true });
for (const file of applicationFiles) {
  await mkdir(path.dirname(path.join(destination, file)), { recursive: true });
  await copyFile(path.join(root, file), path.join(destination, file));
}
for (const file of vendorFiles) {
  const output = path.join(destination, 'vendor/three', file);
  await mkdir(path.dirname(output), { recursive: true });
  await copyFile(path.join(root, 'node_modules/three', file), output);
}
const sourceHTML = await readFile(path.join(root, 'index.html'), 'utf8');
if (!sourceHTML.includes('./node_modules/three/')) throw new Error('Expected development import map was not found.');
const html = sourceHTML.replaceAll('./node_modules/three/', './vendor/three/');
await writeFile(path.join(destination, 'index.html'), html);
await writeFile(path.join(destination, '.nojekyll'), '');
const three = JSON.parse(await readFile(path.join(root, 'node_modules/three/package.json'), 'utf8'));
await writeFile(path.join(destination, 'build-info.json'), JSON.stringify({
  three_version: three.version, source: 'npm package-lock.json',
  format: 'Static ES modules with relative URLs; compatible with a GitHub Pages project subpath',
  third_party_license: './vendor/three/LICENSE'
}, null, 2) + '\n');
console.log(`Built ${expected.size} whitelisted files; Three.js ${three.version}.`);
