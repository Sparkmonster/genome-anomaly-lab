"""Review Git's upload candidates without printing matched sensitive values.

Write the review outside the repository: python scripts/review_upload.py ../upload-review
This heuristic review supplements manual dataset and screenshot inspection.
"""
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PATTERNS = {
    "private_key": r"-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----",
    "github_token": r"(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{30,})",
    "openai_style_key": r"\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{24,}",
    "aws_access_key": r"\b(?:AKIA|ASIA)[A-Z0-9]{16}\b",
    "slack_token": r"\bxox[baprs]-[A-Za-z0-9-]{15,}",
    "credential_in_url": r"https?://[^\s/:'\"]+:[^\s/@'\"]+@",
    "machine_specific_path": r"(?i)(?<![A-Za-z0-9:/\\|])(?:[A-Z]:[\\/]+Users[\\/]+[^\\/\s\"]+|/Users/[^/\s\"]+|/home/[^/\s\"]+)",
}
FORBIDDEN_PARTS = {".git", ".venv", "node_modules", ".jupyter-runtime", "__pycache__", "dist"}
SECRET_SUFFIXES = {".pem", ".key", ".p12", ".pfx", ".kdbx"}


def main(destination):
    report_dir = Path(destination).resolve()
    if report_dir == ROOT or ROOT in report_dir.parents:
        raise ValueError("Keep the pre-push review outside the upload repository.")
    report_dir.mkdir(parents=True, exist_ok=True)
    paths = subprocess.check_output(["git", "ls-files", "--cached", "--others", "--exclude-standard", "-z"], cwd=ROOT).decode().split("\0")
    staged = set(subprocess.check_output(["git", "ls-files", "-z"], cwd=ROOT).decode().split("\0"))
    inventory, findings = [], []
    for relative in sorted(set(path for path in paths if path)):
        path = ROOT / relative
        payload = subprocess.check_output(["git", "show", f":{relative}"], cwd=ROOT) if relative in staged else path.read_bytes()
        inventory.append({"path": relative, "bytes": len(payload), "sha256": hashlib.sha256(payload).hexdigest()})
        parts = set(Path(relative).parts)
        if parts & FORBIDDEN_PARTS or path.suffix.lower() in SECRET_SUFFIXES or (path.name.startswith(".env") and path.name not in {".env.example", ".env.sample"}):
            findings.append({"file": relative, "category": "unexpected_private_or_generated_file"})
        if len(payload) > 10 * 1024 * 1024:
            findings.append({"file": relative, "category": "file_over_10_MiB"})
        if path.suffix.lower() in {".png", ".jpg", ".jpeg", ".gif", ".pdf"}:
            continue
        text = payload.decode("utf-8-sig")
        for category, pattern in PATTERNS.items():
            for match in re.finditer(pattern, text):
                findings.append({"file": relative, "line": text.count("\n", 0, match.start()) + 1, "category": category})
    report = {
        "file_count": len(inventory), "total_bytes": sum(entry["bytes"] for entry in inventory),
        "largest_files": sorted(inventory, key=lambda entry: entry["bytes"], reverse=True)[:10],
        "findings": findings,
        "scope": "Staged Git blob contents when available, otherwise untracked candidates; common credential signatures, private key files, embedded credentials in URLs, machine-specific paths, generated directories, and size checks. This is a heuristic, not a guarantee against every possible secret.",
        "dataset_review": "Public NCBI dog mitochondrial reference NC_002008.4 plus derived statistics and labeled synthetic mutations. Synced sources outside this repository are excluded. Figures and screenshots were reviewed as scientific/app outputs.",
        "files": inventory,
    }
    (report_dir / "security-and-size-review.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    lines = ["# Files proposed for the initial GitHub upload", "", "No push has been performed.", "",
             f"{len(inventory)} files; {report['total_bytes']:,} bytes before Git compression.", "",
             "| Repository path | Bytes |", "| --- | ---: |"]
    lines += [f"| `{entry['path']}` | {entry['bytes']:,} |" for entry in inventory]
    lines += ["", "Local environments, installed dependencies, runtime/cache files, build output, and this review folder are excluded."]
    (report_dir / "files-to-upload.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Reviewed {len(inventory)} files ({report['total_bytes']:,} bytes). Findings: {len(findings)}.")
    for item in findings:
        print(item["file"], item.get("line", ""), item["category"])
    if findings:
        raise SystemExit(1)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else ROOT.parent / "upload-review")
