"""Independently validate saved browser exports using the reference and SciPy.

Usage: python scripts/validate_browser_exports.py statistics.json experiment.json
"""
import json
import math
import sys
from pathlib import Path

from Bio import SeqIO
from Bio.Seq import Seq
from scipy.stats import binomtest


def main(statistics_path, experiment_path):
    stats = json.loads(Path(statistics_path).read_text(encoding="utf-8"))
    experiment = json.loads(Path(experiment_path).read_text(encoding="utf-8"))
    root = Path(__file__).resolve().parents[1]
    record = SeqIO.read(root / "data/raw/NC_002008.4.fasta", "fasta")
    window = stats["window"]
    sequence = str(record.seq[window["start_1based"] - 1:window["end_1based"]])
    assert window["sequence_5_to_3"] == sequence
    gc = sequence.count("G") + sequence.count("C")
    result = binomtest(gc, len(sequence), p=stats["null_gc_probability"])
    assert math.isclose(result.pvalue, stats["two_sided_binomial_pvalue"], abs_tol=1e-10)
    for entry in stats["composition"]:
        count = sum(sequence.count(base) for base in entry["bases"])
        assert entry["count"] == count
        ci = binomtest(count, len(sequence)).proportion_ci(confidence_level=stats["confidence_percent"] / 100, method="wilson")
        assert all(math.isclose(a, b, abs_tol=1e-10) for a, b in zip(ci, entry["wilson_interval"]))

    source, config, first = experiment["source"], experiment["config"], experiment["first"]
    original = str(record.seq[source["region"]["start_1based"] - 1:source["region"]["end_1based"]])
    assert source["sequence_5_to_3"] == original
    replay = ""
    start = source["region"]["start_1based"]
    for i in range(len(original) + 1):
        insertion = next((edit for edit in first["edits"] if edit["type"] == "insertion" and edit["gap_0based"] == i), None)
        if insertion:
            replay += insertion["to"]
        if i == len(original):
            break
        edit = next((edit for edit in first["edits"] if edit["type"] != "insertion" and edit["reference_position"] == start + i), None)
        if edit:
            assert edit["from"] == original[i]
        if not edit or edit["type"] != "deletion":
            replay += edit["to"] if edit else original[i]
    assert replay == first["sequence"]
    assert str(Seq(replay).complement()) == first["complement_3_to_5"]
    assert first["length"] == len(replay)
    for name, kind in [("substitutions", "substitution"), ("deletions", "deletion"), ("insertions", "insertion")]:
        assert first["counts"][name] == sum(edit["type"] == kind for edit in first["edits"])
        assert experiment["totals"][name] == sum(rep[name] for rep in experiment["replicates"])
    assert len(experiment["replicates"]) == config["replicates"]
    n = len(original)
    for rep in experiment["replicates"]:
        assert rep["length"] == n - rep["deletions"] + rep["insertions"]
        assert rep["substitutions"] + rep["deletions"] <= n
        assert 0 <= rep["insertions"] <= n + 1
    expected = experiment["expected_per_replicate"]
    assert math.isclose(expected["substitutions"], n * config["substitution"])
    assert math.isclose(expected["deletions"], n * config["deletion"])
    assert math.isclose(expected["insertions"], (n + 1) * config["insertion"])
    assert math.isclose(expected["length"], n * (1 - config["deletion"]) + (n + 1) * config["insertion"])
    print("PASS: browser statistics agree with SciPy and reference coordinates.")
    print("PASS: synthetic edit log replays exactly; complement, event totals, and expected counts agree.")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    main(*sys.argv[1:])
