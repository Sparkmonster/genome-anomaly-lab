// Pure statistical and simulation functions, shared by the UI and Node tests.
import { COMPLEMENT } from './model.js';

export const ENGINE_VERSION = 'uniform-mutations-v1-mulberry32';
export const Z = { 90: 1.6448536269514722, 95: 1.959963984540054, 99: 2.5758293035489004 };
const BASES = 'ACGT';
const probability = p => Number.isFinite(p) && p >= 0 && p <= 1;

export function composition(sequence) {
  if (!/^[ACGT]*$/.test(sequence)) throw new Error('Only canonical A/C/G/T sequences are supported.');
  const counts = Object.fromEntries([...BASES].map(base => [base, 0]));
  for (const base of sequence) counts[base]++;
  return { counts, n: sequence.length, gc: counts.G + counts.C,
    gcFraction: sequence.length ? (counts.G + counts.C) / sequence.length : null };
}

export function wilson(k, n, confidence = 95) {
  if (!Number.isInteger(k) || !Number.isInteger(n) || n < 1 || k < 0 || k > n || !Z[confidence]) throw new Error('Invalid count, sample size, or confidence level.');
  const z = Z[confidence], p = k / n, z2 = z * z;
  const center = (p + z2 / (2 * n)) / (1 + z2 / n);
  const half = z * Math.sqrt(p * (1 - p) / n + z2 / (4 * n * n)) / (1 + z2 / n);
  return [Math.max(0, center - half), Math.min(1, center + half)];
}

export function binomial(n, p) {
  if (!Number.isInteger(n) || n < 0 || n > 200 || !probability(p)) throw new Error('Binomial model needs 0–200 trials and p in [0, 1].');
  if (p === 0 || p === 1) return Array.from({ length: n + 1 }, (_, k) => Number(k === (p === 1 ? n : 0)));
  let logCombination = 0;
  return Array.from({ length: n + 1 }, (_, k) => {
    if (k > 0) logCombination += Math.log(n - k + 1) - Math.log(k);
    return Math.exp(logCombination + k * Math.log(p) + (n - k) * Math.log1p(-p));
  });
}

export function binomialTest(k, n, p) {
  const distribution = binomial(n, p);
  if (!Number.isInteger(k) || k < 0 || k > n) throw new Error('Observed count is outside the model.');
  // Probability-ordering, two-sided exact test (same convention as scipy.stats.binomtest).
  const observed = distribution[k];
  return Math.min(1, distribution.filter(value => value <= observed * (1 + 1e-7)).reduce((a, b) => a + b, 0));
}

export function seededRandom(seed) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 4294967295) throw new Error('Seed must be an integer from 0 to 4294967295.');
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function validateMutationConfig(config) {
  const { substitution, deletion, insertion, seed, replicates } = config;
  if (![substitution, deletion, insertion].every(probability) || substitution + deletion > 1) throw new Error('Each rate must be 0–100%; substitution + deletion must be at most 100%.');
  seededRandom(seed);
  if (!Number.isInteger(replicates) || replicates < 1 || replicates > 2000) throw new Error('Use 1–2000 replicates.');
  return config;
}

export function expectedMutations(n, config) {
  validateMutationConfig(config);
  return {
    substitutions: n * config.substitution,
    deletions: n * config.deletion,
    insertions: (n + 1) * config.insertion,
    length: n * (1 - config.deletion) + (n + 1) * config.insertion,
    lengthSD: Math.sqrt(n * config.deletion * (1 - config.deletion) + (n + 1) * config.insertion * (1 - config.insertion))
  };
}

// Events use ORIGINAL coordinates. Substitution/deletion are exclusive at a base;
// each of n+1 original gaps independently allows at most one inserted base.
// No cascading edits, re-editing, wrapping, or biological mutation-rate claims.
export function mutate(sequence, start, config, random) {
  composition(sequence);
  if (!sequence.length || !Number.isInteger(start) || start < 1) throw new Error('A nonempty reference and positive start coordinate are required.');
  validateMutationConfig(config);
  const columns = [], edits = [], mapping = [], output = [];
  const counts = { substitutions: 0, deletions: 0, insertions: 0 };
  const choose = choices => choices[Math.floor(random() * choices.length)];
  for (let i = 0; i <= sequence.length; i++) {
    if (random() < config.insertion) {
      const inserted = choose(BASES);
      const gap = { gap_0based: i, after_reference_position: i ? start + i - 1 : null,
        before_reference_position: i < sequence.length ? start + i : null };
      counts.insertions++;
      edits.push({ type: 'insertion', reference_position: null, from: null, to: inserted, ...gap });
      columns.push({ reference: '–', result: inserted, type: 'insertion', ...gap });
      mapping.push({ result_position_1based: output.length + 1, reference_position: null, ...gap });
      output.push(inserted);
    }
    if (i === sequence.length) break;
    const original = sequence[i], coordinate = start + i, event = random();
    if (event < config.deletion) {
      counts.deletions++;
      edits.push({ type: 'deletion', reference_position: coordinate, from: original, to: null });
      columns.push({ reference: original, result: '–', type: 'deletion', reference_position: coordinate });
    } else {
      const changed = event < config.deletion + config.substitution;
      const base = changed ? choose([...BASES].filter(value => value !== original)) : original;
      if (changed) {
        counts.substitutions++;
        edits.push({ type: 'substitution', reference_position: coordinate, from: original, to: base });
      }
      columns.push({ reference: original, result: base, type: changed ? 'substitution' : 'unchanged', reference_position: coordinate });
      mapping.push({ result_position_1based: output.length + 1, reference_position: coordinate });
      output.push(base);
    }
  }
  const result = output.join('');
  return { sequence: result, complement_3_to_5: [...result].map(base => COMPLEMENT[base]).join(''),
    length: result.length, counts, edits, columns, mapping };
}

export function simulateBatch(sequence, start, config) {
  validateMutationConfig(config);
  if (sequence.length > 200) throw new Error('Simulation is limited to 200 original bases.');
  const random = seededRandom(config.seed);
  let first;
  const replicates = [], totals = { substitutions: 0, deletions: 0, insertions: 0, length: 0 };
  for (let i = 0; i < config.replicates; i++) {
    const result = mutate(sequence, start, config, random);
    if (!first) first = result;
    const row = { replicate: i + 1, ...result.counts, length: result.length };
    replicates.push(row);
    for (const key of Object.keys(totals)) totals[key] += row[key];
  }
  return { engine_version: ENGINE_VERSION, config: { ...config }, first,
    replicates, totals, expected_per_replicate: expectedMutations(sequence.length, config) };
}
