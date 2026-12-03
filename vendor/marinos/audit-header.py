#!/usr/bin/env python3
"""List the pages of an app whose header is not the shared header.

    python3 vendor/marinos/audit-header.py .           # report
    python3 vendor/marinos/audit-header.py . --fail    # exit 1 when anything is found

Every page of an app that loads the shell (`marinos.js`), the home page and each page below it (generated pages too), draws the shared
header: `<marin-app-header app-name="...">`. This reads the app's HTML and the generator scripts in `scripts/` (vendored code, tests, docs
and data are skipped) and lists a page that
  - has a `<main>` and the shell but no `<marin-app-header>`;
  - draws its own header or a breadcrumb (`class="site-header"`, `header-inner`, `breadcrumb-nav`, `docs-brand-icon`, `app-header` on a plain
    element, `aria-label="Breadcrumb"`) or still writes the retired standalone banner (`class="marinos-banner"`);
  - sits below the home page and does not set `data-app-root` on `<body>`, so the app name would link to the page's own folder;
  - is the home page (`index.html` at the app's root) and its `<title>` does not end in ` | Marin County` (*Marin Pulse | Marin County*).
The app's own code (generators in `scripts/`, its JavaScript, Python and CSS; not vendored copies or tests) is read too: a line that names one of those classes or any breadcrumb is listed. A line that must name one ends with `audit-header: allow`.
"""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

SKIP = {"vendor", "node_modules", "tests", "archive", "learning", "packages", "docs", ".git", "build", "dist",
        "feeds", "data", "examples", "plans", "fixtures", "templates"}
MAIN = re.compile(r"<main\b", re.I)
SHELL = re.compile(r"marinos\.js", re.I)
HEADER_TAG = re.compile(r"<marin-app-header\b", re.I)
BODY = re.compile(r"<body\b([^>]*)>", re.I)
TITLE = re.compile(r"<title>([^<]*)</title>", re.I)
TITLE_END = " | Marin County"
CLASS = r"class=[\"'\\]*[^\"']*\b(?:{})\b"
OWN_HEADER = re.compile(r"<header\b[^>]*" + CLASS.format("site-header|app-header") + r"|" + CLASS.format("header-inner|breadcrumb-nav|docs-brand-icon|marinos-banner") + r"|aria-label=[\"']breadcrumb", re.I)
# In code: the retired header classes in any form (a selector or a string), the standalone banner written as markup, and any breadcrumb.
RETIRED_CODE = re.compile(r"site-header|header-inner|docs-brand-icon|breadcrumb|" + CLASS.format("marinos-banner"), re.I)
CODE_TYPES = {".js", ".mjs", ".cjs", ".py", ".css"}
ALLOW = "audit-header: allow"


def pages(app: Path):
    for path in sorted(app.rglob("*.html")):
        if not SKIP & set(path.relative_to(app).parts[:-1]):
            yield path


def audit(app: Path) -> list[str]:
    problems: list[str] = []
    for path in pages(app):
        text = path.read_text(encoding="utf-8", errors="replace")
        if not MAIN.search(text) or not SHELL.search(text):
            continue  # a stub or redirect page that does not load the shell is not an app page
        rel = path.relative_to(app).as_posix()
        headers = HEADER_TAG.findall(text)
        if not headers:
            problems.append(f"{rel}: no <marin-app-header>; the page has no shared header")
        if len(headers) > 1:
            problems.append(f"{rel}: {len(headers)} <marin-app-header> elements; keep one")
        if OWN_HEADER.search(text):
            problems.append(f"{rel}: draws its own header, breadcrumb or banner; use <marin-app-header> (the shell draws the banner and the header)")
        if rel == "index.html":
            title = TITLE.search(text)
            if not title or not title.group(1).strip().endswith(TITLE_END):
                problems.append(f"index.html: the browser tab title is {title.group(1).strip()!r}; write \"{{app name}}{TITLE_END}\"" if title else f"index.html: no <title>; write \"{{app name}}{TITLE_END}\"")
        if len(path.relative_to(app).parts) > 1:
            body = BODY.search(text)
            if body and "data-app-root" not in body.group(1):
                problems.append(f"{rel}: below the home page with no data-app-root on <body>; the app name would link to this page's folder (set data-app-root=../)")
    # The app's own code (generators in scripts/, its JavaScript, Python and style sheets), not vendored copies or tests.
    for path in sorted(app.rglob("*")):
        if path.suffix not in CODE_TYPES or not path.is_file() or SKIP & set(path.relative_to(app).parts[:-1]):
            continue
        for number, line in enumerate(path.read_text(encoding="utf-8", errors="replace").splitlines(), 1):
            found = RETIRED_CODE.search(line)
            if found and ALLOW not in line:
                problems.append(f"{path.relative_to(app).as_posix()}:{number}: still names the retired header markup `{found.group(0)}`; use <marin-app-header>")
    return problems


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("app", type=Path, help="The app's folder")
    parser.add_argument("--fail", action="store_true", help="exit 1 when anything is found")
    args = parser.parse_args()
    problems = audit(args.app.resolve())
    for problem in problems[:50]:
        print(problem)
    if len(problems) > 50:
        print(f"... and {len(problems) - 50} more")
    print(f"Header: {len(problems)} problem(s).")
    return 1 if problems and args.fail else 0


if __name__ == "__main__":
    sys.exit(main())
