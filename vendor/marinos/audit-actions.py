#!/usr/bin/env python3
"""List action and sort buttons in an app that are not drawn by the shell's <marin-actions> and <marin-sort> components.

    python3 vendor/marinos/audit-actions.py .            # report
    python3 vendor/marinos/audit-actions.py . --fail     # exit 1 when anything is listed

Every Copy, Download, Share, Bookmark, Print, RSS and Expand button comes from <marin-actions> (App Shell 2.21.0), and
every page has a page group below its H1. This lists:

- a page that loads the shell (`marinos.js`) with no `<marin-actions>` page group (the shell adds Share, Bookmark and
  Print to it, but the app should place its own; a page that draws it with script marks `<main data-page-actions="script">`)
- the older hand-built pieces: `data-action="share"`, `.copy-button`, `[data-copy-value]`, `.doc-actions`, a Copy or Download menu (`data-copy-format`,
  `data-download-format`, `data-formats-for`, a `.menu-toggle` with the copy or download icon, or a button named
  "Copy, choose a format"), a Copy button of the app's own (`data-icon="copy"`), `data-fullscreen-target`, and app code
  that calls `window.print`, `navigator.share` or `requestFullscreen`
- "Print or save as PDF" written by the app (Print is its own button, never a Download menu item)
- `action-group--spaced` (every group is spaced now) and app CSS that changes the size, spacing, border or corners of
  `.action-button` or `.action-group`
- a bookmark the browser will not allow (`AddFavorite`, `sidebar.addPanel`) or the app's own bookmark storage
- an RSS link that greys out (`aria-disabled`) instead of being left out
- a message the shell writes for these actions ("Link copied", "Copied.", "Couldn't copy", "Copy did not work", "CSV file
  downloaded") written by the app
- a `<marin-actions>` with an unknown context or action
- Sort written by hand (App Shell 2.22.0): a Sort group (`aria-label="Sort…"`; use `<marin-sort>`), app code that sets
  `aria-sort` (the shell's `marinSortTable` sorts table headers), and an inline Lucide sort icon

A line that has to keep one of these ends with `audit-actions: allow`. Rules: "Action buttons" in docs/components.md.
"""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

SKIP = {"vendor", "node_modules", "tests", "archive", "learning", "packages", "docs", ".git", "build", "dist",
        "feeds", "data", "examples", "plans"}
CONTEXTS = {"page", "results", "card", "table", "chart", "image", "presentation", "map", "section", "event"}
ACTIONS = {"copy", "download", "share", "bookmark", "print", "rss", "expand"}
ALLOW = "audit-actions: allow"

