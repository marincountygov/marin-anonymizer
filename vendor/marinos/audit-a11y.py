#!/usr/bin/env python3
"""List page markup that fails Lighthouse's accessibility checks, and style sheet imports that slow a page.

    python3 vendor/marinos/audit-a11y.py .           # report
    python3 vendor/marinos/audit-a11y.py . --fail    # exit 1 when a problem is found

Reads the app's own HTML and CSS (vendored code, tests, docs and generated data are skipped) and lists:

  - a heading that skips a level (an h3 directly under the page's h1). `<marin-app-header>` draws the h1, unless it has
    `title-heading="false"`. A card title takes the level the page needs and looks the same,
  - a list of cards that script fills (`.search-results-list`) with no heading above it but the page's title:
    its card titles are `h3`, so a visually hidden `h2` goes above the list,
  - a form field with no name: no `<label>`, `aria-label`, `aria-labelledby` or `title`. A field hidden from view with a
    class still needs a name; one with the `hidden` attribute does not,
  - a page that uses the shell header and has no `<main>`,
  - an `@import` of a style sheet (a note only, never a failure): each one is fetched after the one before it,
  - a script in the page head with a `src` and no `defer`, `async` or `type="module"` (a note only, one for each script
    across the app): the page shows nothing until it has downloaded and run. Add `defer`, or fetch the library when its
    feature is used. A script that must run first (a sign-in screen) carries `data-blocks-on-purpose`.

It reads the files only, so markup that a script adds is not checked.
"""
from __future__ import annotations

import argparse
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

SKIP = {"vendor", "node_modules", "tests", "archive", "learning", "packages", "docs", ".git", "build", "dist",
        "feeds", "data", "examples", "templates"}
HEADING = re.compile(r"^h([1-6])$")
UNNAMED_TYPES = {"hidden", "submit", "button", "reset", "image"}
CARD_LIST = re.compile(r"(?:^|\s)search-results-list(?:\s|$)")
IMPORT = re.compile(r"@import\s+(?:url\()?\s*['\"]")


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.template = 0
        self.label = 0
        self.empty_list = None  # the card list just opened, until something is found in it
        self.header = False
        self.main = False
        self.previous = 0
        self.skips: list[tuple[int, str]] = []
        self.fields: list[tuple[int, str, str | None]] = []
        self.labelled: set[str] = set()
        self.in_head = False
        self.blocking: list[tuple[int, str]] = []

    def handle_starttag(self, tag, attributes):
        values = dict(attributes)
        if tag == "head":
            self.in_head = True
        if tag == "script" and self.in_head and values.get("src") and not self.template:
            runs_later = "defer" in values or "async" in values or (values.get("type") or "").lower() == "module"
            if not runs_later and "data-blocks-on-purpose" not in values:
                self.blocking.append((self.getpos()[0], values["src"]))
        if tag == "template":
            self.template += 1
        if self.template:
            return
        line = self.getpos()[0]
        if tag == "marin-app-header":
            self.header = True
            if values.get("title-heading") != "false":
                self.previous = 1
        if tag == "main":
            self.main = True
        heading = HEADING.match(tag)
        if heading:
            level = int(heading[1])
            # As Lighthouse does it: the first heading may be any level (a side menu ahead of the page title is fine).
            if self.previous and level > self.previous + 1:
                self.skips.append((line, f"<{tag}> follows an h{self.previous}"))
            self.previous = level
        # Cards already in the page are judged by their own headings, above.
        if self.empty_list and "data-card" in values:
            self.skips.remove(self.empty_list)
        self.empty_list = None
        if tag in ("ul", "ol", "div") and CARD_LIST.search(values.get("class") or "") and self.previous <= 1 and self.header:
            self.empty_list = (line, "a card list sits directly under the page title; add a visually hidden <h2> above it")
            self.skips.append(self.empty_list)
        if tag == "label":
            self.label += 1
            if values.get("for"):
                self.labelled.add(values["for"])
        if tag in ("input", "select", "textarea") and "hidden" not in values:
            if tag == "input" and (values.get("type") or "").lower() in UNNAMED_TYPES:
                return
            if not (self.label or values.get("aria-label") or values.get("aria-labelledby") or values.get("title")):
                name = values.get("id") or values.get("name") or ""
                self.fields.append((line, f"<{tag}> {name}".strip(), values.get("id")))

    def handle_endtag(self, tag):
        if tag == "head":
            self.in_head = False
        if tag == "template" and self.template:
            self.template -= 1
        elif tag == "label" and self.label and not self.template:
            self.label -= 1


def source_files(app: Path, pattern: str):
    for path in sorted(app.rglob(pattern)):
        if not SKIP & set(path.relative_to(app).parts[:-1]):
            yield path


def audit(app: Path) -> tuple[list[str], list[str]]:
    problems: list[str] = []
    notes: list[str] = []
    blocking: dict[str, list[str]] = {}
    for path in source_files(app, "*.html"):
        page = Page()
        page.feed(path.read_text(encoding="utf-8", errors="replace"))
        name = path.relative_to(app).as_posix()
        problems += [f"{name}:{line}: heading skips a level: {what}" for line, what in page.skips]
        problems += [f"{name}:{line}: form field has no name: {what}"
                     for line, what, ident in page.fields if ident not in page.labelled]
        if page.header and not page.main:
            problems.append(f"{name}: no <main> element")
        for line, src in page.blocking:
            blocking.setdefault(src, []).append(f"{name}:{line}")
    for src, where in blocking.items():
        more = f" (and {len(where) - 1} more page{'s' if len(where) > 2 else ''})" if len(where) > 1 else ""
        notes.append(f"{where[0]}{more}: <script src=\"{src}\"> blocks the page; add defer, or load it when its feature is used")
    for path in source_files(app, "*.css"):
        for number, text in enumerate(path.read_text(encoding="utf-8", errors="replace").splitlines(), 1):
            if IMPORT.search(text):
                notes.append(f"{path.relative_to(app).as_posix()}:{number}: @import delays the page; link the style sheet from the HTML")
    return problems, notes


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("app", type=Path, help="The app's folder")
    parser.add_argument("--fail", action="store_true", help="exit 1 when a problem is found")
    args = parser.parse_args()
    problems, notes = audit(args.app.resolve())
    for line in problems + notes:
        print(line)
    print(f"Accessibility markup: {len(problems)} problem(s), {len(notes)} note(s).")
    return 1 if problems and args.fail else 0


if __name__ == "__main__":
    sys.exit(main())
