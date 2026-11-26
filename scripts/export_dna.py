"""Export a bounded, canonical DNA region from the verified local reference."""

import argparse
import hashlib
import json
from pathlib import Path

from Bio import SeqIO
from Bio.Seq import Seq

ROOT = Path(__file__).resolve().parents[1]
ACCESSION = "NC_002008.4"


def export_region(start=1, length=40, output=None):
    """Use 1-based inclusive coordinates; do not wrap around the genome origin."""
    if not isinstance(start, int) or not isinstance(length, int) or start < 1 or not 1 <= length <= 200:
        raise ValueError("Use start >= 1 and a length between 1 and 200 bases.")
    raw = ROOT / "data" / "raw"
    manifest = json.loads((raw / f"{ACCESSION}.provenance.json").read_text(encoding="utf-8"))
    path = raw / f"{ACCESSION}.fasta"
    entry = next(item for item in manifest["files"] if item["filename"] == path.name)
    if hashlib.sha256(path.read_bytes()).hexdigest() != entry["sha256"]:
        raise ValueError("Reference FASTA checksum differs from the provenance manifest.")
    record = SeqIO.read(path, "fasta")
    if record.id != ACCESSION:
        raise ValueError("Reference accession does not match the expected version.")
    end = start + length - 1
    if end > len(record):
        raise ValueError(f"Region ends beyond the {len(record):,}-base reference.")
    sequence = str(record.seq[start - 1:end]).upper()
    if set(sequence) - set("ACGT"):
        raise ValueError("This educational viewer requires unambiguous A/C/G/T bases.")
    complement = str(Seq(sequence).complement())
    payload = {
        "schema_version": 1,
        "organism": manifest["organism"],
        "common_name": "Domestic dog",
        "accession_version": ACCESSION,
        "description": manifest["description"],
        "source_url": manifest["source_record"],
        "source_fasta_sha256": entry["sha256"],
        "source_retrieved_at_utc": entry["retrieved_at_utc"],
        "reference_length_bp": len(record),
        "region": {"start_1based": start, "end_1based": end, "length_bp": length,
                   "coordinate_convention": "1-based inclusive; no origin wrapping"},
        "sequence_5_to_3": sequence,
        "complement_3_to_5": complement,
        "reverse_complement_5_to_3": str(Seq(sequence).reverse_complement()),
        "pairs": [{"position_1based": start + i, "reference_base": base,
                   "complementary_base": complement[i]} for i, base in enumerate(sequence)],
        "model": {
            "kind": "Simplified educational B-DNA-style double helix",
            "handedness": "right-handed", "base_pairs_per_turn": 10.5,
            "rise_per_base_pair_nm": 0.34, "radius_nm": 1.0,
            "limitations": "Sequence-derived illustration, not measured or predicted molecular coordinates. Spheres represent bases, not atoms; connectors do not depict individual hydrogen bonds. Equal opposing backbones omit major/minor groove geometry, sugars, phosphates, and sequence-dependent conformation. Strand directions are antiparallel. The complement is computed, not separately observed."
        }
    }
    destination = Path(output) if output is not None else ROOT / "web/dna-helix/data/dna.json"
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    return payload, destination


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--start", type=int, default=1, help="1-based first reference position")
    parser.add_argument("--length", type=int, default=40, help="1 to 200 bases; default 40")
    args = parser.parse_args()
    data, destination = export_region(args.start, args.length)
    print(f"Exported {ACCESSION}:{data['region']['start_1based']}-{data['region']['end_1based']} to {destination}")
    print("Reference  5′ " + data["sequence_5_to_3"] + " 3′")
    print("Complement 3′ " + data["complement_3_to_5"] + " 5′")