HAND_BUILT = [
    (re.compile(r"""data-action\s*=\s*\\?["']share|dataset\.action\s*=\s*["']share|["']data-action["']\s*,\s*["']share"""),
     "a hand-built Copy link button (use Share in <marin-actions>)"),
    (re.compile(r"""(?<![\w-])copy-button\b"""), "a hand-built copy button (.copy-button; use <marin-actions>)"),
    (re.compile(r"""data-(?:copy|download)-format|data-formats-for|marinFormatMenus\s*\("""),
     "a hand-built Copy or Download menu (use <marin-actions>)"),
    (re.compile(r"""menu-toggle[^>\n]*data-icon\s*=\s*\\?["'](?:copy|download)["']|data-icon\s*=\s*\\?["'](?:copy|download)["'][^>\n]*menu-toggle"""
                r"""|aria-label\s*=\s*\\?["'](?:Copy|Download)[^"'\n]*choose a format"""),
     "a hand-built Copy or Download menu (use <marin-actions>)"),
    (re.compile(r"""data-icon\s*=\s*\\?["']copy["']|dataset\.icon\s*=\s*["']copy["']|["']data-icon["']\s*,\s*["']copy["']"""),
     "a hand-built Copy button (use <marin-actions>)"),
    (re.compile(r"""data-fullscreen-target|fullscreenTarget"""), "a hand-built Fullscreen button (use Expand in <marin-actions>)"),
    (re.compile(r"""data-copy-(?:value|html|announce)|dataset\.copy(?:Value|Html|Announce)\b"""),
     "a hand-built Copy button ([data-copy-value] no longer copies anything; use <marin-actions>)"),
    (re.compile(r"""(?<![\w/-])doc-actions(?![\w-]|\.js\b)"""), "the older .doc-actions group (it has no styles; use <marin-actions>)"),
    (re.compile(r"""\bwindow\.print\s*\(|(?<![\w.])print\s*\(\s*\)"""), "app code opens printing (use Print in <marin-actions>)"),
    (re.compile(r"""navigator\.share\s*\("""), "app code opens sharing (use Share in <marin-actions>)"),
    (re.compile(r"""\.requestFullscreen\s*[?(]"""), "app code opens fullscreen (use Expand in <marin-actions>)"),
    (re.compile(r"""Print or save as PDF"""), "Print written by the app (Print is its own button in <marin-actions>)"),
    (re.compile(r"""action-group--spaced"""), "action-group--spaced (every action group is spaced now; remove the class)"),
    (re.compile(r"""AddFavorite|sidebar\.addPanel"""), "a bookmark the browser will not allow (use Bookmark in <marin-actions>)"),
    (re.compile(r"""localStorage[^\n]*bookmark|bookmark[^\n]*localStorage""", re.I), "the app's own bookmark storage (Bookmark uses the browser's bookmarks)"),
    (re.compile(r"""aria-label\s*=\s*\\?["']Sort\b|["']aria-label["']\s*,\s*["']Sort\b"""), "a Sort group written by hand (use <marin-sort>)"),
    (re.compile(r"""setAttribute\(\s*["']aria-sort["']|\.ariaSort\s*="""), "app code sets aria-sort (the shell's marinSortTable sorts table headers; sort rows on its marin-sort event)"),
    (re.compile(r"""d\s*=\s*\\?["'](?:m3 16 4 4 4-4|m3 8 4-4 4 4|m14 18 4 4 4-4|m14 18 4-4 4 4|m15 18 3 3v-6|m15 18 3-3 3 3)"""),
     "an inline sort icon (use <marin-sort>, which draws the Lucide sort icons)"),
]
MESSAGE = re.compile(r"""["'`](Link copied\.?|Copied\.[^"'`]{0,60}|Copied [^"'`]{0,40}|Copy (?:did not|didn'?t) work[^"'`]*|[^"'`]{0,30}\bcopied\.|Couldn'?t copy[^"'`]*|Could not copy[^"'`]*|[A-Z][A-Za-z]* file downloaded\.?)["'`]""")
RSS_TAG = re.compile(r"<a\b[^>]*>", re.S)
MARIN_ACTIONS = re.compile(r"<marin-actions\b([^>]*)>", re.S)
CSS_RULE = re.compile(r"([^{}]+)\{([^{}]*)\}")
CSS_SIZE = re.compile(r"(?:^|;)\s*(width|height|min-width|min-height|gap|border|border-radius|border-width|padding|padding-inline|margin)\s*:", re.M)


def strip_comments(text: str, suffix: str) -> str:
    """Blank out comments, keeping line numbers."""
    blank = lambda m: re.sub(r"[^\n]", " ", m.group(0))
    if suffix == ".html":
        return re.sub(r"<!--.*?-->", blank, text, flags=re.S)
    text = re.sub(r"/\*.*?\*/", blank, text, flags=re.S)
    if suffix in {".js", ".mjs"}:
        text = re.sub(r"(?m)^\s*//.*$", blank, text)
    return text


def line_of(text: str, index: int) -> int:
    return text.count("\n", 0, index) + 1


def allowed(original: str, index: int) -> bool:
    end = original.find("\n", index)
    return original[original.rfind("\n", 0, index) + 1:end if end != -1 else None].rstrip().endswith(ALLOW)


