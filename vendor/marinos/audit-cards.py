#!/usr/bin/env python3
"""List cards an app writes or styles by itself.

    python3 vendor/marinos/audit-cards.py .           # report
    python3 vendor/marinos/audit-cards.py . --fail    # exit 1 when anything is found

One function draws every card (`marinCard`, App Shell 3.0.0) and Marin UI owns how it looks. This reads the app's own code
(vendored code, tests, docs and generated data are skipped) and lists:

  in CSS
  - a rule that restyles a shared piece: `.search-results-list` or a part of the card (`.app-card__title`, `.app-card__text` and
    the rest),
  - a rule that redraws a card's surface: a selector that ends in `.app-card` or in a class whose name ends in `-card` or is
    `card`, that sets `border`, `border-radius`, `background` or `box-shadow`,

  in CSS, HTML, JavaScript and Python
  - a class name from before 3.0.0 (`mm-card`, `directory-card`, `app-card--secondary`, `capital-figures`, `course-card`,
    `set-card`, `job-card`, `software-card`, and `facts` for a thing's facts, which are a `dl.details`),
  - the markup of a card written by hand in JavaScript or Python, in place of `marinCard`,

  in HTML
  - a card (`data-card`) that holds an accordion, a badge that is not a status, or a form control (except the checkbox and menu
    `marinCard` draws for Marin Mentions), or whose name is not a link,
  - a part of a card outside a `data-card`.

A rule or line that must stay is marked by a comment just before it: `/* audit-cards: exempt (the reason) */`. A card whose
colors change with a state sets `--app-card-bg`, `--app-card-border` and `--app-card-shadow` on itself instead of redrawing the
surface; those properties are not listed.
"""
from __future__ import annotations

import argparse
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

SKIP = {"vendor", "node_modules", "tests", "archive", "learning", "packages", "docs", ".git", "build", "dist",
        "feeds", "data", "examples"}
PARTS = "select|body|head|title|detail|text|figures|choice"
SHARED = re.compile(
    r"^(?:\.search-results-list(?:\s*>\s*(?:\.app-card|li)|\s+li)?"
    rf"|\.app-card\[data-card\]|\.app-card__(?:{PARTS}))$")
OLD = re.compile(r"(?<![\w-])(mm-card(?:__\w+)?|directory-card(?:__\w+)?|app-card--secondary|capital-figures"
                 r"|(?:course|set|job|software)-card(?:(?:__|-)[\w-]+)?)(?![\w-])")
# `facts` is an ordinary word, so only as the whole of a class.
OLD_FACTS = re.compile(r"""(?:class(?:Name)?\s*[=:]\s*|make\(\s*["']\w+["']\s*,\s*)["'`]facts["'`]""")
BY_HAND = re.compile(rf"""(?:class(?:Name)?\s*[=:]\s*|classList\.add\(\s*)\\?["'`][^"'`<>]*\bapp-card__(?:{PARTS})\b""")
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}
CARD_CLASS = re.compile(r"\.([\w-]*card)$")
SURFACE = re.compile(r"(?:^|[;\s])(border|border-radius|background|background-color|box-shadow)\s*:")
EXEMPT = re.compile(r"/\*\s*audit-cards:\s*exempt[^*]*\*/")
RULE = re.compile(r"([^{}]+)\{([^{}]*)\}")


def source_files(app: Path):
    for path in sorted(app.rglob("*.css")):
        if not SKIP & set(path.relative_to(app).parts[:-1]):
            yield path


def prepare(text: str) -> str:
    """Mark exempt comments, then blank every other comment (keeping line breaks so line numbers stay right)."""
    text = EXEMPT.sub(lambda m: "EXEMPTMARK " + re.sub(r"[^\n]", " ", m.group(0)), text)
    return re.sub(r"/\*.*?\*/", lambda m: re.sub(r"[^\n]", " ", m.group(0)), text, flags=re.S)


def last_compound(selector: str) -> str:
    parts = re.split(r"\s*[>+~]\s*|\s+", selector.strip())
    return parts[-1] if parts else ""


