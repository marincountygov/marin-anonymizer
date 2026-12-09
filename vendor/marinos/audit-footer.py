#!/usr/bin/env python3
"""List the pages of an app whose footer is not the shared footer.

    python3 vendor/marinos/audit-footer.py .           # report
    python3 vendor/marinos/audit-footer.py . --fail    # exit 1 when anything is found

Every page of an app that loads the shell (`marinos.js`), the home page and each page below it (generated pages too), draws the shared footer:
`<marin-app-footer app-name="...">`, which holds the app's links, one MarinOS link and the feedback link
(App Shell 2.14.0 and later). This reads the app's HTML (vendored code, tests, docs and data are skipped) and lists a page that
  - has a `<main>` and the shell but no `<marin-app-footer>`;
  - draws its own footer or feedback link (`<footer role="contentinfo">`, `class="site-footer"` or `app-footer`, `class="app-feedback"`; a plain `<footer>` in an article or dialog is fine) or still has the retired `<marin-app-feedback>` tag;
  - sits below the app's home page, has no `<marin-app-info>` of its own and gives its footer no `app-url`, so About, Security and
    the other footer links would point at sections that are not on the page (set `app-url="../"`, or `../../`);
  - gives its footer a `feedback-url` that is not a full `https://` address (the link would be left out).
  - gives its footer `platform-name` (ignored since App Shell 3.4.0: the MarinOS link always says MarinOS), or
    `hide-platform-link` when the app is not MarinOS (only MarinOS leaves out the link back to MarinOS).
It also reads the app's own code (generators in `scripts/`, its JavaScript, Python and CSS; not vendored copies or tests) and lists a line that still names a retired footer name:
`marin-app-feedback`, `site-footer`, `footer-inner`, `class="app-feedback"` or `role="contentinfo"`. A line that must name one
(a check that the tag is gone) ends with `audit-footer: allow`.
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
FOOTER_TAG = re.compile(r"<marin-app-footer\b([^>]*)>", re.I)
# A page footer: a footer element with the contentinfo role or a footer class, or the old feedback link. A plain
# <footer> inside an article or dialog (its buttons, its byline) is valid and is not listed.
OWN_FOOTER = re.compile(r"<footer\b[^>]*(?:role=[\"']contentinfo[\"']|class=[\"'][^\"']*\b(?:site-footer|app-footer)\b)|class=[\"'][^\"']*\bapp-feedback\b", re.I)
RETIRED = re.compile(r"<marin-app-feedback\b", re.I)
INFO = re.compile(r"<marin-app-info\b", re.I)
# Names of the footer markup that no page draws any more. A generator that still writes one brings the old footer back.
RETIRED_CODE = re.compile(r"marin-app-feedback|site-footer|footer-inner|class=[\"'\\]*[^\"']*\bapp-feedback\b|role=[\"'\\]*contentinfo", re.I)
CODE_TYPES = {".js", ".mjs", ".cjs", ".py", ".css"}
ALLOW = "audit-footer: allow"


def attribute(attrs: str, name: str) -> str | None:
    match = re.search(rf"""(?:^|\s){name}\s*=\s*(?:"([^"]*)"|'([^']*)')""", attrs)
    return (match.group(1) if match.group(1) is not None else match.group(2)) if match else None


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
        footers = FOOTER_TAG.findall(text)
        if not footers:
            problems.append(f"{rel}: no <marin-app-footer>; the page has no shared footer")
        if len(footers) > 1:
            problems.append(f"{rel}: {len(footers)} <marin-app-footer> elements; keep one")
        if RETIRED.search(text):
            problems.append(f"{rel}: the retired <marin-app-feedback> tag; the footer draws the feedback link")
        if OWN_FOOTER.search(text):
            problems.append(f"{rel}: draws its own footer or feedback link; use <marin-app-footer> (it draws both)")
        below_home = len(path.relative_to(app).parts) > 1
        for attrs in footers:
            if below_home and not INFO.search(text) and not (attribute(attrs, "app-url") or "").strip():
                problems.append(f"{rel}: below the home page with no <marin-app-info> and no app-url on the footer; its About, Security and other links go nowhere (set app-url=\"../\")")
            feedback = (attribute(attrs, "feedback-url") or "").strip()
            if feedback and not feedback.startswith("https://"):
                problems.append(f"{rel}: feedback-url must be a full https:// address: {feedback}")
            if attribute(attrs, "platform-name") is not None:
                problems.append(f"{rel}: platform-name is ignored; remove it (the MarinOS link always says MarinOS)")
            if re.search(r"(?:^|\s)hide-platform-link\b", attrs) and (attribute(attrs, "app-name") or "").strip() != "MarinOS":
                problems.append(f"{rel}: hide-platform-link leaves out the link back to MarinOS; only MarinOS itself sets it")
    # The app's own code (generators in scripts/, its JavaScript, Python and style sheets), not vendored copies or tests.
    for path in sorted(app.rglob("*")):
        if path.suffix not in CODE_TYPES or not path.is_file() or SKIP & set(path.relative_to(app).parts[:-1]):
            continue
        for number, line in enumerate(path.read_text(encoding="utf-8", errors="replace").splitlines(), 1):
            found = RETIRED_CODE.search(line)
            if found and ALLOW not in line:
                problems.append(f"{path.relative_to(app).as_posix()}:{number}: still names the retired footer markup `{found.group(0)}`; use <marin-app-footer>")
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
    print(f"Footer: {len(problems)} problem(s).")
    return 1 if problems and args.fail else 0


if __name__ == "__main__":
    sys.exit(main())
