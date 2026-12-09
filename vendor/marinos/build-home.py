#!/usr/bin/env python3
"""Write an app's home page cards from its home.json.

    python3 vendor/marinos/build-home.py .            # write the cards into index.html
    python3 vendor/marinos/build-home.py . --check    # exit 1 when home.json has a problem or index.html does not match

The cards go inside the page's `.directory-grid`, between these two lines, which the app writes once:

    <!-- BEGIN generated home: python3 vendor/marinos/build-home.py . -->
    <!-- END generated home -->

home.json follows home.schema.json (Marin UI), which sits beside this script. The page stays static: the cards are
in the HTML, so they show with no script and do not move when the page loads. An app with no home.json is left alone.
Uses only the Python standard library, so an app's check needs nothing installed.
"""
from __future__ import annotations

import argparse
import html
import importlib.util
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
# Installed in an app, the schema sits beside this script; in the shell's own checkout it is the pinned Marin UI copy.
SCHEMA_CANDIDATES = [HERE / "home.schema.json", HERE.parent / "vendor/marin-ui/home.schema.json"]
BEGIN = re.compile(r"^([ \t]*)<!-- BEGIN generated home[^>]*-->[ \t]*\n", re.M)
END = re.compile(r"^[ \t]*<!-- END generated home -->", re.M)


def _validator():
    """The schema checker the filter-column audit uses (it ships beside this script)."""
    sys.dont_write_bytecode = True  # no __pycache__ in vendor/marinos/: the install check lists every file there
    spec = importlib.util.spec_from_file_location("audit_filter_column", HERE / "audit-filter-column.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module.validate


def problems_in(data: dict) -> list[str]:
    schema_path = next((c for c in SCHEMA_CANDIDATES if c.is_file()), None)
    if schema_path is None:
        return ["home.schema.json was not found beside this script; reinstall the shell"]
    schema = json.loads(schema_path.read_text(encoding="utf-8"))
    found = _validator()(schema, data, schema)
    cards = [c for c in data.get("cards", []) if isinstance(c, dict)] if isinstance(data, dict) else []
    for label, key in (("id", "id"), ("address", "href")):
        values = [c.get(key) for c in cards]
        for value in sorted({v for v in values if v and values.count(v) > 1}):
            found.append(f"the {label} \"{value}\" is used by more than one card")
    return found


def card_html(card: dict, indent: str) -> str:
    esc = lambda s: html.escape(s, quote=True)
    status = f'<span class="app-status" data-status="{esc(card["badge"].lower())}">{esc(card["badge"])}</span>' if card.get("badge") else ""
    # The same markup marinCard draws (tests/test_build_home.py compares the two).
    return (f'{indent}<article class="app-card" data-card="{esc(card["id"])}"><div class="app-card__body"><span class="app-card__icon" aria-hidden="true">'
            f'<svg viewBox="0 0 24 24">{card["icon"]["markup"]}</svg></span>'
            f'<div class="app-card__head"><h2 class="app-card__title"><a href="{esc(card["href"])}">{esc(card["label"])}</a></h2>{status}</div>'
            f'<p class="app-card__text">{esc(card["description"])}</p></div></article>\n')


def render(page: str, data: dict) -> str:
    begin = BEGIN.search(page)
    end = END.search(page, begin.end()) if begin else None
    if not begin or not end:
        raise ValueError("index.html has no <!-- BEGIN generated home --> and <!-- END generated home --> lines inside its .directory-grid")
    indent = begin.group(1)
    cards = "".join(card_html(c, indent) for c in data["cards"])
    return page[:begin.end()] + cards + page[end.start():]


def run(app: Path, check: bool) -> list[str]:
    home = app / "home.json"
    if not home.is_file():
        return []
    try:
        data = json.loads(home.read_text(encoding="utf-8"))
    except ValueError as error:
        return [f"home.json is not JSON: {error}"]
    found = [f"home.json: {p}" for p in problems_in(data)]
    if found:
        return found
    page_path = app / "index.html"
    page = page_path.read_text(encoding="utf-8")
    try:
        wanted = render(page, data)
    except ValueError as error:
        return [str(error)]
    if wanted != page:
        if check:
            return ["index.html does not match home.json; run python3 vendor/marinos/build-home.py ."]
        page_path.write_text(wanted, encoding="utf-8")
    return []


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("app", type=Path, nargs="?", default=Path("."))
    parser.add_argument("--check", action="store_true", help="change nothing; exit 1 when anything is wrong")
    args = parser.parse_args()
    found = run(args.app.resolve(), args.check)
    for problem in found:
        print(problem)
    if not found and (args.app / "home.json").is_file():
        print("Home cards match home.json." if args.check else "Wrote the home cards from home.json.")
    return 1 if found else 0


if __name__ == "__main__":
    sys.exit(main())
