#!/usr/bin/env python3
"""List action and sort buttons in an app that are not drawn by the shell's <marin-actions> and <marin-sort> components.

    python3 vendor/marinos/audit-actions.py .            # report
    python3 vendor/marinos/audit-actions.py . --fail     # exit 1 when anything is listed

Every Copy, Download, Share, Bookmark, Print, RSS and Expand button comes from <marin-actions> (App Shell 2.21.0). A page
has one page group: on a results page (a `.search-layout` with a count line) in the results toolbar with Sort, on a home
page with a search box not at all, and otherwise below its H1 (App Shell 2.24.0). This lists:

- on a results page: a page group outside `.action-toolbar`, a `context="results"` group, Sort in another toolbar than
  the page group, and a Sort dropdown of the app's own
- anything in a `.action-toolbar` that is not a button: a dropdown, checkbox, field or text (App Shell 2.25.0; a button's
  own hidden file input is fine)
- a page group on a home page with a search box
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
- a chart's group (`context="chart"`) that leaves out Copy, Download or Fullscreen: an `actions` list without all
  three, or no `expand` (every chart has the full set, as on Marin UI's charts.html)
- Sort written by hand (App Shell 2.22.0): a Sort group (`aria-label="Sort…"`; use `<marin-sort>`), app code that sets
  `aria-sort` (the shell's `marinSortTable` sorts table headers), and an inline Lucide sort icon

A line that has to keep one of these ends with `audit-actions: allow`. Rules: "Action buttons" in docs/components.md.
"""
from __future__ import annotations

import argparse
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

SKIP = {"vendor", "node_modules", "tests", "archive", "learning", "packages", "docs", ".git", "build", "dist",
        "feeds", "data", "examples", "plans"}
CHART_ACTIONS = ("copy", "download", "expand")
CHART_NAMES = {"copy": "Copy", "download": "Download", "expand": "Fullscreen"}
CHART_PROBLEM = "a chart's buttons leave out {0}: every chart has Copy, Download and Fullscreen (no `actions` list; `expand` on its card)"
CONTEXTS = {"page", "results", "card", "table", "chart", "image", "presentation", "map", "section", "event"}
ACTIONS = {"compare", "copy", "download", "share", "bookmark", "print", "rss", "expand"}
ALLOW = "audit-actions: allow"
# The formats each context offers (ACTION_CONTEXTS in src/marinos.js). A `copy` or `download` list may add formats, and may
# leave out one the thing has no form of (a code sample has no HTML) only on a line marked `audit-actions: allow`.
# A page of data may download CSV and JSON in place of Text, HTML and Markdown. A list of only the app's own formats
# (copy="prompt") replaces them.
STANDARD = {
    "page": ({"text", "html", "markdown"}, {"text", "html", "markdown"}),
    "results": ({"text", "html", "markdown", "json"}, {"csv", "json"}),
    "card": ({"text", "html", "markdown"}, set()),
    "table": ({"tsv", "html", "markdown", "json"}, {"csv", "json"}),
    "chart": ({"image", "text", "markdown", "json"}, {"png", "csv", "json"}),
    "image": ({"image"}, set()),
    "presentation": ({"text", "markdown"}, {"html"}),
    "map": ({"text", "markdown", "json"}, {"csv", "geojson"}),
    "section": ({"text", "html", "markdown"}, set()),
    "event": ({"text", "markdown"}, {"ics"}),
}
SCRIPT_GROUP = re.compile(r"\bmarinActions\(")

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
    line = original[original.rfind("\n", 0, index) + 1:end if end != -1 else None].rstrip()
    return line.endswith(ALLOW) or line.endswith(f"{ALLOW} -->")


def missing_formats(context: str, kind: str, given: list[str]) -> list[str]:
    """The context's standard formats a `copy` or `download` list leaves out."""
    if context not in STANDARD or any("$" in name for name in given):
        return []
    copy, download = STANDARD[context]
    standard = copy if kind == "copy" else download
    if kind == "download" and context == "page" and {"csv", "json"} <= set(given):
        return []
    order = ["image", "text", "tsv", "html", "markdown", "png", "svg", "csv", "json", "geojson", "ics"]
    # A list of only the app's own formats (a prompt, a set of links) replaces the standard ones; it leaves none out.
    if not set(given) & set(order):
        return []
    return [name for name in order if name in standard and name not in given]


def format_problem(context: str, kind: str, missing: list[str]) -> str:
    return (f'<marin-actions context="{context}"> {kind} leaves out {", ".join(missing)} (drop the list for the standard '
            f"formats, or end the line with `{ALLOW}` when the thing has no such form)")


def attribute(attrs: str, name: str) -> str | None:
    match = re.search(rf"""(?<![\w-]){name}\s*=\s*["']([^"']*)["']""", attrs)
    return match.group(1) if match else None


VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}


