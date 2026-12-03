#!/usr/bin/env python3
"""Check that an app's steps come from the shell's steps layout, not from markup and script the app wrote itself.

    python3 vendor/marinos/audit-steps.py .           # report
    python3 vendor/marinos/audit-steps.py . --fail    # exit 1 when anything is found

An app whose whole workflow is a sequence of steps marks up `nav[data-steps]` and the shell does the rest: one
step at a time, the state words, the progress line, "On this page", the page title, and the Previous and Next
buttons. This lists, in the app's own HTML and JavaScript (vendored code, tests, docs and data are skipped):

  - a step list in the filter column (`data-filter-label="Steps"`) or a nav whose class ends in `steps` that is
    not `nav[data-steps]`,
  - hand-written `data-next-step` or `data-prev-step` buttons in an app that uses the layout (the shell ends every
    step with them),
  - script in an app that uses the layout that sets `aria-current` to `step` itself,
  - a step that needs others (`data-step-needs`) with no `.step-empty` message as a direct child, that needs an id
    that is not a step on the page, or whose nav is not app-marked (`data-steps-complete="app"`),
  - a `.step-empty` message in a step that needs nothing, so it would never show,
  - an app-marked nav in an app whose JavaScript never calls `setComplete`, so no step could be completed.

A short flow inside one feature (a report builder's row of tab buttons) is not the steps layout and is not listed.
"""
from __future__ import annotations

import argparse
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

SKIP = {"vendor", "node_modules", "tests", "archive", "learning", "packages", "docs", ".git", "build", "dist",
        "feeds", "data", "examples"}
TAG = re.compile(r"<(nav|ol)\b([^>]*)>", re.S | re.I)
CLASS = re.compile(r"class\s*=\s*[\"']([^\"']*)[\"']")


def source_files(app: Path):
    for path in sorted(app.rglob("*")):
        if path.is_file() and path.suffix in {".html", ".js"} and not SKIP & set(path.relative_to(app).parts[:-1]):
            yield path


def without_comments(text: str, suffix: str) -> str:
    """Blank out comments, keeping line breaks so line numbers stay right."""
    pattern = r"<!--.*?-->" if suffix == ".html" else r"/\*.*?\*/|(?<![:\"'\\])//[^\n]*"
    return re.sub(pattern, lambda match: re.sub(r"[^\n]", " ", match.group(0)), text, flags=re.S)


def line_of(text: str, index: int) -> int:
    return text.count("\n", 0, index) + 1


VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}


