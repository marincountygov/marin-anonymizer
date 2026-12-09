#!/usr/bin/env python3
"""List the descriptions of an app that break the description rules.

    python3 vendor/marinos/audit-descriptions.py .           # report
    python3 vendor/marinos/audit-descriptions.py . --fail    # exit 1 when anything is found
    python3 vendor/marinos/audit-descriptions.py . --fix     # write the app description into the home page meta and every app header
    python3 vendor/marinos/audit-descriptions.py . --grade   # also list page descriptions above an 8th-grade reading level

The rules are "Descriptions" in marin-digital-standards content-design/interface-writing.md. This lists:
  - an app description (`project.description` in marin.yml, the one place it is written) that is missing, over 60
    characters, ends with a period, does not start with a verb from the list below, says County of Marin, or uses a
    word from the block list;
  - a home page `<meta name="description">` or a `<marin-app-header app-description>` that is not the app description
    (`--fix` writes them);
  - a page with no meta description, or one over 160 characters (a record page uses whole sentences of its data
    that fit, or a built line such as "Probation, a Marin County department.");
  - a home card (home.json) whose description is not the meta description of the page it opens, or not that page's
    lede when it has one, or that uses a word from the block list.
A redirect page (`http-equiv="refresh"`) has no description. A reading grade above 8 is only a note: the score is not
reliable on short phrases, so `--grade` lists text of 12 words or more and never fails the check.
Uses only the Python standard library.
"""
from __future__ import annotations

import argparse
import html
import json
import re
import sys
from pathlib import Path

APP_MAX = 60
META_MAX = 160
GRADE_MAX = 8
GRADE_MIN_WORDS = 12
PLACEHOLDER = "APP_DESCRIPTION"
VERBS = {"ask", "browse", "build", "check", "compare", "estimate", "explore", "find", "get", "hide", "learn", "make",
         "open", "plan", "read", "search", "track", "turn", "use", "watch", "write", "zip"}
# Words a member of the public would not know, or that the standards keep out of labels ("view").
BLOCKED = ("CMS", "SB272", "SB 272", "AES", "runtime", "vendored", "configured", "delimited", "leverage", "utilize",
           "view")
BLOCKED_RE = re.compile(r"\b(?:" + "|".join(re.escape(w) for w in BLOCKED) + r")\b", re.I)
SKIP = {"vendor", "node_modules", "tests", "archive", ".git", "build", "dist", "docs", "plans", "fixtures",
        "templates", "examples", "data", "demo", "learning", "packages", "feeds"}
META = re.compile(r'<meta\s+name="description"\s+content="([^"]*)"\s*/?>', re.I)
REFRESH = re.compile(r'http-equiv="refresh"', re.I)
HEADER_DESC = re.compile(r'(<marin-app-header\b[^>]*?\bapp-description=")([^"]*)(")', re.I | re.S)
LEDE = re.compile(r'<p class="[^"]*\blede\b[^"]*"[^>]*>(.*?)</p>', re.I | re.S)


def app_description(app: Path) -> str | None:
    """`project.description` from marin.yml: one line, plain or quoted. None when it is not there."""
    manifest = app / "marin.yml"
    if not manifest.is_file():
        return None
    in_project = False
    for line in manifest.read_text(encoding="utf-8").splitlines():
        if re.match(r"\S", line):
            in_project = line.split("#")[0].strip() == "project:"
            continue
        match = re.match(r"\s+description:\s*(.*)$", line) if in_project else None
        if match:
            value = match.group(1).strip()
            if value[:1] in "'\"" and value[-1:] == value[:1]:
                value = value[1:-1].replace("''", "'") if value[0] == "'" else json.loads(value)
            return value or None
    return None


def text_problems(value: str, what: str) -> list[str]:
    found = []
    if "County of Marin" in value:
        found.append(f"{what} says County of Marin; write Marin County or the County")
    blocked = sorted({m.group(0) for m in BLOCKED_RE.finditer(value)})
    if blocked:
        found.append(f"{what} uses {', '.join(blocked)}; use a plain word")
    if "<" in value:
        found.append(f"{what} has markup in it; write plain text")
    return found


def app_problems(value: str | None, template: bool) -> list[str]:
    if value is None:
        return ["marin.yml has no project.description; write the app's description there (at most 60 characters, starting with a verb, no period)"]
    if template and value == PLACEHOLDER:
        return []
    found = []
    if len(value) > APP_MAX:
        found.append(f"the app description is {len(value)} characters; keep it to {APP_MAX}: {value!r}")
    if value.endswith("."):
        found.append(f"the app description ends with a period; leave it off: {value!r}")
    first = value.split(" ", 1)[0].lower()
    if first not in VERBS:
        found.append(f"the app description starts with {first!r}; start with a verb such as Find, Search, Make or Learn")
    return found + text_problems(value, "the app description")


def pages(app: Path):
    for path in sorted(app.rglob("*.html")):
        if not SKIP & set(path.relative_to(app).parts[:-1]):
            yield path


def plain(fragment: str) -> str:
    return " ".join(html.unescape(re.sub(r"<[^>]+>", "", fragment)).split())