def attribute(attrs: str, name: str) -> str | None:
    match = re.search(rf"""(?<![\w-]){name}\s*=\s*["']([^"']*)["']""", attrs)
    return match.group(1) if match else None


def audit(root: Path) -> list[tuple[str, int, str]]:
    found: list[tuple[str, int, str]] = []
    for path in sorted(root.rglob("*")):
        relative = path.relative_to(root)
        if SKIP & set(relative.parts) or path.suffix not in {".html", ".js", ".mjs", ".css", ".py"} or not path.is_file():
            continue
        original = path.read_text(encoding="utf-8", errors="ignore")
        text = strip_comments(original, path.suffix)
        add = lambda index, problem: found.append((str(relative), line_of(text, index), problem)) if not allowed(original, index) else None

        if path.suffix == ".css":
            for rule in CSS_RULE.finditer(text):
                selector, body = rule.group(1), rule.group(2)
                if re.search(r"\.action-(?:button|group)\b", selector) and CSS_SIZE.search(body):
                    add(rule.start(2), f"app CSS changes the size, spacing or border of action buttons ({selector.strip().splitlines()[-1].strip()[:60]})")
                if "action-group--spaced" in selector:
                    add(rule.start(1), "action-group--spaced (every action group is spaced now; remove the class)")
            continue

        # One line is listed once for each kind of problem; a Copy menu's toggle is not listed again as a Copy button.
        listed: set[tuple[int, str]] = set()
        for pattern, problem in HAND_BUILT:
            if path.suffix == ".py" and pattern.pattern.startswith(r"\bwindow"):
                continue
            for match in pattern.finditer(text):
                line = line_of(text, match.start())
                if (line, problem) in listed or (problem.startswith("a hand-built Copy button")
                                                 and (line, "a hand-built Copy or Download menu (use <marin-actions>)") in listed):
                    continue
                listed.add((line, problem))
                add(match.start(), problem)

        if path.suffix in {".js", ".mjs"}:
            for match in MESSAGE.finditer(text):
                add(match.start(), f"a message the shell writes, written by the app: {match.group(1)[:50]}")
            for match in re.finditer(r"(?im)^.*\brss\w*.*aria-disabled.*$", text):
                add(match.start(), "an RSS link that greys out (leave it out when there is no feed)")

        if path.suffix == ".html":
            for match in RSS_TAG.finditer(text):
                tag = match.group(0)
                if re.search(r"rss", tag, re.I) and "aria-disabled" in tag:
                    add(match.start(), "an RSS link that greys out (leave it out when there is no feed)")

        groups = list(MARIN_ACTIONS.finditer(text))
        for match in groups:
            attrs = match.group(1)
            context = attribute(attrs, "context")
            # A value a generator fills in (`${kind}`) is checked where the page is written, not here.
            if context is not None and "${" not in context and context not in CONTEXTS:
                add(match.start(), f'<marin-actions> has an unknown context "{context}"')
            for action in (attribute(attrs, "actions") or "").split():
                if action not in ACTIONS and "${" not in action:
                    add(match.start(), f'<marin-actions> has an unknown action "{action}"')

        if path.suffix == ".html" and "marinos.js" in text and re.search(r"<main\b", text):
            main = re.search(r"<main\b[^>]*>", text)
            by_script = main and re.search(r"""data-page-actions\s*=\s*["']script["']""", main.group(0))
            has_page = any((attribute(m.group(1), "context") or "page") == "page" for m in groups)
            if not has_page and not by_script:
                add(main.start(), "no page actions: put <marin-actions context=\"page\"> below the H1 (the shell adds Share, Bookmark and Print until then)")
    return found


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("app", type=Path)
    parser.add_argument("--fail", action="store_true", help="exit 1 when anything is listed")
    args = parser.parse_args()
    root = args.app.expanduser().absolute()
    found = audit(root)
    for relative, line, problem in found:
        print(f"{relative}:{line}: {problem}")
    print(f"{root.name}: {len(found)} problem(s).")
    return 1 if (found and args.fail) else 0


if __name__ == "__main__":
    sys.exit(main())
