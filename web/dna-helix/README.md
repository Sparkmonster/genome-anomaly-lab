# DNA double helix viewer

A local, buildless Three.js viewer driven by a Python export of real dog mitochondrial DNA.

## Open it

From the `genome-anomaly-lab` folder, double-click **Start-DNA-Viewer.cmd**, then open
**http://127.0.0.1:8000** in a WebGL2-capable browser. Keep the server window open.
Press Ctrl+C in that window to stop it. Opening `index.html` directly as a file will not work:
the browser needs HTTP to load ES modules and fetch JSON.

Three.js is already installed locally. To recreate JavaScript dependencies, run `npm ci`
inside `web/dna-helix`. `package-lock.json` records the exact dependency version;
there are no runtime CDN or external font requests. Preserve Three.js's license in its package.

## Pipeline

1. Open `notebooks/02_export_dna_for_threejs.ipynb` in JupyterLab.
2. Run all cells. Python checks the local FASTA checksum and exports the selected region.
3. `web/dna-helix/data/dna.json` contains metadata, coordinates, letters, complementary pairs, and model assumptions.
4. Reload the viewer after an export; it reads that JSON and constructs its geometry.

The default fragment is **NC_002008.4:1–40**, 1-based and inclusive, from
*Canis lupus familiaris*. This is a convenient introductory fragment; its selection makes
no claim about gene function or biological significance. The notebook supports changing
the start and length (1–200 bp). Regions cannot wrap around the circular reference origin.
Ambiguous symbols are rejected rather than assigned invented bases.

Without Jupyter, export from the project root with:

```powershell
.\.venv\Scripts\python.exe scripts/export_dna.py --start 1 --length 40
```

No new scientific Python packages are required.

## Interaction

- Drag to rotate; scroll or pinch to zoom.
- Select a nucleotide in the model or a position in either sequence row to highlight the pair.
- Use the zoom, Rotate, and Reset view buttons as keyboard-accessible alternatives.
- Optionally enable slow rotation or hide base letters. Automatic rotation starts off;
  a change to the system's reduced-motion setting stops it.
- The inspector displays the **reference coordinate** for both aligned strands.

The reference row reads **5′→3′** left to right. Its complement reads **3′→5′** left to right.
The reverse complement, if read in its own 5′→3′ direction, is the reversed complementary row.
The computed complement is not a second independently measured sequence.

## Geometry and scientific limits

For zero-based pair index `i`, model count `N`, and strand `s` (0 or 1):

```text
theta = i × 2π / 10.5 + s × π
x = r × cos(theta)
y = (i − (N − 1)/2) × 0.34
z = −r × sin(theta)
```

Here `r = 1.0` and coordinates are in nominal nanometers. The minus sign on `z` gives
a right-handed helix about +Y in Three.js's right-handed coordinate system.
At increasing reference positions, the reference runs 5′→3′ upward; the aligned
complement runs 3′→5′ upward. Smooth tubes represent the backbones; colored half-rungs
and labeled spheres represent complementary bases (A–T, C–G).

The 10.5 bp/turn, 0.34 nm rise, and approximately 1 nm radius are educational
B-DNA-style parameters, not values measured for this fragment. The sphere and tube
thicknesses are chosen for visibility. Opposing strands omit the major/minor grooves,
individual atoms, sugars, phosphates, hydrogen-bond counts, and sequence-dependent
conformation. Straightening a short fragment does not depict the native circular genome
or its packaging. Sequence letters do not establish a physical 3D conformation.

Scientific reference: [NCBI Bookshelf, DNA: Alternative Conformations and Biology](https://www.ncbi.nlm.nih.gov/books/NBK6545/).
Sequence source: [NCBI RefSeq NC_002008.4](https://www.ncbi.nlm.nih.gov/nuccore/NC_002008.4).
Rendering references: [Three.js installation](https://threejs.org/manual/pages/installation.html)
and [OrbitControls](https://threejs.org/docs/pages/OrbitControls.html).
Original download provenance and publication metadata remain in `data/raw/` at the project root.

## Verification

### Statistics and mutation experiments

Scroll below the helix to the **Step 3** and **Step 4** sections. These run locally in
the browser using the existing verified sequence export; no backend or extra package is needed.

Step 3 lets you select a window within the exported fragment, set a hypothetical GC
probability, and choose 90%, 95%, or 99% confidence. It displays observed composition,
pointwise Wilson score intervals, a binomial probability mass function, and a two-sided
exact binomial p-value using probability ordering. The intervals omit continuity correction.
The p-value is not calculated by comparing a Wilson interval with a threshold.

These are educational iid Bernoulli-base calculations, not uncertainty about the known
reference letters or inference about a population of dogs. Positions can be dependent;
neither repeated exploration nor multiple composition intervals receive multiplicity
correction. A/C/G/T counts are components of one multinomial composition; their intervals
are marginal, not a simultaneous confidence region. No biological significance is inferred.

Step 4 uses the **entire exported fragment**, irrespective of the Step 3 window:

- At each original base, deletion, substitution, and unchanged are exclusive outcomes
  with probabilities pD, pS, and 1−pD−pS. Require pD+pS ≤ 1.
- A substituted letter is chosen uniformly among the other three bases.
- Each of n+1 original gaps independently permits one inserted A/C/G/T letter with pI.
  Inserted letters are equiprobable. Edited or inserted bases are not re-edited.
- Every replicate starts from the original reference. Up to 2000 replicates share one
  continuous Mulberry32 stream seeded with an unsigned 32-bit integer. Engine identifier:
  `uniform-mutations-v1-mulberry32`. Same sequence, settings, seed, and engine reproduce
  the results, including the first-replicate preview and edit log.
- Expected event counts are n·pS, n·pD, and (n+1)·pI. Expected length is
  n−n·pD+(n+1)·pI; its variance is n·pD·(1−pD)+(n+1)·pI·(1−pI).
- Observed event-rate intervals pool eligible base or gap trials over replicates. They
  are pointwise 95% Wilson intervals for simulated event probabilities, not natural rates.
- Substitution and deletion marginal counts are binomial but negatively associated;
  insertion decisions are independent of those choices in the model.
- Insertions retain original-gap anchors; boundary anchors are null outside the fragment.
  Result positions have a separate 1-based mapping. Deletions retain their original
  coordinates in the edit log. The alignment is edit-derived, not an inferred optimal alignment.
- Empty results are allowed and show GC as N/A. Parameter changes mark old results as
  stale and disable experiment download until another run completes.

Download buttons save provenance-bearing JSON. An experiment export includes settings,
engine version, first-replicate sequence/complement/edit log/coordinate mapping, per-replicate
event counts, pooled totals, and analytical expectations. The helix continues to depict the
real reference, while the aligned synthetic preview is shown below. Probability presets
are educational choices. Hotspots and nonuniform rates are not implemented in this version.

The browser examples saved in `results/research_tools/` were independently checked in Python:

```powershell
.\.venv\Scripts\python.exe scripts/validate_browser_exports.py results/research_tools/example_statistics.json results/research_tools/example_experiment.json
```

The numerical JavaScript tests use 11 fixtures generated independently with SciPy. Regenerate
them from the project root with `python scripts/build_statistics_fixtures.py` using the project
interpreter. Tests compare PMFs, exact p-values, and Wilson limits, including endpoint cases.

### Test commands

From the project root:

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

From `web/dna-helix`:

```powershell
npm test
```

The tests check coordinate edges, source slice agreement, complement orientation,
JSON validation, and idealized helix geometry. Browser rendering and interaction require
a separate visual check.
