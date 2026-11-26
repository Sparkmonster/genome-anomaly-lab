// Shared, browser-independent data checks and idealized right-handed geometry.
export const COMPLEMENT = Object.freeze({ A: 'T', T: 'A', C: 'G', G: 'C' });
export const COLORS = Object.freeze({ A: '#63debd', T: '#f1b76b', C: '#82b7ff', G: '#c59aff' });

export function validateDNA(data) {
  const { region, sequence_5_to_3: sequence, complement_3_to_5: complement, pairs, model } = data;
  if (data.schema_version !== 1 || !region || typeof sequence !== 'string' || !/^[ACGT]+$/.test(sequence)) throw new Error('Unsupported DNA export or ambiguous sequence.');
  if (!Number.isInteger(region.start_1based) || region.start_1based < 1 || !Number.isInteger(region.end_1based) || region.end_1based > data.reference_length_bp || sequence.length < 1 || sequence.length > 200 || region.length_bp !== sequence.length || region.end_1based - region.start_1based + 1 !== sequence.length) throw new Error('Sequence length and coordinates disagree.');
  const expected = [...sequence].map(base => COMPLEMENT[base]).join('');
  if (complement !== expected || data.reverse_complement_5_to_3 !== [...expected].reverse().join('')) throw new Error('Complement or strand direction is incorrect.');
  if (!Array.isArray(pairs) || pairs.length !== sequence.length || pairs.some((pair, i) => pair.position_1based !== region.start_1based + i || pair.reference_base !== sequence[i] || pair.complementary_base !== expected[i])) throw new Error('Base-pair metadata does not match the sequence.');
  if (!model || model.handedness !== 'right-handed' || ![model.base_pairs_per_turn, model.rise_per_base_pair_nm, model.radius_nm].every(value => Number.isFinite(value) && value > 0)) throw new Error('Invalid model parameters.');
  return data;
}

export function helixPoint(index, count, strand, model) {
  const angle = index * 2 * Math.PI / model.base_pairs_per_turn + strand * Math.PI;
  // With +Y as the helix axis, this sign gives a right-handed helix.
  return [model.radius_nm * Math.cos(angle),
    (index - (count - 1) / 2) * model.rise_per_base_pair_nm,
    -model.radius_nm * Math.sin(angle)];
}