class Cards(HTMLParser):
    """What is wrong with the cards in a page."""

    def __init__(self, text: str):
        super().__init__()
        self.problems: list[tuple[int, str]] = []
        self.stack: list[tuple[str, set[str], dict]] = []
        self.named = False
        self.feed(text)

    def inside(self, test) -> bool:
        return any(test(classes, attrs) for _, classes, attrs in self.stack)

    def handle_starttag(self, tag, attrs):
        attrs = {name: value or "" for name, value in attrs}
        classes = set(attrs.get("class", "").split())
        in_card = self.inside(lambda _, a: "data-card" in a)
        add = lambda problem: self.problems.append((self.getpos()[0], problem))
        if "app-card__title" in classes:
            self.named = False
        if in_card:
            if tag == "details":
                add("a card opens in place (put this on the page its name opens)")
            elif "app-badge" in classes:
                add("a badge on a card (only a status shows as one; a kind or category is text or a filter)")
            elif tag in {"input", "select", "textarea"} and not self.inside(lambda c, _: c & {"app-card__select", "app-card__choice"}):
                add("a form control on a card (put it on the page its name opens)")
            elif tag == "a" and self.inside(lambda c, _: "app-card__title" in c):
                self.named = True
        elif any(re.fullmatch(rf"app-card__(?:{PARTS})", name) for name in classes):
            add("a card written by hand (marinCard draws it)")
        if tag not in VOID:
            self.stack.append((tag, classes, attrs))

    def handle_endtag(self, tag):
        for depth in range(len(self.stack) - 1, -1, -1):
            if self.stack[depth][0] == tag:
                if any("app-card__title" in classes for _, classes, _ in self.stack[depth:]) and not self.named and self.inside(lambda _, a: "data-card" in a):
                    self.problems.append((self.getpos()[0], "a card's name is not a link (a thing with no page is a row in a list or table)"))
                del self.stack[depth:]
                return


def code_problems(app: Path) -> list[str]:
    problems: list[str] = []
    for path in sorted(app.rglob("*")):
        if path.suffix not in {".html", ".js", ".mjs", ".py", ".css"} or SKIP & set(path.relative_to(app).parts[:-1]) or not path.is_file():
            continue
        text = path.read_text(encoding="utf-8", errors="replace")
        if "card" not in text and "facts" not in text:
            continue
        rel = path.relative_to(app).as_posix()
        lines = text.split("\n")
        exempt = lambda number: number > 1 and "audit-cards: exempt" in lines[number - 2]
        listed: set[tuple[int, str]] = set()

        def add(number: int, problem: str) -> None:
            if not exempt(number) and (number, problem) not in listed:
                listed.add((number, problem))
                problems.append(f"{rel}:{number}: {problem}")

        for number, line in enumerate(lines, 1):
            if line.lstrip().startswith(("//", "#", "*", "/*", "<!--")):
                continue
            for match in OLD.finditer(line):
                add(number, f"{match.group(1)} is from before App Shell 3.0.0; marinCard draws the card")
            if OLD_FACTS.search(line) or (path.suffix == ".css" and re.search(r"\.facts(?![\w-])", line)):
                add(number, "facts: a thing's facts are a dl.details")
            if path.suffix not in {".html", ".css"} and BY_HAND.search(line):
                add(number, "a card written by hand (marinCard draws it)")
        if path.suffix == ".html":
            for number, problem in Cards(text).problems:
                add(number, problem)
    return problems


def css_problems(app: Path) -> list[str]:
    problems: list[str] = []
    for path in source_files(app):
        text = prepare(path.read_text(encoding="utf-8", errors="replace"))
        rel = path.relative_to(app).as_posix()
        for match in RULE.finditer(text):
            raw = match.group(1)
            if raw.strip().startswith("@") or "EXEMPTMARK" in raw:
                continue
            line = text.count("\n", 0, match.start(1) + len(raw) - len(raw.lstrip())) + 1
            for selector in (" ".join(part.split()) for part in raw.split(",")):
                if not selector or selector.startswith("@"):
                    continue
                base = re.sub(r"(::?[\w-]+(\([^)]*\))?|\[[^\]]*\])+$", "", selector)  # drop a state or an attribute
                last = last_compound(base)
                if SHARED.match(base) or SHARED.match(selector):
                    problems.append(f"{rel}:{line}: {selector} is shared by Marin UI; remove the app's copy")
                elif SURFACE.search(match.group(2)) and (last == ".app-card" or last.startswith(".app-card.") or (CARD_CLASS.search(last) and "__" not in last)):
                    problems.append(f"{rel}:{line}: {selector} redraws a card's surface; use .app-card, and a class of your own only for what is inside")
    return problems


def audit(app: Path) -> list[str]:
    return css_problems(app) + code_problems(app)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("app", type=Path, help="The app's folder")
    parser.add_argument("--fail", action="store_true", help="exit 1 when anything is found")
    args = parser.parse_args()
    problems = audit(args.app.resolve())
    for problem in problems:
        print(problem)
    print(f"Cards: {len(problems)} problem(s).")
    return 1 if problems and args.fail else 0


if __name__ == "__main__":
    sys.exit(main())
