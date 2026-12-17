#!/usr/bin/env python3
"""Check an app's install, offline and update files against its marin.yml pwa: settings.

    python3 vendor/marinos/audit-pwa.py .           # report
    python3 vendor/marinos/audit-pwa.py . --fail    # exit 1 when anything is found

install.py writes these files from pwa: (App Shell 3.16.0 and later): sw.js, manifest.webmanifest and the icons in pwa/.
This draws them again from the app as it is now, with the shell the app has installed, and lists:
  - a file that is missing, edited, or out of date (a page now loads a file the saved list does not have: install again);
  - an sw.js the shell did not write, beside pwa: (remove the app's own worker and its registration);
  - files the shell wrote that pwa: no longer asks for (no pwa:, or install: false);
  - a content policy, in security.json or a page, that blocks the manifest or the worker;
  - a pwa: block the reader refuses (an unknown setting or value), or an app without catalog-entry.json to draw the icon from.
An app without pwa: and without files the shell wrote has nothing to check.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
# An app runs this from vendor/marinos/, whose files must match the shell manifest: write no __pycache__ there.
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE))
from marin_errors import AssetError  # noqa: E402
from marin_manifest import read_pwa  # noqa: E402
import marin_pwa  # noqa: E402

CSP_META = re.compile(r"<meta\b[^>]*http-equiv=[\"']Content-Security-Policy[\"'][^>]*>", re.I)
CONTENT = re.compile(r"\bcontent=(\"[^\"]*\"|'[^']*')", re.I)


def blocked(policy: dict[str, list[str]]) -> list[str]:
    """What a content policy blocks: the manifest (manifest-src, else default-src) and the worker (worker-src, else
    child-src, else script-src, else default-src)."""
    def allows(chain: tuple[str, ...]) -> bool:
        for name in chain:
            if name in policy:
                return "'self'" in policy[name]
        return True
    found = []
    if not allows(("manifest-src", "default-src")):
        found.append("the manifest (manifest-src or default-src needs 'self')")
    if not allows(("worker-src", "child-src", "script-src", "default-src")):
        found.append("the worker (worker-src, or the script-src it falls back to, needs 'self')")
    return found


def parse_policy(text: str) -> dict[str, list[str]]:
    policy = {}
    for part in text.split(";"):
        words = part.split()
        if words:
            policy.setdefault(words[0].lower(), words[1:])
    return policy


def policy_problems(app: Path) -> list[str]:
    problems = []
    security = app / "security.json"
    if security.is_file():
        try:
            directives = ((json.loads(security.read_text(encoding="utf-8")).get("csp") or {}).get("directives") or {})
        except (ValueError, AttributeError):
            directives = {}
        policy = {name.lower(): list(values) for name, values in directives.items() if isinstance(values, list)}
        for what in blocked(policy):
            problems.append(f"security.json: the content policy blocks {what}")
    for page in sorted(app.glob("*.html")):
        for tag in CSP_META.findall(page.read_text(encoding="utf-8", errors="replace")):
            content = CONTENT.search(tag)
            for what in blocked(parse_policy(content.group(1)[1:-1] if content else "")):
                problems.append(f"{page.name}: the content policy blocks {what}")
    return problems


def generated(path: Path) -> bool:
    return path.is_file() and path.read_text(encoding="utf-8", errors="replace").startswith(marin_pwa.GENERATED_MARK)


def audit(app: Path) -> list[str]:
    try:
        settings = read_pwa((app / "marin.yml").read_bytes())
    except (AssetError, OSError) as exc:
        return [f"marin.yml: {exc}"]
    worker = app / marin_pwa.WORKER
    written = [p for p in [marin_pwa.MANIFEST, *marin_pwa.ICONS] if (app / p).is_file()]
    if settings is None:
        if generated(worker):
            return [f"{marin_pwa.WORKER}, {marin_pwa.MANIFEST} and pwa/ were written for pwa:, which marin.yml no longer has; "
                    "remove them, or set pwa: again"]
        return []
    shell = app / "vendor/marinos"
    template = shell / marin_pwa.WORKER_TEMPLATE
    if not template.is_file():
        return ["pwa: needs App Shell 3.16.0 or later; install the shell"]
    version = json.loads((shell / "manifest.json").read_text(encoding="utf-8"))["shellVersion"]
    if worker.is_file() and not generated(worker):
        return [f"{marin_pwa.WORKER} is the app's own worker; remove it and its registration (the shell registers its own), then install the shell"]
    try:
        expected = marin_pwa.generate(app, settings, template.read_text(encoding="utf-8"), version)
    except AssetError as exc:
        return [str(exc)]
    problems = []
    for path, data in expected.items():
        target = app / path
        if not target.is_file():
            problems.append(f"{path}: missing; install the shell to write it")
        elif path.endswith(".png"):
            if not marin_pwa.same_icon(target.read_bytes(), data):
                problems.append(f"{path}: not the icon drawn from catalog-entry.json; install the shell again")
        elif target.read_bytes() != data:
            problems.append(f"{path}: out of date or edited (a page loads a new file, or pwa: changed); install the shell again")
    for path in written:
        if path not in expected:
            problems.append(f"{path}: pwa: install is false, so remove it")
    problems += policy_problems(app)
    return problems


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("app", type=Path, help="The app's folder")
    parser.add_argument("--fail", action="store_true", help="exit 1 when anything is found")
    args = parser.parse_args()
    problems = audit(args.app.resolve())
    for problem in problems:
        print(problem)
    print(f"Install and offline: {len(problems)} problem(s).")
    return 1 if problems and args.fail else 0


if __name__ == "__main__":
    sys.exit(main())
