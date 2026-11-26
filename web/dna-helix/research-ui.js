import { composition, wilson, binomial, binomialTest, simulateBatch, validateMutationConfig } from './research.js';

const $ = id => document.getElementById(id);
const percent = value => value === null ? 'N/A' : `${(100 * value).toFixed(2)}%`;
const interval = bounds => bounds.map(percent).join(' – ');
const numeric = value => value < 0.0001 && value !== 0 ? value.toExponential(3) : value.toFixed(4);
const metric = (label, value, note = '') => `<div class="metric"><span>${label}</span><strong>${value}</strong>${note ? `<small>${note}</small>` : ''}</div>`;
const row = cells => `<tr>${cells.map(cell => `<td>${cell}</td>`).join('')}</tr>`;

function download(filename, content) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(content, null, 2) + '\n'], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url; link.download = filename;
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function chart(values, { observed = null, label, axis, probability = false, expected = null }) {
  const W = 600, H = 240, left = 52, right = 18, top = 30, bottom = 42;
  const width = W - left - right, height = H - top - bottom;
  const max = Math.max(...values.map(point => point.y), 0.00001);
  const minX = values[0].x, maxX = values.at(-1).x;
  const step = width / Math.max(1, values.length);
  const x = value => left + (value - minX + 0.5) * step;
  const bars = values.map(point => {
    const h = point.y / max * height;
    return `<rect x="${x(point.x) - step * 0.43}" y="${top + height - h}" width="${step * 0.86}" height="${h}" fill="${point.x === observed ? '#f1b76b' : '#58b5a4'}"><title>${point.x}: ${probability ? numeric(point.y) : point.y}</title></rect>`;
  }).join('');
  const ticks = [...new Set([minX, Math.round((minX + maxX) / 2), maxX])].map(value => `<text x="${x(value)}" y="${H - 21}" text-anchor="middle">${value}</text>`).join('');
  const marker = expected !== null ? `<line x1="${x(expected)}" x2="${x(expected)}" y1="${top}" y2="${top + height}" stroke="#f1b76b" stroke-dasharray="5 4"/>` : '';
  const observedTick = observed !== null ? `<line x1="${x(observed)}" x2="${x(observed)}" y1="${top + height - 7}" y2="${top + height + 7}" stroke="#f1b76b" stroke-width="2"/>` : '';
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}"><title>${label}</title><line x1="${left}" x2="${W - right}" y1="${top + height}" y2="${top + height}" stroke="#426070"/>${bars}${marker}${observedTick}${ticks}<text x="${left - 8}" y="${top + 5}" text-anchor="end">${probability ? max.toFixed(2) : max}</text><text x="${left - 8}" y="${top + height}" text-anchor="end">0</text><text x="${W / 2}" y="${H - 1}" text-anchor="middle">${axis}</text><text x="${left}" y="16">${probability ? 'Probability' : 'Replicates'}</text></svg>`;
}

function intervalGraphic(low, high, estimate, confidence) {
  const x = p => 24 + 352 * p;
  return `<svg viewBox="0 0 400 76" role="img" aria-label="${confidence}% Wilson GC interval ${interval([low, high])}, estimate ${percent(estimate)}"><line x1="24" x2="376" y1="27" y2="27" stroke="#3b5360"/><line x1="${x(low)}" x2="${x(high)}" y1="27" y2="27" stroke="#83e1c6" stroke-width="6" stroke-linecap="round"/><circle cx="${x(estimate)}" cy="27" r="6" fill="#f1b76b"/><text x="24" y="55">0%</text><text x="376" y="55" text-anchor="end">100%</text><text x="200" y="74" text-anchor="middle">${confidence}% Wilson interval: ${interval([low, high])}</text></svg>`;
}

function gapLabel(event) {
  if (event.type !== 'insertion') return String(event.reference_position);
  if (event.after_reference_position === null) return `Before ${event.before_reference_position} (gap 0)`;
  if (event.before_reference_position === null) return `After ${event.after_reference_position} (gap ${event.gap_0based})`;
  return `Between ${event.after_reference_position} and ${event.before_reference_position} (gap ${event.gap_0based})`;
}

