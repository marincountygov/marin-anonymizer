#!/usr/bin/env python3
"""List the places an app writes its own line above a list of results instead of using the shell's <marin-results>.

    python3 vendor/marinos/audit-results.py .            # report
    python3 vendor/marinos/audit-results.py . --fail     # exit 1 when anything is found

<marin-results> (App Shell 3.6.0) draws "Last updated", the count ("24 results") and the choices that narrow it, and
says them to screen readers. The filter column gives it the count and the choices, so an app writes no words of its
own. This lists a results-line.js an app still carries, a call to marinResultsLine, a hand-written count line
(.mm-results-summary, data-filter-results) and its styles, a setResults call that passes words as well as the count,
and a hand-written "Last updated:" line.

Mark a line that has a reason, or the line above it, with a comment containing "audit-results: allow" and the reason.
No dependencies.
"""
from __future__ import annotations

import argparse
from pathlib import Path
import re
import sys

SKIP_DIRS = {".git", "node_modules", "vendor", "libs", "lib", "tests", "docs", "plans", "archive", "dist", "__pycache__"}
SUFFIXES = {".js", ".mjs", ".html", ".css"}
ALLOW = "audit-results: allow"
USE = "use <marin-results>"
RULES = (
    ({".js", ".mjs", ".html"}, re.compile(r"\bmarinResultsLine\b|results-line\.js"), f"the app's own results line; {USE}"),
    ({".js", ".mjs", ".html"}, re.compile(r"mm-results-summary|data-filter-results"), f"a hand-written count line; {USE}"),
    ({".css"}, re.compile(r"\.mm-results-summary|\.results-line__\w+"), "styles for a hand-written count line; the shell styles <marin-results>"),
    ({".js", ".mjs"}, re.compile(r"\.setResults\(\s*[^,()]+(?:\([^()]*\))?[^,()]*,"), "setResults gets only the count; <marin-results> writes the words"),
    ({".js", ".mjs", ".html"}, re.compile(r"Last updated:"), "a hand-written \"Last updated\" line; set <marin-results updated>"),
)


def scan(root: Path) -> list[tuple[str, int, str]]:
    findings = []
    for path in sorted(root.rglob("*")):
        if not path.is_file() or path.suffix not in SUFFIXES or path.name.endswith(".min.js"):
            continue
        if SKIP_DIRS & set(path.relative_to(root).parts[:-1]):
            continue
        if path.name == "results-line.js":
            findings.append((str(path.relative_to(root)), 1, f"the app's own results line; {USE}"))
            continue
        text = path.read_text(encoding="utf-8", errors="replace")
        lines = text.split("\n")
        for suffixes, pattern, message in RULES:
            if path.suffix not in suffixes:
                continue
            for match in pattern.finditer(text):
                line = text.count("\n", 0, match.start()) + 1
                if any(ALLOW in lines[i] for i in (line - 1, line - 2) if 0 <= i < len(lines)):
                    continue
                findings.append((str(path.relative_to(root)), line, message))
    return findings


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("app", nargs="?", default=".", help="the app's folder")
    parser.add_argument("--fail", action="store_true", help="exit 1 when anything is found")
    args = parser.parse_args()
    root = Path(args.app).resolve()
    findings = scan(root)
    for file, line, message in findings:
        print(f"  {file}:{line}: {message}")
    print(f"Results line: {root.name}: {len(findings)} problem(s).")
    return 1 if findings and args.fail else 0


if __name__ == "__main__":
    sys.exit(main())