class Layout(HTMLParser):
    """What places a page's buttons: the kind of page it is, and the toolbar that holds each group and Sort."""

    def __init__(self, text: str):
        super().__init__()
        self.starts = [0] + [m.end() for m in re.finditer("\n", text)]
        self.stack: list[tuple[str, int | None]] = []
        self.classes: set[str] = set()
        self.count_line = self.search_home = False
        self.groups: list[tuple[int, str, int | None]] = []  # (index, context, toolbar)
        self.sorts: list[tuple[int, int | None]] = []
        self.sort_selects: list[int] = []
        self.extras: list[tuple[int, str]] = []  # (index, what) in a toolbar that is not a button
        self.toolbars = 0
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        attrs = {name: value or "" for name, value in attrs}
        line, column = self.getpos()
        index = self.starts[line - 1] + column
        classes = set(attrs.get("class", "").split())
        self.classes |= classes
        self.count_line |= tag == "marin-results" or "mm-results-summary" in classes or "data-filter-results" in attrs
        self.search_home |= tag == "marin-search" and attrs.get("mode", "home") in {"home", "page"}
        toolbar = self.stack[-1][1] if self.stack else None
        if toolbar is not None and (tag in {"select", "textarea", "p", "h2", "h3", "h4"}
                                    or (tag == "input" and attrs.get("type") not in {"file", "hidden"})):
            self.extras.append((index, {"select": "dropdown", "textarea": "field", "input": "checkbox" if attrs.get("type") == "checkbox" else "field"}.get(tag, "text")))
        if "action-toolbar" in classes:
            self.toolbars += 1
            toolbar = self.toolbars
        if tag == "marin-actions":
            self.groups.append((index, attrs.get("context", "page"), toolbar))
        elif tag == "marin-sort":
            self.sorts.append((index, toolbar))
        elif tag == "select" and re.search(r"(?<![a-z])sort", f'{attrs.get("id", "")} {attrs.get("name", "")}', re.I):
            self.sort_selects.append(index)
        if tag not in VOID:
            self.stack.append((tag, toolbar))

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in VOID:
            self.handle_endtag(tag)

    def handle_endtag(self, tag):
        for depth in range(len(self.stack) - 1, -1, -1):
            if self.stack[depth][0] == tag:
                del self.stack[depth:]
                return

    @property
    def results_page(self) -> bool:
        return {"search-layout", "search-results"} <= self.classes and self.count_line

    def problems(self):
        for index, what in self.extras:
            yield index, f"a {what} among the action buttons (a toolbar holds only Sort, layout and action buttons; put it on its own line below)".replace("a text ", "text ")
        pages = [group for group in self.groups if group[1] == "page"]
        if self.search_home:
            for index, _, _ in pages:
                yield index, "action buttons on a page with a search box (remove the page group; a home page has none, and <marin-search> draws the results page's)"
        if not self.results_page:
            return
        for index, context, toolbar in self.groups:
            if context == "page" and toolbar is None:
                yield index, "results page: the buttons are on their own line (put the page group in the results toolbar, with Sort)"
            elif context == "results":
                yield index, 'results page: a second group for the results (use the one context="page" group in the toolbar)'
        bars = {toolbar for _, _, toolbar in pages if toolbar is not None}
        for index, toolbar in self.sorts:
            if bars and toolbar not in bars:
                yield index, "results page: Sort is not in the same toolbar as the action buttons"
        for index in self.sort_selects:
            yield index, "results page: a Sort dropdown of the app's own (use <marin-sort> in the toolbar)"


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
            wanted = (attribute(attrs, "actions") or "copy download").split()
            if context == "chart":
                given = attribute(attrs, "actions")
                left_out = [a for a in CHART_ACTIONS if given is not None and "${" not in given and a not in given.split()]
                if attribute(attrs, "expand") is None and "expand" not in left_out:
                    left_out.append("expand")
                if left_out:
                    add(match.start(), CHART_PROBLEM.format(", ".join(CHART_NAMES[a] for a in left_out)))
            for kind in ("copy", "download"):
                given = attribute(attrs, kind)
                missing = missing_formats(context or "page", kind, given.split()) if given is not None and kind in wanted else []
                if missing:
                    add(match.start(), format_problem(context or "page", kind, missing))

        if path.suffix in {".js", ".mjs"}:
            for match in SCRIPT_GROUP.finditer(text):
                # The options up to the app's own formats (or the call's closing line): context, actions, copy, download.
                body = text[match.end():match.end() + 800]
                body = re.split(r"\bformats\s*:|\bmarinActions\(|\n\s*\}\)", body)[0]
                context = re.search(r"""\bcontext\s*:\s*["'](\w+)["']""", body)
                if not context:
                    continue
                actions = re.search(r"""\bactions\s*:\s*\[([^\]]*)\]""", body)
                wanted = re.findall(r"""["'](\w+)["']""", actions.group(1)) if actions else ["copy", "download"]
                if context.group(1) == "chart":
                    call = re.split(r"\bmarinActions\(|\n\s*\}\)", text[match.end():match.end() + 800])[0]
                    left_out = [a for a in CHART_ACTIONS if actions and a not in wanted]
                    if not re.search(r"\bexpand\s*:", call) and "expand" not in left_out:
                        left_out.append("expand")
                    if left_out:
                        add(match.start(), CHART_PROBLEM.format(", ".join(CHART_NAMES[a] for a in left_out)))
                for kind in ("copy", "download"):
                    given = re.search(rf"""(?<![\w"':-]){kind}\s*:\s*\[([^\]]*)\]""", body)
                    if not given or kind not in wanted:
                        continue
                    missing = missing_formats(context.group(1), kind, re.findall(r"""["']([\w:-]+)["']""", given.group(1)))
                    if missing:
                        add(match.end() + body.find(given.group(0)), format_problem(context.group(1), kind, missing))

        layout = Layout(text) if path.suffix == ".html" else None
        if layout:
            for index, problem in layout.problems():
                add(index, problem)

        if layout and not layout.search_home and "marinos.js" in text and re.search(r"<main\b", text):
            main = re.search(r"<main\b[^>]*>", text)
            by_script = main and re.search(r"""data-page-actions\s*=\s*["']script["']""", main.group(0))
            has_page = any((attribute(m.group(1), "context") or "page") == "page" for m in groups)
            if not has_page and not by_script:
                where = "in the results toolbar" if layout.results_page else "below the H1"
                add(main.start(), f"no page actions: put <marin-actions context=\"page\"> {where} (the shell adds Share, Bookmark and Print until then)")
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
