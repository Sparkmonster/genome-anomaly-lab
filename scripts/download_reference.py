"""Download and validate the first reference; reruns verify the cached originals."""

import hashlib
import io
import json
import time
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from Bio import SeqIO

ROOT = Path(__file__).resolve().parents[1]
ACCESSION = "NC_002008.4"
RAW = ROOT / "data" / "raw"
MANIFEST = RAW / f"{ACCESSION}.provenance.json"


def main():
    RAW.mkdir(parents=True, exist_ok=True)
    if MANIFEST.exists():
        metadata = json.loads(MANIFEST.read_text(encoding="utf-8"))
        for entry in metadata["files"]:
            assert hashlib.sha256((RAW / entry["filename"]).read_bytes()).hexdigest() == entry["sha256"], "Cached file checksum changed"
        print(f"Verified cached originals: {ACCESSION}")
        return

    files, records = [], {}
    for index, (rettype, extension, parser) in enumerate([
        ("fasta", "fasta", "fasta"), ("gbwithparts", "gb", "genbank")
    ]):
        if index:
            time.sleep(0.4)
        url = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?" + urlencode({
            "db": "nuccore", "id": ACCESSION, "rettype": rettype,
            "retmode": "text", "tool": "genome_anomaly_lab"
        })
        with urlopen(Request(url, headers={"User-Agent": "GenomeAnomalyLab/0.1"}), timeout=45) as response:
            payload = response.read()
        record = SeqIO.read(io.StringIO(payload.decode("utf-8")), parser)
        assert record.id == ACCESSION, f"Unexpected accession: {record.id}"
        path = RAW / f"{ACCESSION}.{extension}"
        if path.exists() and path.read_bytes() != payload:
            raise RuntimeError(f"Refusing to replace existing original: {path}")
        path.write_bytes(payload)
        records[parser] = record
        files.append({"filename": path.name, "url": url,
                      "retrieved_at_utc": datetime.now(timezone.utc).isoformat(),
                      "sha256": hashlib.sha256(payload).hexdigest()})

    fasta, annotated = records["fasta"], records["genbank"]
    assert str(fasta.seq).upper() == str(annotated.seq).upper(), "FASTA and GenBank differ"
    assert annotated.annotations["organism"] == "Canis lupus familiaris"
    assert annotated.annotations.get("topology") == "circular"
    assert "mitochondrion" in annotated.description.lower()
    metadata = {
        "accession_version": ACCESSION,
        "organism": annotated.annotations["organism"],
        "description": annotated.description,
        "length_bp": len(fasta),
        "topology": annotated.annotations.get("topology"),
        "record_date": annotated.annotations.get("date"),
        "source_record": f"https://www.ncbi.nlm.nih.gov/nuccore/{ACCESSION}",
        "selection_reason": "One complete, versioned animal mitochondrial RefSeq for introductory sequence analysis; convenience selection, not a representative sample of dogs.",
        "source_usage_policy": "https://www.ncbi.nlm.nih.gov/home/about/policies/",
        "attribution_note": "Cite the NCBI accession and original publications listed in the saved GenBank record. Check applicable source terms before redistribution; public access alone is not a blanket license claim.",
        "files": files
    }
    MANIFEST.write_text(json.dumps(metadata, indent=2) + "\n", encoding="utf-8")
    print(f"Saved and cross-validated {ACCESSION}: {len(fasta):,} bp; {metadata['organism']}")


if __name__ == "__main__":
    main()
