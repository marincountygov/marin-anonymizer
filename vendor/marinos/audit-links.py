#!/usr/bin/env python3
"""List links that work against the shell's link context (App Shell 2.20.0).

    python3 vendor/marinos/audit-links.py .           # report
    python3 vendor/marinos/audit-links.py . --fail    # exit 1 when anything is found

The shell gives every link an icon and words that say what it does (phone, email, file type and size, another site),
and opens outside links in the same tab; only feeds and maps keep a new tab. This reads the app's HTML and its own code
(vendored code, tests, docs and data are skipped) and lists
  - a `tel:` link in HTML whose address is not `tel:+1` and ten digits;
  - a plain link (not a button) that says "opens in a new tab" or "new window" itself: the shell says it;
  - a plain link in HTML with `target="_blank"` that is not a feed or a map;
  - a line of the app's code that sets `target` to `_blank` (a feed or map link may: end the line with `audit-links: allow`);
  - a plain phone, email or file link that draws its own icon: the shell draws it, and leaves a link with its own icon alone.
"""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

SKIP = {"vendor", "node_modules", "tests", "archive", "learning", "packages", "docs", ".git", "build", "dist",
        "feeds", "data", "examples", "plans", "fixtures", "templates"}
CODE_TYPES = {".js", ".mjs", ".cjs", ".py"}
ALLOW = "audit-links: allow"
LINK = re.compile(r"<a\b([^>]*)>(.*?)</a>", re.I | re.S)
GOOD_TEL = re.compile(r"^\+1\d{10}$")
NEW_TAB_WORDS = re.compile(r"new (?:tab|window)", re.I)
BLANK_CODE = re.compile(r"""target\s*[=:,]\s*\(?\s*[\\"'`]*_blank|["']target["']\s*,\s*["']_blank""", re.I)
BUTTON = re.compile(r"""role\s*=\s*["']button|class\s*=\s*["'][^"']*\b(?:action-button|copy-button|primary|secondary|app-link|feedback-link)\b""", re.I)
FILE = re.compile(r"\.(?:pdf|docx?|odt|rtf|txt|xlsx?|ods|csv|tsv|pptx?|odp|json|geojson|xml|kml|md|zip|ics)(?:[?#]|$)", re.I)
FEED_OR_MAP = re.compile(r"(?:\.rss|\.atom|/rss(?:\.xml)?|/feed|/atom(?:\.xml)?)(?:[?#]|$)|maps\.google\.|maps\.apple\.com|google\.[a-z.]+/maps|bing\.com/maps|openstreetmap\.org|^geo:", re.I)


def attribute(attrs: str, name: str) -> str:
    match = re.search(rf"""(?:^|\s){name}\s*=\s*(?:"([^"]*)"|'([^']*)')""", attrs, re.I)
    return (match.group(1) if match.group(1) is not None else match.group(2)) if match else ""


def files(app: Path, suffixes: set[str]):
    for path in sorted(app.rglob("*")):
        if path.is_file() and path.suffix in suffixes and not SKIP & set(path.relative_to(app).parts[:-1]):
            yield path


def line_of(text: str, index: int) -> int:
    return text.count("\n", 0, index) + 1


def audit(app: Path) -> list[str]:
    problems: list[str] = []
    for path in files(app, {".html"}):
        text = path.read_text(encoding="utf-8", errors="replace")
        rel = path.relative_to(app).as_posix()
        for match in LINK.finditer(text):
            attrs, inner = match.group(1), match.group(2)
            href = attribute(attrs, "href")
            where = f"{rel}:{line_of(text, match.start())}"
            if href.lower().startswith("tel:") and not GOOD_TEL.match(href[4:]):
                problems.append(f"{where}: tel: address {href!r} is not tel:+1 and ten digits")
            if BUTTON.search(attrs) or attribute(attrs, "data-link-context") == "off":
                continue
            if NEW_TAB_WORDS.search(attribute(attrs, "aria-label")) or NEW_TAB_WORDS.search(re.sub(r"<[^>]+>", "", inner)):
                problems.append(f"{where}: link says it opens a new tab itself; the shell says it")
            if attribute(attrs, "target").lower() == "_blank" and not FEED_OR_MAP.search(href):
                problems.append(f"{where}: target=\"_blank\" on a link that is not a feed or map; outside links open in the same tab")
            if "<svg" in inner.lower() and (re.match(r"(?:tel|mailto|sms):", href, re.I) or FILE.search(href)):
                problems.append(f"{where}: {href.split(':')[0] if ':' in href else 'file'} link draws its own icon; the shell draws it")
    for path in files(app, CODE_TYPES):
        if path.name == "audit-links.py":
            continue
        rel = path.relative_to(app).as_posix()
        for number, line in enumerate(path.read_text(encoding="utf-8", errors="replace").splitlines(), 1):
            if ALLOW in line:
                continue
            if BLANK_CODE.search(line):
                problems.append(f"{rel}:{number}: sets target to _blank; outside links open in the same tab (a feed or map link: end the line with `{ALLOW}`)")
    return problems


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("app", type=Path)
    parser.add_argument("--fail", action="store_true", help="exit 1 when anything is found")
    args = parser.parse_args()
    problems = audit(args.app.resolve())
    for problem in problems[:50]:
        print(problem)
    if len(problems) > 50:
        print(f"... and {len(problems) - 50} more")
    print(f"Links: {len(problems)} problem(s).")
    return 1 if problems and args.fail else 0


if __name__ == "__main__":
    sys.exit(main())
