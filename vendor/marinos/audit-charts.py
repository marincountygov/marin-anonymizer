#!/usr/bin/env python3
"""List any chart library an app carries or loads. Every chart comes from the shell's marincharts.js.

    python3 vendor/marinos/audit-charts.py .            # report
    python3 vendor/marinos/audit-charts.py . --fail     # exit 1 when anything is found

The shell draws every chart with its own SVG code (`[data-chart]` and `marinChart`, App Shell 3.12.0), so no app ships
Chart.js or any other chart library. This lists:

- a chart library's file: `chart.min.js`, `chart.umd.js`, a copy of D3, ECharts, Highcharts, ApexCharts, Plotly, Vega,
  Chartist, uPlot and the like, and a library's license file (`CHART_LICENSE.md`);
- a page or script that loads one from a file or another site, or imports one;
- `data-chart-lib`, `window.Chart` and `new Chart(`, which only Chart.js reads or makes;
- a chart library in `package.json`, and in `THIRD_PARTY_NOTICES.md`.

The shell's own files (`vendor/marinos/`) and the app's tests, docs and plans are not read. Mark a line that has a
reason, or the line above it, with a comment containing "audit-charts: allow" and the reason. No dependencies.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
import re
import sys

SKIP_DIRS = {".git", "node_modules", "tests", "docs", "plans", "archive", "__pycache__"}
SUFFIXES = {".js", ".mjs", ".html", ".htm"}
ALLOW = "audit-charts: allow"
USE = "draw it with the shell's [data-chart] or marinChart"
# Library names, as file names start and as packages are called.
LIBRARIES = (r"chart\.?js|chart\.umd|d3|d3-[\w-]+|echarts|highcharts|highstock|apexcharts|plotly|plotly\.js[\w-]*|"
             r"vega|vega-[\w-]+|recharts|chartist|uplot|c3|nvd3|billboard\.?js|frappe-charts|amcharts\d*|@amcharts/[\w-]+|"
             r"zingchart|canvasjs|dygraphs?|@nivo/[\w-]+|victory|chartkick|britecharts")
# A library file: named after one, anywhere, or Chart.js's own name in a vendor folder. An app's own `assets/chart.js`
# (an adapter over marinChart) is not one.
LIBRARY_FILE = re.compile(rf"^(?:chart\.min|chart\.umd(?:\.min)?|(?:d3|echarts|highcharts|highstock|apexcharts|plotly|vega|vega-lite|vega-embed|"
                          rf"chartist|uplot|c3|nvd3|billboard|frappe-charts|amcharts\d*|zingchart|canvasjs|dygraphs?|chartkick)(?:[.-][\w.-]*)?)\.(?:m?js|css)$", re.I)
VENDOR_CHART_JS = re.compile(r"^chart(?:\.\w+)*\.m?js$", re.I)
LICENSE_FILE = re.compile(r"^(?:CHART|CHARTJS|D3|ECHARTS|HIGHCHARTS|PLOTLY|APEXCHARTS)_LICENSE(?:\.\w+)?$", re.I)
RULES = (
    (re.compile(r"\bdata-chart-lib\b"), "data-chart-lib names a chart library; remove it, the shell draws the chart"),
    (re.compile(r"\bwindow\.Chart\b|\bnew\s+Chart\s*\("), f"Chart.js code; {USE}"),
    (re.compile(r"""["'`][^"'`\s]*?(?:\bchart(?:\.umd)?\.min\.m?js|\bchart\.umd\.m?js|\b(?:vendor|libs?|third_party)/chart\.m?js|/chart\.js@|npm/chart\.js|/d3(?:@|\.v\d|(?:\.min)?\.m?js)|"""
                r"""\becharts\b|\bhighcharts\b|\bapexcharts\b|\bplotly\b|\bvega-(?:embed|lite)\b|\bchartist\b|\buplot\b|"""
                r"""gstatic\.com/charts|google\.com/jsapi)[^"'`\s]*["'`]""", re.I),
     f"loads a chart library; {USE}"),
    (re.compile(rf"""(?:\bfrom\s+|\bimport\s*\(\s*|\brequire\s*\(\s*)["'](?:{LIBRARIES})(?:/[^"']*)?["']""", re.I),
     f"imports a chart library; {USE}"),
)
NOTICE = re.compile(r"\b(?:Chart\.js|D3\.js|ECharts|Highcharts|ApexCharts|Plotly|Vega-Lite|Chartist|uPlot|amCharts)\b")
PACKAGE = re.compile(rf"^(?:{LIBRARIES})$", re.I)


def own_file(root: Path, path: Path) -> bool:
    parts = path.relative_to(root).parts[:-1]
    if SKIP_DIRS & set(parts):
        return False
    # The shell's own files, installed or built, are the shell's to check.
    return not any(parts[i:i + 2] == ("vendor", "marinos") for i in range(len(parts)))


def allowed(lines: list[str], line: int) -> bool:
    return any(ALLOW in lines[i] for i in (line - 1, line - 2) if 0 <= i < len(lines))


def scan(root: Path) -> list[tuple[str, int, str]]:
    findings = []
    for path in sorted(root.rglob("*")):
        if not path.is_file() or not own_file(root, path):
            continue
        rel = str(path.relative_to(root))
        parts = path.relative_to(root).parts[:-1]
        in_vendor = bool({"vendor", "lib", "libs", "third_party"} & set(parts))
        if LIBRARY_FILE.match(path.name) or (in_vendor and VENDOR_CHART_JS.match(path.name)):
            findings.append((rel, 1, f"a chart library's file; delete it and {USE}"))
            continue
        if LICENSE_FILE.match(path.name):
            findings.append((rel, 1, "a chart library's license; delete it with the library"))
            continue
        if path.name == "package.json":
            try:
                data = json.loads(path.read_text(encoding="utf-8"))
            except (OSError, ValueError):
                continue
            for group in ("dependencies", "devDependencies", "peerDependencies", "optionalDependencies"):
                for name in (data.get(group) or {}) if isinstance(data, dict) else ():
                    if PACKAGE.match(name):
                        findings.append((rel, 1, f"{group} has the chart library {name}; {USE}"))
            continue
        if path.name.upper().startswith("THIRD_PARTY_NOTICES"):
            lines = path.read_text(encoding="utf-8", errors="replace").split("\n")
            for number, text in enumerate(lines, 1):
                if NOTICE.search(text) and not allowed(lines, number):
                    findings.append((rel, number, "the notices name a chart library; remove the line with the library"))
            continue
        if path.suffix not in SUFFIXES:
            continue
        text = path.read_text(encoding="utf-8", errors="replace")
        lines = text.split("\n")
        seen = set()  # one finding a line, from the first rule that matches it
        for pattern, message in RULES:
            for match in pattern.finditer(text):
                line = text.count("\n", 0, match.start()) + 1
                if line not in seen and not allowed(lines, line):
                    seen.add(line)
                    findings.append((rel, line, message))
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
    print(f"Chart libraries: {root.name}: {len(findings)} problem(s).")
    return 1 if findings and args.fail else 0


if __name__ == "__main__":
    sys.exit(main())
