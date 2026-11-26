# Statistical investigations and controlled mutations

## Implemented

Added Step 3 and Step 4 beneath the sequence strip in the existing local Three.js app.
No dependencies were added and no synced reference files were changed.

Step 3 includes adjustable reference-window start/length, a hypothesized GC probability,
90/95/99% Wilson score intervals, base-composition tables, a binomial PMF chart/table,
and a probability-ordering exact two-sided binomial test. The UI explains its iid-base
assumptions and distinguishes observed composition from hypothetical sampling inference.

Step 4 includes uniform single-pass substitutions/deletions on original bases, independent
insertions in original gaps, seeded reproducibility, presets, 1–2000 replicates,
expected-versus-observed tables, final-length histograms, aligned sequences, a complete
first-replicate edit log, a computed complement, and result/reference coordinate mapping.
JSON downloads contain the source provenance and all simulation settings. The original
helix continues to show the real reference. Hotspots/nonuniform probabilities are deferred.

## Verification

- 13 JavaScript tests passed: four prior geometry/data tests and nine statistics/simulation tests.
- Statistics tests compare PMFs, exact p-values, and all three Wilson confidence levels
  against 11 independently generated SciPy fixtures, including endpoint cases.
- Mutation tests cover no edits, all substitutions, complete deletion, insertion in every
  gap, deterministic seeded replay/prefixes, original-coordinate log replay, mapping,
  invalid settings, and agreement of batch means with analytical expectations.
- Three existing Python export tests passed.
- Downloaded both JSON exports through the actual browser buttons, copied the example
  files here, and independently verified them with `scripts/validate_browser_exports.py`.
  SciPy agrees with the browser statistics; the synthetic edit log reconstructs the result.
- Browser-tested a changed window, 99% and 90% confidence, an extreme 100% GC null,
  mutation presets and 100% edit settings, complete-deletion N/A GC, no-edit handling,
  invalid substitution+deletion totals, and disabled stale downloads.
- Verified original helix reset and base selection still work.
- Final browser check reported no console errors or warnings.
- Saved viewport screenshots: `statistics-preview.jpg` and `mutation-preview.jpg`.

## Saved example

`example_statistics.json` describes positions 1–40 (12 GC bases, 30%) under the
hypothetical p₀=0.5 model with 95% intervals. It is not a biological discovery.

`example_experiment.json` uses seed 2026, 500 replicates, substitution=0.10,
deletion=0.05, insertion=0.05. The first synthetic result has two substitutions,
two deletions, and five insertions, giving 43 bases. Expected mean final length is
40.050; observed batch mean is 40.030. These are simulation results, not natural rates.

## Reopen and validate

Use `Start-DNA-Viewer.cmd`, open http://127.0.0.1:8000, and scroll below the helix.
The temporary verification server is stopped after checking; the launcher starts a fresh one.

From the project root:

```powershell
.\.venv\Scripts\python.exe scripts/validate_browser_exports.py results/research_tools/example_statistics.json results/research_tools/example_experiment.json
```

Method references are linked in the app and `web/dna-helix/README.md`.
