"""Check coordinate boundaries and strand orientation against the saved reference."""
import json
import sys
import tempfile
import unittest
from pathlib import Path

from Bio import SeqIO
from Bio.Seq import Seq

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from export_dna import export_region


class ExportTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.output = Path(self.temporary.name) / "dna.json"
        self.record = SeqIO.read(ROOT / "data/raw/NC_002008.4.fasta", "fasta")

    def test_first_forty_bases_and_complement(self):
        data, path = export_region(output=self.output)
        expected = str(self.record.seq[:40]).upper()
        self.assertEqual(data["sequence_5_to_3"], expected)
        self.assertEqual(data["complement_3_to_5"], str(Seq(expected).complement()))
        self.assertEqual(data["reverse_complement_5_to_3"], str(Seq(expected).reverse_complement()))
        self.assertEqual([pair["position_1based"] for pair in data["pairs"]], list(range(1, 41)))
        self.assertEqual(json.loads(path.read_text()), data)

    def test_last_region_and_offset(self):
        start = len(self.record) - 39
        data, _ = export_region(start=start, output=self.output)
        self.assertEqual(data["sequence_5_to_3"], str(self.record.seq[-40:]).upper())
        self.assertEqual(data["pairs"][-1]["position_1based"], len(self.record))
        self.assertEqual(data["region"]["end_1based"], len(self.record))

    def test_reject_invalid_coordinates(self):
        for start, length in [(0, 40), (-1, 40), (1, 0), (1, 201), (len(self.record), 2)]:
            with self.subTest(start=start, length=length), self.assertRaises(ValueError):
                export_region(start, length, self.output)


if __name__ == "__main__":
    unittest.main()