def syllables(word: str) -> int:
    word = word.lower().strip(".,;:!?'\"()")
    if not word:
        return 0
    count = len(re.findall(r"[aeiouy]+", word))
    if word.endswith("e") and not word.endswith(("le", "ee")) and count > 1:
        count -= 1
    return max(count, 1)


def grade(text: str) -> float:
    """Flesch-Kincaid grade level."""
    words = re.findall(r"[A-Za-z][A-Za-z'’-]*", text)
    sentences = max(len(re.findall(r"[.!?](?:\s|$)", text)), 1)
    if not words:
        return 0.0
    return 0.39 * len(words) / sentences + 11.8 * sum(syllables(w) for w in words) / len(words) - 15.59


def page_for(app: Path, href: str) -> Path | None:
    href = href.split("#")[0].split("?")[0]
    href = href[2:] if href.startswith("./") else href
    target = app / href
    if href == "" or href.endswith("/") or target.is_dir():
        target = target / "index.html"
    return target if target.is_file() else None


def audit(app: Path, fix: bool = False, list_grade: bool = False) -> tuple[list[str], list[str]]:
    problems: list[str] = []
    notes: list[str] = []
    # The template itself keeps the placeholder; an app made from it (its name filled in) does not.
    template = (app / "TEMPLATE_VERSION").is_file() and re.search(r"^\s+name:\s*APP_NAME\s*$", (app / "marin.yml").read_text(encoding="utf-8"), re.M) is not None if (app / "marin.yml").is_file() else False
    description = app_description(app)
    problems += app_problems(description, template)
    for path in pages(app):
        rel = path.relative_to(app).as_posix()
        text = path.read_text(encoding="utf-8", errors="replace")
        if "<html" not in text.lower() or REFRESH.search(text):
            continue
        if fix and description:
            text = HEADER_DESC.sub(lambda m: m.group(1) + html.escape(description, quote=True) + m.group(3), text)
            if rel == "index.html":
                text = META.sub(lambda m: m.group(0).replace(m.group(1), html.escape(description, quote=True)), text, count=1)
            if text != path.read_text(encoding="utf-8", errors="replace"):
                path.write_text(text, encoding="utf-8")
        meta = META.search(text)
        value = html.unescape(meta.group(1)).strip() if meta else ""
        if not value:
            problems.append(f"{rel}: no meta description; add <meta name=\"description\"> with the page's description")
        elif len(value) > META_MAX:
            problems.append(f"{rel}: the meta description is {len(value)} characters; keep it to {META_MAX} (whole sentences, or a built line)")
        if description:
            if rel == "index.html" and value and value != description:
                problems.append(f"index.html: the meta description is not the app description in marin.yml; run audit-descriptions.py . --fix")
            for match in HEADER_DESC.finditer(text):
                if html.unescape(match.group(2)) != description:
                    problems.append(f"{rel}: <marin-app-header app-description> is not the app description in marin.yml; run audit-descriptions.py . --fix")
                    break
        if value and len(value.split()) >= GRADE_MIN_WORDS:
            level = grade(value)
            if level > GRADE_MAX:
                notes.append(f"{rel}: reading grade {level:.0f}: {value[:90]}")
    home = app / "home.json"
    if home.is_file():
        try:
            cards = json.loads(home.read_text(encoding="utf-8")).get("cards", [])
        except (ValueError, AttributeError):
            cards = []
        for card in cards:
            if not isinstance(card, dict) or not card.get("href") or not card.get("description"):
                continue
            words = card["description"]
            problems += [f"home.json card {card.get('id')}: {p}" for p in text_problems(words, "the description")]
            target = page_for(app, card["href"])
            if target is None:
                continue
            page = target.read_text(encoding="utf-8", errors="replace")
            rel = target.relative_to(app).as_posix()
            meta = META.search(page)
            if meta and html.unescape(meta.group(1)).strip() != words:
                problems.append(f"{rel}: the meta description is not the words of its home card ({words!r})")
            lede = LEDE.search(page)
            if lede and plain(lede.group(1)) != words:
                problems.append(f"{rel}: the lede is not the words of its home card ({words!r})")
    if not list_grade and notes:
        notes = [f"Reading level: {len(notes)} page description(s) read above grade {GRADE_MAX}; run with --grade to list them (a note, not a problem)."]
    return problems, notes


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("app", type=Path, help="The app's folder")
    parser.add_argument("--fail", action="store_true", help="exit 1 when anything is found")
    parser.add_argument("--fix", action="store_true", help="write the app description into the home page meta and every app header")
    parser.add_argument("--grade", action="store_true", help="list page descriptions above an 8th-grade reading level")
    args = parser.parse_args()
    problems, notes = audit(args.app.resolve(), args.fix, args.grade)
    for problem in problems[:50]:
        print(problem)
    if len(problems) > 50:
        print(f"... and {len(problems) - 50} more")
    for note in notes[:200]:
        print(note)
    print(f"Descriptions: {len(problems)} problem(s).")
    return 1 if problems and args.fail else 0


if __name__ == "__main__":
    sys.exit(main())
