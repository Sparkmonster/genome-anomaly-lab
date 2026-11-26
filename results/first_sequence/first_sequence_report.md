# First sequence analysis: domestic dog mitochondrial DNA

## Dataset
- Organism: Canis lupus familiaris
- Accession version: [NC_002008.4](https://www.ncbi.nlm.nih.gov/nuccore/NC_002008.4)
- Retrieval time (UTC): 2026-11-23T06:49:01.810805+00:00
- Topology: circular
- Selection: one convenient complete animal mitochondrial reference, not a representative sample.
- Local provenance manifest: `data/raw/NC_002008.4.provenance.json` (source URLs and SHA-256 checksums).

## Observations
- Sequence length: **16,727 bp**.
- GC content among canonical A/C/G/T bases: **39.654%**.
- Ambiguous positions: **0** (0.000%).
- Nucleotide counts: A=5,290; C=4,267; G=2,366; T=4,804.
- Window analysis: **34** nonoverlapping windows of up to 500 bp; final window is **227 bp**.

## Method and validation
FASTA and GenBank sequences matched exactly, accession and metadata were checked, and original-file checksums were verified. GC content uses (G+C)/(A+C+G+T). Ambiguous bases are reported separately. Counts sum to sequence length; the canonical-base-weighted window GC agrees with the whole-sequence GC. Coordinates are 1-based, inclusive; windows do not wrap around the circular genome origin.

## Interpretation and limits
These are descriptive measurements of one reference record. We have not compared species, tested hypotheses, identified mutations, or detected biological anomalies. No ambiguous letters does not prove a sequence is free of errors or variation. Window composition can differ for many reasons; this first analysis does not attribute a cause. Window size and the shorter final window affect the visual comparison. Adjacent windows are not independent biological replicates.

The sequence letters are a digital sequence representation, not measured three-dimensional molecular coordinates. No structure prediction is performed.

## Reproduce
Open `notebooks/01_dog_mitochondrial_exploration.ipynb` in the project environment and run all cells. Raw files are reused offline. If missing, first run `python scripts/download_reference.py` with the project interpreter and network access. Exact environment versions are recorded in `requirements-lock.txt`.

## Outputs
- `nucleotide_counts.csv`
- `summary.json`
- `gc_windows_500bp.csv`
- `figures/nucleotide_composition.png`
- `figures/gc_windows_500bp.png`

## Attribution
NCBI RefSeq NC_002008.4. Original publication details are preserved in the GenBank record. Source usage policy: https://www.ncbi.nlm.nih.gov/home/about/policies/ . Public access is not treated as a blanket license assertion.
