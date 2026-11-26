# Genome Anomaly Lab

## First milestone: a working Python research environment

This folder contains the working project. The adjacent synced `sources` folder is read-only reference material.

Python 3.11 is isolated in `.venv`, so project packages do not change the global Python installation.

### Open JupyterLab on Windows

Double-click `Start-Jupyter.cmd`. Keep its terminal window open while working.
JupyterLab should open in your browser. Open `notebooks/00_environment_check.ipynb`,
select **Genome Anomaly Lab (Python 3.11)** if prompted, and choose **Run > Run All Cells**.
The sequence in that notebook is a synthetic installation check, not a biological dataset.

To stop JupyterLab, save your notebook, return to the terminal, and press Ctrl+C;
confirm shutdown if prompted.

You can also run this command from PowerShell inside this folder, without activating the environment:

```powershell
.\.venv\Scripts\python.exe -m jupyterlab
```

### Installed tools

| Tool | Purpose |
| --- | --- |
| JupyterLab and ipykernel | Interactive notebooks and their Python execution engine |
| Biopython | Reading and working with biological sequences |
| NumPy and pandas | Numerical arrays and data tables |
| SciPy | Statistical calculations |
| Matplotlib | Scientific charts |

Machine learning, advanced interactive charts, and 3D dependencies will be added when needed.

### Recreate the environment

From this folder, with Python 3.11 installed:

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-lock.txt
$env:IPYTHONDIR = Join-Path (Get-Location) '.venv\ipython'
.\.venv\Scripts\python.exe -m ipykernel install --sys-prefix --name genome-anomaly-lab --display-name "Genome Anomaly Lab (Python 3.11)"
```

`requirements.txt` records the tools requested for the first milestone.
`requirements-lock.txt` records the exact installed package versions for this environment.
The lock file was generated on Windows with Python 3.11; other platforms may need a new dependency resolution.

### First real sequence: completed

The domestic dog mitochondrial reference, [NC_002008.4](https://www.ncbi.nlm.nih.gov/nuccore/NC_002008.4),
is saved in `data/raw/` as FASTA and annotated GenBank originals.
The accompanying provenance manifest records retrieval timestamps, source URLs, and SHA-256 checksums.
It was selected as a manageable introductory case, not a representative sample of dogs.

Open `notebooks/01_dog_mitochondrial_exploration.ipynb` and choose **Run > Run All Cells**.
The notebook runs offline using the saved originals and generates:

- Sequence summary: `results/first_sequence/summary.json`.
- Nucleotide counts and percentages: `results/first_sequence/nucleotide_counts.csv`.
- GC measurements for 500-base windows: `results/first_sequence/gc_windows_500bp.csv`.
- Two charts: `results/first_sequence/figures/`.
- Methods, findings, and limitations: `results/first_sequence/first_sequence_report.md`.

Initial findings: **16,727 bp**, **39.654% GC** among canonical bases, and **0 ambiguous positions**.
These are descriptive measurements of one reference; no biological anomalies have been established.

To download the records when missing, or verify the checksums of existing cached originals:

```powershell
.\.venv\Scripts\python.exe scripts/download_reference.py
```

The original publication details are preserved in the GenBank record; see the provenance manifest
for NCBI's source usage policy. Public availability alone is not treated as a blanket license claim.

### Interactive 3D DNA: local viewer

The next milestone connects **Jupyter → Python sequence → JSON → Three.js**.
The default fragment is the first **40 bp** of the verified dog reference, positions **1–40**
(1-based inclusive). Its complementary strand is computed using A–T and C–G pairing.

1. Open `notebooks/02_export_dna_for_threejs.ipynb` and run all cells to export the region.
2. Double-click **Start-DNA-Viewer.cmd** in this folder.
3. Open **http://127.0.0.1:8000** in your browser; keep the server window open.
4. Drag to rotate, scroll to zoom, or use the view buttons. Select a letter in the sequence
   strip to highlight its pair. Optional controls enable gentle rotation and base labels.

The notebook exports to `web/dna-helix/data/dna.json`. Change its region parameters and
rerun, then reload the viewer to explore a different fragment.

Three.js is installed locally and pinned in `web/dna-helix/package-lock.json`. Recreate it
with `npm ci` inside that folder when moving to another machine. No new Python dependencies
were needed. The local server serves only the viewer folder, not the full project.

This is a **simplified educational double helix**, with antiparallel strands and idealized
right-handed geometry. It does not supply measured/predicted atomic coordinates, groove
detail, or sequence-dependent folding. See `web/dna-helix/README.md` for equations,
scientific references, JSON details, and test instructions.

### Statistics and mutation lab

Scroll below the helix for **Step 3 · Statistical investigations** and
**Step 4 · Controlled mutation experiments**. Use the same launcher and local URL.

- Select a reference window and explore base-count tables, a binomial GC model,
  exact two-sided model p-values, and interactive 90%/95%/99% Wilson intervals.
- Run seeded substitutions, insertions, and deletions with adjustable uniform
  probabilities, single-event presets, and up to 2000 replicates.
- Compare analytical expectations with observed batch results, inspect the first
  synthetic sequence and original-coordinate edit log, and download JSON results.

The interface explains that the known reference has no sampling uncertainty; the
statistical intervals illustrate a hypothetical independent-base model. Simulations
are labeled synthetic, and hotspots/nonuniform probabilities remain a future extension.

Browser exports in `results/research_tools/` provide a verified example. Run
`scripts/validate_browser_exports.py` with the project interpreter and two export paths
to cross-check statistics with SciPy and replay the synthetic edit log against the real reference.
Full model definitions and validation instructions are in `web/dna-helix/README.md`.
