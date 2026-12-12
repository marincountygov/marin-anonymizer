#!/usr/bin/env python3
"""Check a pull request's title and body against the release notes standard.

Every app's Updates page shows its merged pull requests: the title, linked to the pull request, and the points under
`## Updates` in the body. People who use the app read them, so the words follow
marin-digital-standards/content-design/release-notes.md:

- The title is one plain sentence, 72 characters or less, with no period, no "…" and no `fix:` style prefix.
- The body is a `## Updates` heading and 1 to 5 points, each one sentence of 25 words or less. Nothing else.
- No file names, version numbers, code or build words; no mention of AI tools or attribution lines.
- About an 8th-grade reading level (Flesch-Kincaid, over the title and points together).

Each app's .github/workflows/pr-text.yml runs it on every pull request, reading the title and body from the
PR_TITLE and PR_BODY environment variables:

    python3 vendor/marinos/audit-pr-text.py --fail
    python3 vendor/marinos/audit-pr-text.py --title "Show more updates" --body-file body.md

With --fail it exits 1 when it lists a problem. The failure shows on the pull request; it does not block the merge.
"""
from __future__ import annotations

import argparse
import os
import re
import sys
from pathlib import Path

TITLE_MAX = 72
POINTS_MAX = 5
POINT_WORDS_MAX = 25
GRADE_MAX = 8
GRADE_MIN_WORDS = 12  # the score is not reliable on fewer words

CONVENTIONAL_PREFIX = re.compile(r"^[a-z]+(\([^)]*\))?!?:\s*", re.I)
HEADING = re.compile(r"^#{1,6}\s")
UPDATES_HEADING = re.compile(r"^#{1,6}\s*updates\s*#*$", re.I)
CHECKBOX = re.compile(r"^\s*[-*+]\s+\[[ xX]\]")
BULLET = re.compile(r"^[-*+]\s+(.*)$")

# Words only the people who build the app know. Each entry: the pattern, and what to say about it.
JARGON = [
    (re.compile(r"\b[\w./-]+\.(?:ya?ml|json|js|mjs|cjs|ts|py|sh|html?|css|md|txt|toml|lock|xml)\b", re.I), "a file name"),
    (re.compile(r"\bv?\d+\.\d+\.\d+\b|\bv\d+(?:\.\d+)?\b"), "a version number"),
    (re.compile(r"`"), "code in backticks"),
    (re.compile(r"\b(?:app[ -])?shell\b", re.I), 'the word "shell"'),
    (re.compile(r"\brefactor(?:s|ed|ing)?\b", re.I), 'the word "refactor"'),
    (re.compile(r"\bcommits?\b", re.I), 'the word "commit"'),
    (re.compile(r"\brepo(?:s|sitory|sitories)?\b", re.I), 'the word "repo"'),
    (re.compile(r"\bschemas?\b", re.I), 'the word "schema"'),
    (re.compile(r"\bCSS\b"), '"CSS"'),
    (re.compile(r"\bAPIs?\b"), '"API"'),
    (re.compile(r"\blint(?:er|ing)?\b", re.I), 'the word "lint"'),
    (re.compile(r"\bCI\b"), '"CI"'),
    (re.compile(r"\bworkflows?\b", re.I), 'the word "workflow"'),
    (re.compile(r"\bdependenc(?:y|ies)\b|\bdeps\b", re.I), 'the word "dependency"'),
    (re.compile(r"\bscripts?\b", re.I), 'the word "script"'),
    (re.compile(r"\bnpm\b|\bnode(?:\.js)?\b|\bpython\b|\bjavascript\b", re.I), "a tool name"),
    (re.compile(r"\bconfig\b|\bregex\b|\bendpoint\b|\bfrontmatter\b", re.I), "a build word"),
]
AI = re.compile(r"\b(?:claude|anthropic|chatgpt|openai|copilot|gemini)\b|generated with|co-authored-by|\U0001F916", re.I)


def plain(text: str) -> str:
    """Markdown to the words a reader sees (links keep their text)."""
    return " ".join(re.sub(r"!?\[([^\]]*)\]\([^)]*\)", r"\1", text).split())


def sections(body: str) -> tuple[list[str] | None, list[str]]:
    """The points under `## Updates` (None when there is no such heading) and the other headings in the body."""
    lines = re.sub(r"<!--.*?-->", "", body.replace("\r\n", "\n").replace("\r", "\n"), flags=re.S).split("\n")
    points: list[str] | None = None
    others: list[str] = []
    inside = False
    open_point = False
    for line in lines:
        stripped = line.strip()
        if HEADING.match(stripped):
            inside = bool(UPDATES_HEADING.match(stripped))
            if inside:
                points = points or []
            else:
                others.append(stripped)
            open_point = False
            continue
        if not inside:
            continue
        match = BULLET.match(line)
        if match and not CHECKBOX.match(line):
            points.append(match.group(1).strip())
            open_point = True
        elif not stripped:
            open_point = False
        elif open_point and points:
            points[-1] += f" {stripped}"
    return points, others


