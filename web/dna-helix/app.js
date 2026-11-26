import { COLORS, helixPoint, validateDNA } from './model.js';
import { initResearch } from './research-ui.js?v=1.1';

const $ = id => document.getElementById(id);
const names = { A: 'Adenine', T: 'Thymine', C: 'Cytosine', G: 'Guanine' };
let selected = 0;
let meshes = [];
let data;

function selectPair(index) {
  selected = index;
  const pair = data.pairs[index];
  $('selected-position').textContent = pair.position_1based.toLocaleString();
  for (const [id, base] of [['selected-base', pair.reference_base], ['selected-complement', pair.complementary_base]]) {
    $(id).textContent = base;
    $(id).style.color = COLORS[base];
  }
  $('pair-description').textContent = `${names[pair.reference_base]} pairs with ${names[pair.complementary_base].toLowerCase()}.`;
  document.querySelectorAll('.base-button').forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.index) === index)));
  meshes.forEach(mesh => {
    const active = mesh.userData.index === index;
    mesh.scale.setScalar(active ? 1.4 : 1);
    mesh.material.emissiveIntensity = active ? 0.75 : 0.12;
  });
}

function populateSequence() {
  $('organism').textContent = data.organism;
  $('common-name').textContent = data.common_name;
  $('accession').textContent = data.accession_version;
  $('region').textContent = `${data.region.start_1based}–${data.region.end_1based}`;
  $('length').textContent = data.region.length_bp;
  $('gc').textContent = `${(100 * [...data.sequence_5_to_3].filter(base => base === 'G' || base === 'C').length / data.region.length_bp).toFixed(1)}%`;
  // Only allow an NCBI accession URL, even if an export is edited manually.
  $('source-link').href = `https://www.ncbi.nlm.nih.gov/nuccore/${encodeURIComponent(data.accession_version)}`;
  $('sequence-coordinate').textContent = `${data.accession_version} · ${data.region.start_1based}–${data.region.end_1based}`;
  document.documentElement.style.setProperty('--bases', data.pairs.length);
  for (const [row, key, strand] of [['reference-row', 'reference_base', 'Reference'], ['complement-row', 'complementary_base', 'Complement']]) {
    data.pairs.forEach((pair, index) => {
      const button = document.createElement('button');
      button.className = `base-button ${pair[key].toLowerCase()}`;
      button.textContent = pair[key];
      button.dataset.index = index;
      button.setAttribute('aria-label', `${strand} position ${pair.position_1based}: ${names[pair[key]]}`);
      button.addEventListener('click', () => selectPair(index));
      $(row).append(button);
    });
  }
  selectPair(0);
}