export function initResearch(data) {
  let statisticsExport, experimentExport;
  const reference = data.sequence_5_to_3;
  const source = { accession_version: data.accession_version, organism: data.organism,
    region: data.region, source_url: data.source_url, source_fasta_sha256: data.source_fasta_sha256,
    sequence_5_to_3: reference };
  $('stats-start').min = data.region.start_1based;
  $('stats-start').max = data.region.end_1based;
  $('stats-start').value = data.region.start_1based;
  $('stats-length').max = reference.length;
  $('stats-length').value = reference.length;
  $('stats-fields').disabled = false;
  $('mutation-fields').disabled = false;

  function updateStatistics() {
    if (!$('stats-form').checkValidity()) {
      $('research-status').textContent = 'Choose a valid first position inside the exported fragment.';
      $('download-stats').disabled = true;
      return;
    }
    const start = Number($('stats-start').value);
    const available = data.region.end_1based - start + 1;
    $('stats-length').max = available;
    const n = Math.min(Number($('stats-length').value), available);
    $('stats-length').value = n;
    const confidence = Number($('stats-confidence').value);
    const p0 = Number($('stats-null').value) / 100;
    const sequence = reference.slice(start - data.region.start_1based, start - data.region.start_1based + n);
    const stats = composition(sequence), gcCI = wilson(stats.gc, n, confidence);
    const distribution = binomial(n, p0), pvalue = binomialTest(stats.gc, n, p0);
    $('stats-length-label').textContent = `${n} bases`;
    $('stats-null-label').textContent = `${Math.round(p0 * 100)}%`;
    $('stats-region').textContent = `Positions ${start}–${start + n - 1}`;
    $('ci-column').textContent = `${confidence}% interval`;
    const rows = [...'ACGT'].map(base => ({ bases: base, count: stats.counts[base],
      proportion: stats.counts[base] / n, wilson_interval: wilson(stats.counts[base], n, confidence) }));
    rows.push({ bases: 'GC', count: stats.gc, proportion: stats.gcFraction, wilson_interval: gcCI });
    $('composition-body').innerHTML = rows.map(entry => row([entry.bases, entry.count, percent(entry.proportion), interval(entry.wilson_interval)])).join('');
    $('stats-metrics').innerHTML = metric('Observed GC', `${stats.gc} / ${n}`, percent(stats.gcFraction))
      + metric('Expected GC count', (n * p0).toFixed(2), `SD: ${Math.sqrt(n * p0 * (1 - p0)).toFixed(2)}`)
      + metric('Two-sided exact p-value', numeric(pvalue), 'Under the chosen binomial null')
      + metric(`${confidence}% Wilson GC interval`, interval(gcCI), 'Hypothetical sampling model');
    $('gc-interval').innerHTML = intervalGraphic(...gcCI, stats.gcFraction, confidence);
    $('binomial-chart').innerHTML = chart(distribution.map((y, x) => ({ x, y })), {
      observed: stats.gc, probability: true, axis: 'GC count k', label: `Binomial(${n}, ${p0}); observed count ${stats.gc} is highlighted in amber` });
    $('binomial-explanation').textContent = `X ~ Binomial(${n}, ${p0.toFixed(2)}). Amber marks the observed GC count (${stats.gc}); the exact two-sided p-value sums outcomes no more probable than that count. A small model p-value does not establish a biological anomaly.`;
    $('probability-body').innerHTML = distribution.map((value, k) => row([k, numeric(value)])).join('');
    $('research-status').textContent = `Describing ${n} known reference positions. Inference assumes hypothetical independent bases, not independent animals.`;
    statisticsExport = { schema_version: 1, kind: 'reference_descriptive_statistics_with_hypothetical_binomial_model', source,
      window: { start_1based: start, end_1based: start + n - 1, sequence_5_to_3: sequence },
      confidence_percent: confidence, interval_method: 'Wilson score, no continuity correction; pointwise',
      null_gc_probability: p0, composition: rows, expected_gc_count: n * p0,
      two_sided_binomial_pvalue: pvalue, binomial_pmf: distribution,
      assumptions: 'Fixed fully observed window; hypothetical iid Bernoulli bases with constant p. Not a random biological sample, joint interval, or confirmed biological anomaly. Exploratory choices and multiplicity are not corrected.' };
    $('download-stats').disabled = false;
  }

  function renderExperiment(result) {
    const { first, config, totals, expected_per_replicate: expected } = result;
    const R = config.replicates, n = reference.length;
    $('batch-label').textContent = `${R.toLocaleString()} replicates · seed ${config.seed} · ${n} original bases / ${n + 1} original gaps · uniform probabilities`;
    const entries = [['Substitutions', 'substitutions', n], ['Deletions', 'deletions', n], ['Insertions', 'insertions', n + 1]];
    $('mutation-comparison').innerHTML = entries.map(([name, key, eligible]) => row([name, expected[key].toFixed(3), (totals[key] / R).toFixed(3), interval(wilson(totals[key], eligible * R, 95))])).join('')
      + row(['Final length', expected.length.toFixed(3), (totals.length / R).toFixed(3), 'Not an event rate']);
    const lengths = result.replicates.map(rep => rep.length);
    const min = Math.min(...lengths, Math.floor(expected.length)), max = Math.max(...lengths, Math.ceil(expected.length));
    const histogram = new Map();
    for (const length of lengths) histogram.set(length, (histogram.get(length) || 0) + 1);
    $('length-chart').innerHTML = chart(Array.from({ length: max - min + 1 }, (_, i) => ({ x: min + i, y: histogram.get(min + i) || 0 })), {
      expected: expected.length, axis: 'Final sequence length (bases)', label: `Simulated final lengths for ${R} replicates; dashed line is expected length ${expected.length.toFixed(3)}` });
    const mean = totals.length / R;
    const observedSD = R > 1 ? Math.sqrt(lengths.reduce((sum, length) => sum + (length - mean) ** 2, 0) / (R - 1)) : null;
    $('length-summary').textContent = `Dashed line: expected length ${expected.length.toFixed(3)}. Theoretical SD per run: ${expected.lengthSD.toFixed(3)}; observed sample SD: ${observedSD === null ? 'N/A (one replicate)' : observedSD.toFixed(3)}. Distribution shown is synthetic.`;
    const originalStats = composition(reference), mutatedStats = composition(first.sequence);
    $('preview-metrics').innerHTML = metric('Reference length', n) + metric('Synthetic result length', first.length)
      + metric('GC · reference → result', `${percent(originalStats.gcFraction)} → ${percent(mutatedStats.gcFraction)}`)
      + metric('Edits in replicate 1', first.edits.length, `${first.counts.substitutions} substitutions · ${first.counts.insertions} insertions · ${first.counts.deletions} deletions`);
    const labels = document.createElement('div');
    labels.className = 'alignment-labels';
    labels.textContent = 'Top: real reference 5′→3′ · Bottom: synthetic result 5′→3′';
    const alignment = document.createElement('div');
    alignment.className = 'alignment-grid';
    for (const [index, column] of first.columns.entries()) {
      for (const [line, key] of [[1, 'reference'], [2, 'result']]) {
        const base = document.createElement('span');
        base.className = `alignment-cell ${column.type}`;
        base.textContent = column[key];
        base.style.gridColumn = index + 1; base.style.gridRow = line;
        base.title = `${column.type}: ${gapLabel(column)}`;
        alignment.append(base);
      }
    }
    $('mutation-alignment').replaceChildren(labels, alignment);
    $('mutated-sequence').textContent = `Synthetic result 5′ ${first.sequence || '∅ (empty sequence)'} 3′`;
    $('mutated-complement').textContent = `Computed complement 3′ ${first.complement_3_to_5 || '∅ (empty sequence)'} 5′`;
    $('edit-log-heading').textContent = `Edit log · ${first.edits.length} events in replicate 1`;
    $('edit-log').innerHTML = first.edits.length ? first.edits.map(edit => row([edit.type, gapLabel(edit), edit.from ?? '–', edit.to ?? '–'])).join('')
      : '<tr><td colspan="4">No edits occurred in this replicate.</td></tr>';
    $('mutation-preview').hidden = false;
    experimentExport = { schema_version: 1, kind: 'synthetic_mutation_experiment', source,
      model: 'Uniform single-pass edits on original bases and original gaps. Substitutions and deletions are exclusive per original base; insertions are independent per original gap. No cascading edits or hotspots.',
      interpretation: 'Chosen demonstration probabilities, not estimates of natural rates. Original reference coordinates and fragment-boundary gap anchors are retained. Replicates restart from the original sequence with one continuous seeded stream.',
      ...result };
    $('download-mutations').disabled = false;
  }

  function markDirty() {
    $('download-mutations').disabled = true;
    $('mutation-status').classList.remove('error');
    $('mutation-status').textContent = 'Parameters changed. Run the experiment to update results; any results shown still belong to the previous run.';
  }
  $('stats-form').addEventListener('submit', event => event.preventDefault());
  $('stats-form').addEventListener('input', updateStatistics);
  $('stats-form').addEventListener('change', updateStatistics);
  $('mutation-form').addEventListener('input', markDirty);
  document.querySelectorAll('[data-preset]').forEach(button => button.addEventListener('click', () => {
    const presets = { mixed: [10, 5, 5], substitution: [20, 0, 0], insertion: [0, 0, 20], deletion: [0, 20, 0], none: [0, 0, 0] };
    const values = presets[button.dataset.preset];
    ['substitution', 'deletion', 'insertion'].forEach((key, i) => { $(`mutation-${key}`).value = values[i]; });
    markDirty();
  }));
  $('mutation-form').addEventListener('submit', async event => {
    event.preventDefault();
    if (!$('mutation-form').reportValidity()) return;
    try {
      const config = validateMutationConfig({ substitution: Number($('mutation-substitution').value) / 100,
        deletion: Number($('mutation-deletion').value) / 100, insertion: Number($('mutation-insertion').value) / 100,
        seed: Number($('mutation-seed').value), replicates: Number($('mutation-replicates').value) });
      $('mutation-fields').disabled = true;
      $('download-mutations').disabled = true;
      $('mutation-status').classList.remove('error');
      $('mutation-status').textContent = 'Running the seeded experiment…';
      await new Promise(resolve => requestAnimationFrame(resolve));
      const result = simulateBatch(reference, data.region.start_1based, config);
      renderExperiment(result);
      $('mutation-status').textContent = `Completed ${config.replicates.toLocaleString()} synthetic replicates with seed ${config.seed}. Run the same parameters to reproduce the result.`;
    } catch (error) {
      $('mutation-status').classList.add('error');
      $('mutation-status').textContent = error.message;
      $('download-mutations').disabled = true;
    } finally { $('mutation-fields').disabled = false; }
  });
  $('download-stats').addEventListener('click', () => download('genome-lab-statistics.json', statisticsExport));
  $('download-mutations').addEventListener('click', () => download('genome-lab-synthetic-experiment.json', experimentExport));
  updateStatistics();
}
