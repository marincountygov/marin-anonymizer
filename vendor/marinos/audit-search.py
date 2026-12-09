#!/usr/bin/env python3
"""List search code an app should not carry.

    python3 vendor/marinos/audit-search.py .           # report
    python3 vendor/marinos/audit-search.py . --fail    # exit 1 when anything is found

The shell draws every search with `<marin-search>` (App Shell 2.26.0 and later; "Search" in Marin UI's docs/components.md).
This reads the app's own HTML, JavaScript, CSS and generators (vendored code, tests, docs and data are skipped) and lists:

  - a search of the app's own: `home-search`, `data-doc-search` or `doc-nav__search`, a `<search>` element, or a call to the
    shell's result helpers (`marinSearchSnippet`, `marinSearchRemember`), which `<marin-search>` makes,
  - app CSS that restyles the shared search (`.app-search`),
  - a `<marin-search>` with an unknown `mode`, or a `set` or `nav` search with no `src`,
  - a home or results search with no `search-sources.json`, or one that does not follow search-sources.schema.json or names a
    list that does not exist,
  - a home search with no results page (`search.html` with `<marin-search mode="page">`).

A filter column's search box is not listed: it narrows a list already on the page.
"""
from __future__ import annotations

import argparse
import importlib.util
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
# Installed in an app, the schema sits beside this script; in the shell's own checkout it is the pinned Marin UI copy.
SCHEMA_CANDIDATES = [HERE / "search-sources.schema.json", HERE.parent / "vendor/marin-ui/search-sources.schema.json"]
SKIP = {"vendor", "node_modules", "tests", "archive", "learning", "packages", "docs", "plans", ".git", "dist", "feeds", "data", "examples", "__pycache__"}
OWN = re.compile(r"\bhome-search|\bdata-doc-search\b|\bdoc-nav__search\b|<search\b|\bmarinSearch(?:Snippet|Remember)\b")
ELEMENT = re.compile(r"<marin-search\b([^>]*)>")


def attribute(attrs: str, name: str) -> str | None:
    match = re.search(rf"""(?<![\w-]){name}\s*=\s*["']([^"']*)["']""", attrs)
    return match.group(1) if match else None


def blank_comments(text: str, suffix: str) -> str:
    """Comments say nothing a person meets. Line breaks stay, so line numbers stay right."""
    line = {".py": r"|^[ \t]*#[^\n]*", ".js": r"|^[ \t]*//[^\n]*", ".mjs": r"|^[ \t]*//[^\n]*"}.get(suffix, "")
    return re.sub(r"<!--.*?-->|/\*.*?\*/" + line, lambda m: re.sub(r"[^\n]", " ", m.group(0)), text, flags=re.S | re.M)


def validate(data) -> list[str]:
    schema_path = next((path for path in SCHEMA_CANDIDATES if path.is_file()), None)
    if schema_path is None:
        return ["search-sources.schema.json was not found beside this script; reinstall the shell"]
    sys.dont_write_bytecode = True  # no __pycache__ in vendor/marinos/: the install check lists every file there
    spec = importlib.util.spec_from_file_location("audit_filter_column", HERE / "audit-filter-column.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    schema = json.loads(schema_path.read_text(encoding="utf-8"))
    return module.validate(schema, data, schema)


def source_problems(path: Path) -> list[str]:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except ValueError:
        return ["is not JSON"]
    found = validate(data)
    if found:
        return found
    names = [one["src"] for one in data["lists"]] + ([data["catalog"]] if "catalog" in data else [])
    return [f"{name} does not exist" for name in names if not (path.parent / name).is_file()]


def audit(app: Path) -> list[str]:
    problems: list[str] = []
    checked: set[Path] = set()
    home = page = None
    for path in sorted(app.rglob("*")):
        parts = path.relative_to(app).parts
        if SKIP & set(parts[:-1]) or path.suffix not in {".html", ".js", ".mjs", ".css", ".py"} or not path.is_file():
            continue
        rel = path.relative_to(app).as_posix()
        text = blank_comments(path.read_text(encoding="utf-8", errors="replace"), path.suffix)
        listed: set[int] = set()
        for match in OWN.finditer(text):
            line = text.count("\n", 0, match.start()) + 1
            if line not in listed:
                listed.add(line)
                problems.append(f"{rel}:{line}: a search of the app's own ({match.group(0)}); use <marin-search>")
        if path.suffix == ".css":
            for match in re.finditer(r"\.app-search(?![a-z0-9-])|(?<![\w-])marin-search\b", text):
                problems.append(f"{rel}:{text.count(chr(10), 0, match.start()) + 1}: the shared search is styled by Marin UI; remove the app's copy")
        for match in ELEMENT.finditer(text):
            line = text.count("\n", 0, match.start()) + 1
            mode = attribute(match.group(1), "mode") or "home"
            if "${" in match.group(1) or "{" in mode:
                continue  # a generator fills this in; the page it writes is checked
            if mode not in {"home", "page", "set", "nav"}:
                problems.append(f'{rel}:{line}: <marin-search> has an unknown mode "{mode}"')
            elif mode in {"set", "nav"}:
                if not attribute(match.group(1), "src"):
                    problems.append(f'{rel}:{line}: <marin-search mode="{mode}"> needs a src')
            elif path.suffix == ".html":
                if mode == "home":
                    home = home or f"{rel}:{line}"
                else:
                    page = page or f"{rel}:{line}"
                sources = path.parent / (attribute(match.group(1), "sources") or "search-sources.json")
                if sources in checked:
                    continue
                checked.add(sources)
                if not sources.is_file():
                    problems.append(f"{rel}:{line}: {sources.name} does not exist")
                else:
                    problems += [f"{sources.name}: {problem}" for problem in source_problems(sources)]
    if home and not page:
        problems.append(f'{home}: no results page; add search.html with <marin-search mode="page">')
    return problems


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("app", type=Path, help="The app's folder")
    parser.add_argument("--fail", action="store_true", help="exit 1 when anything is found")
    args = parser.parse_args()
    problems = audit(args.app.resolve())
    for problem in problems:
        print(problem)
    print(f"Search: {len(problems)} problem(s).")
    return 1 if problems and args.fail else 0


if __name__ == "__main__":
    sys.exit(main())