async function buildScene() {
  const THREE = await import('three');
  const { OrbitControls } = await import('three/addons/controls/OrbitControls.js');
  const container = $('scene');
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  container.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('aria-label', `${data.region.length_bp} base pairs of dog mitochondrial DNA, simplified double helix`);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
  const controls = new OrbitControls(camera, renderer.domElement);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  controls.enableDamping = !reducedMotion.matches;
  controls.enablePan = false;
  controls.autoRotate = false;
  controls.autoRotateSpeed = 0.65;
  controls.minDistance = 3;
  controls.maxDistance = 100;
  scene.add(new THREE.AmbientLight(0xc9e4ff, 1.5));
  const key = new THREE.DirectionalLight(0xffffff, 3);
  key.position.set(5, 8, 12);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x65c9ed, 2);
  fill.position.set(-6, -2, -5);
  scene.add(fill);

  const helix = new THREE.Group();
  helix.rotation.z = -0.3;
  scene.add(helix);
  const count = data.pairs.length;
  const model = data.model;
  const vector = values => new THREE.Vector3(...values);
  const position = (index, strand) => vector(helixPoint(index, count, strand, model));
  const neutralMaterial = new THREE.MeshStandardMaterial({ color: 0xa7c6d4, metalness: 0.35, roughness: 0.28 });
  const sphereGeometry = new THREE.SphereGeometry(0.145, 20, 14);
  const nodeGeometry = new THREE.SphereGeometry(0.066, 12, 8);
  const letterGroup = new THREE.Group();
  helix.add(letterGroup);
  const letterMaterials = {};

  function textMaterial(text, color = '#eff8ff') {
    const canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.font = '600 80px Consolas, monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(text, 128, 64);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return new THREE.SpriteMaterial({ map: texture, depthTest: true, transparent: true });
  }
  for (const base of 'ACGT') {
    letterMaterials[base] = textMaterial(base, '#09141d');
    // A camera-facing label intersects its sphere at the center; draw the glyph
    // as an annotation so the sphere's depth does not hide it.
    letterMaterials[base].depthTest = false;
    letterMaterials[base].depthWrite = false;
  }

  function connect(a, b, material, radius = 0.043) {
    const direction = b.clone().sub(a);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, direction.length(), 10), material);
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    helix.add(mesh);
    return mesh;
  }

  // Smooth analytic curves, rather than straight segments between widely spaced bases.
  for (let strand = 0; strand < 2; strand++) {
    class BackboneCurve extends THREE.Curve {
      getPoint(t, target = new THREE.Vector3()) {
        return target.copy(position(t * (count - 1), strand));
      }
    }
    if (count > 1) helix.add(new THREE.Mesh(new THREE.TubeGeometry(new BackboneCurve(), Math.max(30, count * 12), 0.061, 10, false), neutralMaterial));
  }

  data.pairs.forEach((pair, index) => {
    const center = new THREE.Vector3(0, position(index, 0).y, 0);
    [pair.reference_base, pair.complementary_base].forEach((base, strand) => {
      const outer = position(index, strand);
      const basePosition = outer.clone().sub(center).multiplyScalar(0.65).add(center);
      const material = new THREE.MeshStandardMaterial({ color: COLORS[base], emissive: COLORS[base], emissiveIntensity: 0.12, metalness: 0.1, roughness: 0.3 });
      // Each colored half-rung represents one base; it is not an individual bond.
      connect(center, basePosition, material, 0.047);
      connect(basePosition, outer, neutralMaterial, 0.035);
      const mesh = new THREE.Mesh(sphereGeometry, material.clone());
      mesh.position.copy(basePosition);
      mesh.userData.index = index;
      meshes.push(mesh);
      helix.add(mesh);
      const node = new THREE.Mesh(nodeGeometry, neutralMaterial);
      node.position.copy(outer);
      helix.add(node);
      const letter = new THREE.Sprite(letterMaterials[base]);
      letter.position.copy(basePosition);
      letter.scale.set(0.29, 0.145, 1);
      letterGroup.add(letter);
    });
  });

  // Reference runs from bottom (5′) to top (3′); complement is antiparallel.
  for (const [index, strand, text] of [[0, 0, '5′'], [count - 1, 0, '3′'], [0, 1, '3′'], [count - 1, 1, '5′']]) {
    const label = new THREE.Sprite(textMaterial(text));
    label.position.copy(position(index, strand));
    label.position.y += index === 0 ? -0.4 : 0.4;
    label.scale.set(0.65, 0.325, 1);
    helix.add(label);
  }

  function resetCamera() {
    controls.autoRotate = false;
    $('spin').checked = false;
    controls.target.set(0, 0, 0);
    const height = Math.max(3.5, (count - 1) * model.rise_per_base_pair_nm + 1.6);
    const width = Math.sin(0.3) * height + 2.4;
    const distance = Math.max(height / 2, width / (2 * camera.aspect)) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 1.13;
    camera.position.set(0, 0, distance);
    controls.maxDistance = Math.max(100, distance * 2);
    controls.update();
    controls.saveState();
  }
  function resize() {
    const { width, height } = container.getBoundingClientRect();
    renderer.setSize(width, height);
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
  }
  resize(); resetCamera();
  new ResizeObserver(() => { resize(); }).observe(container);
  $('reset').addEventListener('click', resetCamera);
  $('zoom-in').addEventListener('click', () => {
    camera.position.sub(controls.target).multiplyScalar(0.8).clampLength(controls.minDistance, controls.maxDistance).add(controls.target);
    controls.update();
  });
  $('zoom-out').addEventListener('click', () => {
    camera.position.sub(controls.target).multiplyScalar(1.25).clampLength(controls.minDistance, controls.maxDistance).add(controls.target);
    controls.update();
  });
  $('turn').addEventListener('click', () => {
    camera.position.sub(controls.target).applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 6).add(controls.target);
    controls.update();
  });
  $('spin').addEventListener('change', event => { controls.autoRotate = event.target.checked; });
  $('labels').addEventListener('change', event => { letterGroup.visible = event.target.checked; });
  reducedMotion.addEventListener('change', event => {
    controls.enableDamping = !event.matches;
    if (event.matches) { controls.autoRotate = false; $('spin').checked = false; }
  });

  const raycaster = new THREE.Raycaster();
  let pointerDown;
  renderer.domElement.addEventListener('pointerdown', event => { pointerDown = [event.clientX, event.clientY]; });
  renderer.domElement.addEventListener('pointerup', event => {
    if (!pointerDown || Math.hypot(event.clientX - pointerDown[0], event.clientY - pointerDown[1]) > 5) return;
    const rect = renderer.domElement.getBoundingClientRect();
    raycaster.setFromCamera(new THREE.Vector2((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1), camera);
    const hit = raycaster.intersectObjects(meshes)[0];
    if (hit) selectPair(hit.object.userData.index);
    pointerDown = null;
  });
  renderer.domElement.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    $('status').hidden = false;
    $('status').classList.add('error');
    $('status').textContent = 'The 3D graphics context was lost. Reload this page to restore the model. The sequence remains available below.';
  });
  let previous = performance.now();
  renderer.setAnimationLoop(now => {
    const delta = Math.min((now - previous) / 1000, 0.1);
    previous = now;
    if (document.hidden) return;
    controls.update(delta);
    renderer.render(scene, camera);
  });
  document.querySelectorAll('.viewport button:disabled,.inspector input:disabled').forEach(control => { control.disabled = false; });
  selectPair(selected);
  container.dataset.ready = 'true';
  $('status').hidden = true;
}

try {
  const response = await fetch('./data/dna.json', { cache: 'no-store' });
  if (!response.ok) throw new Error(`Sequence JSON could not be loaded (HTTP ${response.status}).`);
  data = validateDNA(await response.json());
  populateSequence();
  initResearch(data);
  await buildScene();
} catch (error) {
  console.error(error);
  $('status').hidden = false;
  $('status').classList.add('error');
  $('status').textContent = `Unable to show the 3D model: ${error.message} Open this viewer through Start-DNA-Viewer.cmd, confirm Three.js is installed, and use a WebGL2-capable browser.`;
}
