import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { composition, wilson, binomial, binomialTest, simulateBatch, validateMutationConfig } from '../research.js';

const fixtures = JSON.parse(fs.readFileSync(new URL('./statistics-fixtures.json', import.meta.url), 'utf8'));
const reference = JSON.parse(fs.readFileSync(new URL('../data/dna.json', import.meta.url), 'utf8')).sequence_5_to_3;
const settings = { substitution: 0.1, deletion: 0.05, insertion: 0.05, seed: 2026, replicates: 500 };
const near = (actual, expected, tolerance = 1e-10) => assert.ok(Math.abs(actual - expected) < tolerance, `${actual} != ${expected}`);
const simulate = overrides => simulateBatch(reference, 101, { ...settings, ...overrides });

test('browser binomial PMF, exact two-sided test, and Wilson intervals match independent SciPy values', () => {
  for (const fixture of fixtures.cases) {
    const { n, k, p, pvalue, pmf } = fixture;
    const result = binomial(n, p);
    near(result.reduce((a, b) => a + b, 0), 1);
    result.forEach((value, i) => near(value, pmf[i]));
    near(binomialTest(k, n, p), pvalue);
    for (const confidence of [90, 95, 99]) {
      const ci = wilson(k, n, confidence);
      ci.forEach((value, i) => near(value, fixture.wilson[confidence][i]));
    }
  }
});

test('confidence intervals widen with confidence level; proportions and empty output are handled', () => {
  const lower = wilson(12, 40, 90), higher = wilson(12, 40, 99);
  assert.ok(higher[0] < lower[0] && higher[1] > lower[1]);
  assert.equal(composition(reference).gc, 12);
  assert.equal(composition('').gcFraction, null);
  assert.throws(() => composition('ACGN'));
  assert.throws(() => wilson(0, 0));
});

test('no edits returns the reference exactly; seed and replicate prefixes reproduce', () => {
  const result = simulate({ substitution: 0, insertion: 0, deletion: 0 });
  assert.equal(result.first.sequence, reference);
  assert.equal(result.first.edits.length, 0);
  assert.ok(result.replicates.every(rep => rep.length === reference.length));
  assert.deepEqual(simulate({}), simulate({}));
  assert.deepEqual(simulate({ replicates: 10 }).replicates, simulate({ replicates: 20 }).replicates.slice(0, 10));
  assert.notDeepEqual(simulate({ seed: 1 }).first, simulate({ seed: 2 }).first);
});

test('100% substitution changes every original letter without affecting length', () => {
  const { first } = simulate({ substitution: 1, deletion: 0, insertion: 0, replicates: 1 });
  assert.equal(first.length, reference.length);
  assert.equal(first.counts.substitutions, reference.length);
  [...first.sequence].forEach((base, i) => assert.notEqual(base, reference[i]));
});

test('100% deletion yields an empty sequence and a complete original-coordinate edit log', () => {
  const { first } = simulate({ substitution: 0, deletion: 1, insertion: 0, replicates: 1 });
  assert.equal(first.sequence, '');
  assert.equal(first.complement_3_to_5, '');
  assert.deepEqual(first.mapping, []);
  assert.equal(first.counts.deletions, reference.length);
  assert.deepEqual(first.edits.map(edit => edit.reference_position), Array.from({ length: reference.length }, (_, i) => 101 + i));
});

test('100% insertion includes both terminal gaps and preserves reference bases', () => {
  const { first } = simulate({ substitution: 0, deletion: 0, insertion: 1, replicates: 1 });
  assert.equal(first.counts.insertions, reference.length + 1);
  assert.equal(first.length, 2 * reference.length + 1);
  assert.equal(first.edits[0].after_reference_position, null);
  assert.equal(first.edits.at(-1).before_reference_position, null);
  assert.equal(first.mapping.filter(item => item.reference_position !== null).length, reference.length);
  assert.equal(first.columns.map(column => column.reference).filter(base => base !== '–').join(''), reference);
});

test('mixed edit logs replay against original coordinates and output mapping is complete', () => {
  const { first } = simulate({ substitution: 0.3, deletion: 0.3, insertion: 0.3 });
  let replay = '';
  for (let i = 0; i <= reference.length; i++) {
    const insertion = first.edits.find(edit => edit.type === 'insertion' && edit.gap_0based === i);
    if (insertion) replay += insertion.to;
    if (i === reference.length) break;
    const edit = first.edits.find(edit => edit.type !== 'insertion' && edit.reference_position === 101 + i);
    if (edit) assert.equal(edit.from, reference[i]);
    if (edit?.type !== 'deletion') replay += edit?.to ?? reference[i];
  }
  assert.equal(replay, first.sequence);
  assert.equal(first.length, reference.length - first.counts.deletions + first.counts.insertions);
  assert.deepEqual(first.mapping.map(entry => entry.result_position_1based), Array.from({ length: first.length }, (_, i) => i + 1));
});

test('seeded batch event means agree with analytical expectations within six standard errors', () => {
  const result = simulate({ replicates: 2000 });
  for (const [key, opportunities, p] of [['substitutions', reference.length, settings.substitution], ['deletions', reference.length, settings.deletion], ['insertions', reference.length + 1, settings.insertion]]) {
    const observed = result.totals[key] / 2000;
    const expected = opportunities * p;
    const se = Math.sqrt(opportunities * p * (1 - p) / 2000);
    assert.ok(Math.abs(observed - expected) < 6 * se);
  }
});

test('invalid rates, mutually exclusive probability totals, seeds, and replicate counts are rejected', () => {
  for (const invalid of [{ substitution: 0.8, deletion: 0.3 }, { insertion: -0.1 }, { deletion: NaN }, { seed: -1 }, { seed: 1.5 }, { replicates: 0 }, { replicates: 2001 }]) {
    assert.throws(() => validateMutationConfig({ ...settings, ...invalid }));
  }
});
