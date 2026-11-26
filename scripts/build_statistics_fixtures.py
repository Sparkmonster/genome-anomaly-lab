"""Generate independent SciPy reference values for the browser statistics tests."""
import json
from pathlib import Path

import scipy
from scipy.stats import binom, binomtest

cases = []
for n, k, p in [(1, 0, 0.5), (1, 1, 0.5), (40, 12, 0.5), (40, 12, 0.3),
                (40, 0, 0), (40, 1, 0), (40, 40, 1), (40, 39, 1),
                (200, 199, 0.99), (200, 0, 0.01), (200, 80, 0.3965)]:
    result = binomtest(k, n, p=p)
    intervals = {}
    for confidence in [90, 95, 99]:
        ci = result.proportion_ci(confidence_level=confidence / 100, method="wilson")
        intervals[confidence] = [float(ci.low), float(ci.high)]
    cases.append({"n": n, "k": k, "p": p, "pvalue": float(result.pvalue),
                  "pmf": binom.pmf(list(range(n + 1)), n, p).tolist(), "wilson": intervals})

destination = Path(__file__).resolve().parents[1] / "web/dna-helix/tests/statistics-fixtures.json"
destination.write_text(json.dumps({"generator": f"SciPy {scipy.__version__}: binom.pmf, binomtest, proportion_ci(method='wilson')", "cases": cases}, indent=2) + "\n", encoding="utf-8")
print(f"Saved {len(cases)} independent reference cases to {destination.name}.")