def syllables(word: str) -> int:
    word = word.lower().strip(".,;:!?'\"()")
    if not word:
        return 0
    count = len(re.findall(r"[aeiouy]+", word))
    if word.endswith("e") and not word.endswith(("le", "ee")) and count > 1:
        count -= 1
    return max(count, 1)


def grade(sentences: list[str]) -> tuple[float, int]:
    """Flesch-Kincaid grade level of a list of sentences, and the number of words."""
    words = [w for s in sentences for w in re.findall(r"[A-Za-z][A-Za-z'’-]*", s)]
    if not words:
        return 0.0, 0
    level = 0.39 * len(words) / len(sentences) + 11.8 * sum(syllables(w) for w in words) / len(words) - 15.59
    return level, len(words)


def problems(title: str, body: str) -> list[str]:
    """Every way the title and body miss the standard, in plain words."""
    found: list[str] = []
    title = " ".join((title or "").split())
    body = body or ""

    if not title:
        found.append("Title: write one plain sentence that says what changed.")
    else:
        if len(title) > TITLE_MAX:
            found.append(f"Title: it is {len(title)} characters. Keep it to {TITLE_MAX} or less, or GitHub cuts it off.")
        if title.endswith(("…", "...")):
            found.append('Title: it ends in "…". Write the whole title in 72 characters or less.')
        elif title.endswith("."):
            found.append("Title: leave off the period at the end.")
        if CONVENTIONAL_PREFIX.match(title):
            found.append('Title: leave off the prefix ("fix:", "feat:"). Start with a verb that says what changed.')
        if title[0].islower():
            found.append("Title: start with a capital letter.")

    if CHECKBOX.search(body) or re.search(r"(?mi)^describe the change\.?$", body):
        found.append("Body: delete the unfilled template text and checkboxes. Keep only the ## Updates list.")
    points, others = sections(body)
    if points is None:
        found.append("Body: add a ## Updates heading with 1 to 5 points that say what a person using the app will notice.")
        points = []
    else:
        if not points:
            found.append("Body: add 1 to 5 points under ## Updates.")
        if len(points) > POINTS_MAX:
            found.append(f"Body: there are {len(points)} points under ## Updates. Keep the {POINTS_MAX} a reader will notice most.")
        if others:
            found.append(f"Body: delete the other sections ({', '.join(others)}). Keep only the ## Updates list.")
    for index, point in enumerate(points, 1):
        words = len(plain(point).split())
        if words > POINT_WORDS_MAX:
            found.append(f"Point {index}: it is {words} words. Keep each point to one short sentence ({POINT_WORDS_MAX} words or less).")

    shown = [("Title", title)] + [(f"Point {i}", p) for i, p in enumerate(points, 1)]
    for where, text in shown:
        for pattern, what in JARGON:
            match = pattern.search(text)
            if match:
                found.append(f'{where}: "{match.group(0)}" is {what}. Say what changed for the reader instead.')
    if AI.search(f"{title}\n{body}"):
        found.append("Leave out mentions of AI tools and attribution lines.")

    sentences = [plain(text) for _, text in shown if text]
    level, words = grade(sentences)
    level = round(level, 1)  # judge the number the message shows, so "grade 8.0" never fails a limit of 8
    if words >= GRADE_MIN_WORDS and level > GRADE_MAX:
        found.append(f"Reading level: grade {level:.1f}. Use shorter words and sentences to reach grade {GRADE_MAX}.")
    return found


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--title", help="the pull request title (default: PR_TITLE)")
    parser.add_argument("--body", help="the pull request body (default: PR_BODY)")
    parser.add_argument("--body-file", type=Path, help="read the body from this file")
    parser.add_argument("--fail", action="store_true", help="exit 1 when there is a problem")
    args = parser.parse_args()
    title = args.title if args.title is not None else os.environ.get("PR_TITLE", "")
    if args.body_file:
        body = args.body_file.read_text(encoding="utf-8")
    else:
        body = args.body if args.body is not None else os.environ.get("PR_BODY", "")
    found = problems(title, body)
    if not found:
        print("Pull request text: OK. It follows the release notes standard.")
        return 0
    print(f"Pull request text: {len(found)} problem(s). See marin-digital-standards/content-design/release-notes.md.")
    for problem in found:
        print(f"- {problem}")
    return 1 if args.fail else 0


if __name__ == "__main__":
    sys.exit(main())
