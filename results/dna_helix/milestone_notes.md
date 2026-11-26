# DNA helix milestone

Implemented the local Jupyter → Python sequence → JSON → Three.js pipeline using
the saved dog mitochondrial reference NC_002008.4, positions 1–40 (1-based inclusive).
The computed complement is aligned 3′→5′ against the reference's 5′→3′ orientation.

## Verification performed

- Executed all code cells in `notebooks/02_export_dna_for_threejs.ipynb` successfully.
- Three Python tests passed: default extraction/complement, offset/end-of-record
  extraction, and invalid coordinate rejection.
- Four JavaScript tests passed: export validation and complementarity, invalid-data
  rejection, paired geometry/rise, and right-handedness/full-turn geometry.
- The local server returned HTTP 200 for the page, sequence JSON, Three.js module,
  and application script.
- Visually confirmed the 40-pair model in the in-app browser, including the layouts
  shown at its narrow and medium widths during verification.
- Selected positions 4 and 40 from the sequence rows; the inspector showed A–T and
  G–C respectively with the correct reference coordinates.
- Exercised mouse drag, mouse wheel zoom, zoom/rotate buttons, reset, optional slow
  rotation, and the base-letter toggle.
- No browser console errors or warnings were reported at the final check.
- Saved `viewer-preview.jpg` from the completed viewer.

The temporary verification server is stopped after checking. To reopen the viewer,
use `Start-DNA-Viewer.cmd` and visit http://127.0.0.1:8000.

## Limits

This milestone depicts sequence identity and idealized complementary pairing.
It does not provide atom-level geometry, grooves, experimentally observed structure,
sequence-dependent conformation, native circular-genome packaging, or biological
anomaly findings. Music reactivity remains a later milestone.