class StepPage(HTMLParser):
    """Collect a page's step navs (their step ids and mode) and its step sections (needs, empty message, line)."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack: list[dict] = []
        self.navs: list[dict] = []
        self.sections: list[dict] = []

    def handle_starttag(self, tag, attrs):
        attributes = {name: value or "" for name, value in attrs}
        classes = attributes.get("class", "").split()
        line = self.getpos()[0]
        parent = self.stack[-1] if self.stack else None
        node = {"tag": tag, "section": None, "nav": None}
        if tag == "nav" and "data-steps" in attributes:
            node["nav"] = {"ids": [], "app": attributes.get("data-steps-complete") == "app", "line": line}
            self.navs.append(node["nav"])
        elif tag == "a" and attributes.get("href", "").startswith("#"):
            nav = next((item["nav"] for item in reversed(self.stack) if item["nav"]), None)
            if nav is not None:
                nav["ids"].append(attributes["href"][1:])
        if tag == "section" and "step" in classes:
            node["section"] = {"id": attributes.get("id", ""), "needs": attributes.get("data-step-needs", "").split(),
                               "has_needs": "data-step-needs" in attributes, "empty": False, "line": line}
            self.sections.append(node["section"])
        if "step-empty" in classes:
            if parent and parent["section"] is not None:
                parent["section"]["empty"] = True
            else:
                self.sections.append({"stray_empty": line})
        if tag not in VOID:
            self.stack.append(node)

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in VOID and self.stack and self.stack[-1]["tag"] == tag:
            self.stack.pop()

    def handle_endtag(self, tag):
        for index in range(len(self.stack) - 1, -1, -1):
            if self.stack[index]["tag"] == tag:
                del self.stack[index:]
                return


def needs_problems(rel: str, text: str, calls_set_complete: bool) -> list[str]:
    page = StepPage()
    page.feed(text)
    problems: list[str] = []
    ids = {step for nav in page.navs for step in nav["ids"]}
    app_marked = any(nav["app"] for nav in page.navs)
    for nav in page.navs:
        if nav["app"] and not calls_set_complete:
            problems.append(f"{rel}:{nav['line']}: the steps are app-marked but no script calls setComplete, so no step can be completed")
    for section in page.sections:
        if "stray_empty" in section:
            problems.append(f"{rel}:{section['stray_empty']}: a .step-empty message belongs directly inside a section.step that has data-step-needs")
            continue
        where = f"{rel}:{section['line']}"
        if not section["has_needs"]:
            if section["empty"]:
                problems.append(f"{where}: step {section['id']} has a .step-empty message but no data-step-needs, so it would never show")
            continue
        if not section["needs"]:
            problems.append(f"{where}: step {section['id']} has an empty data-step-needs; list the step ids it needs")
        if not section["empty"]:
            problems.append(f"{where}: step {section['id']} needs other steps but has no .step-empty message (what to do first, with a link to that step)")
        for needed in section["needs"]:
            if needed not in ids or needed == section["id"]:
                problems.append(f"{where}: step {section['id']} needs \"{needed}\", which is not another step on this page")
        if not app_marked:
            problems.append(f"{where}: step {section['id']} has data-step-needs, but its nav[data-steps] has no data-steps-complete=\"app\"")
    return problems


def audit(app: Path) -> list[str]:
    files = {path: without_comments(path.read_text(encoding="utf-8", errors="replace"), path.suffix) for path in source_files(app)}
    uses_layout = any("data-steps" in text for text in files.values())
    calls_set_complete = any(re.search(r"\.setComplete\(", text) for path, text in files.items() if path.suffix == ".js")
    problems: list[str] = []
    for path, text in files.items():
        rel = path.relative_to(app).as_posix()
        if not uses_layout:
            for match in re.finditer(r"data-filter-label\s*=\s*[\"']Steps[\"']", text):
                problems.append(f"{rel}:{line_of(text, match.start())}: a list of steps in the filter column; mark it up as nav[data-steps] so the shell runs it")
        for match in TAG.finditer(text):
            attributes = match.group(2)
            if "data-steps" in attributes:
                continue
            found = CLASS.search(attributes)
            if found and any(token.endswith("steps") for token in found.group(1).split()):
                problems.append(f"{rel}:{line_of(text, match.start())}: a hand-written step list; use nav.steps[data-steps]")
        if not uses_layout:
            continue
        if path.suffix == ".html":
            problems.extend(needs_problems(rel, text, calls_set_complete))
        for match in re.finditer(r"data-(?:next|prev)-step\b", text):
            problems.append(f"{rel}:{line_of(text, match.start())}: the shell ends every step with Previous and Next; remove the hand-written button")
        if path.suffix == ".js":
            for match in re.finditer(r"aria-current[\"']?\s*[,:=]\s*[\"']step[\"']", text):
                problems.append(f"{rel}:{line_of(text, match.start())}: the shell marks the current step; remove the app's own aria-current=step code")
    return problems


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("app", type=Path, help="The app's folder")
    parser.add_argument("--fail", action="store_true", help="exit 1 when anything is found")
    args = parser.parse_args()
    problems = audit(args.app.resolve())
    for problem in problems:
        print(problem)
    print(f"Steps: {len(problems)} problem(s).")
    return 1 if problems and args.fail else 0


if __name__ == "__main__":
    sys.exit(main())
