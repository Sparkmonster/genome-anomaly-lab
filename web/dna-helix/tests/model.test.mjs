import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { validateDNA, helixPoint, COMPLEMENT } from '../model.js';

const data = JSON.parse(fs.readFileSync(new URL('../data/dna.json', import.meta.url), 'utf8'));

test('Python export passes viewer validation and every pair is complementary', () => {
  assert.equal(validateDNA(data), data);
  for (const pair of data.pairs) assert.equal(pair.complementary_base, COMPLEMENT[pair.reference_base]);
});

test('wrong complements, mismatched positions, and noncanonical DNA are rejected', () => {
  const wrongComplement = structuredClone(data);
  wrongComplement.complement_3_to_5 = data.sequence_5_to_3;
  assert.throws(() => validateDNA(wrongComplement), /Complement/);
  const wrongPosition = structuredClone(data);
  wrongPosition.pairs[0].position_1based++;
  assert.throws(() => validateDNA(wrongPosition), /metadata/);
  const ambiguous = structuredClone(data);
  ambiguous.sequence_5_to_3 = 'N' + ambiguous.sequence_5_to_3.slice(1);
  assert.throws(() => validateDNA(ambiguous), /ambiguous/);
});

test('paired backbones are opposite at the same height, with uniform rise', () => {
  for (let i = 0; i < data.pairs.length; i++) {
    const a = helixPoint(i, data.pairs.length, 0, data.model);
    const b = helixPoint(i, data.pairs.length, 1, data.model);
    assert.ok(Math.abs(a[0] + b[0]) < 1e-12);
    assert.ok(Math.abs(a[2] + b[2]) < 1e-12);
    assert.equal(a[1], b[1]);
    assert.ok(Math.abs(Math.hypot(a[0], a[2]) - data.model.radius_nm) < 1e-12);
    const next = helixPoint(i + 1, data.pairs.length, 0, data.model);
    assert.ok(Math.abs(next[1] - a[1] - data.model.rise_per_base_pair_nm) < 1e-12);
  }
});

test('geometry is right-handed about +Y and closes one turn after 10.5 steps', () => {
  const a = helixPoint(0, 40, 0, data.model);
  const b = helixPoint(1, 40, 0, data.model);
  assert.ok(a[2] * b[0] - a[0] * b[2] > 0, 'radial cross product must point along +Y');
  const turn = helixPoint(data.model.base_pairs_per_turn, 40, 0, data.model);
  assert.ok(Math.abs(a[0] - turn[0]) < 1e-12);
  assert.ok(Math.abs(a[2] - turn[2]) < 1e-12);
});
