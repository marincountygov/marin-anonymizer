#!/usr/bin/env python3
"""List MarinOS addresses an app writes by hand. Every MarinOS address comes from marin-os/catalog.json.

    python3 vendor/marinos/audit-hosts.py .            # report
    python3 vendor/marinos/audit-hosts.py . --fail     # exit 1 when anything is found

A MarinOS site can live on any domain and moves by changing its catalog entry, so an address written into an app breaks
when a site moves. Code reads addresses from the shell (`window.marinDataUrl`, links the shell draws), and install
writes them into the security settings. This lists, in pages, scripts, styles and settings:

- another MarinOS site's address written anywhere but the security settings (`security.json` and the security tags
  `sync-security-meta.py` writes from it), which install writes from the catalog;
- any address on a MarinOS site's domain, or on marincountygov.github.io, that is not in the catalog at all, such as
  one the catalog moved away from, also in the security settings.

The app's own address is allowed (its canonical link, sitemap, marin.yml): its catalog entry's, or marin.yml's
`deployment.url` for a repo the catalog does not list. So are data
IDs (`<site>/id/...`), which are names, not links. Files a script builds from the catalog (it reads
`vendor/marinos/sites.json`) are listed in marin.yml, space-separated: a file, a folder ending with `/`, or a pattern
with `*` (`*` also matches `/`):

    platform:
      catalog-built: index.html search-index.json organization/*.html

In them an address is allowed when it is the catalog's, so a built file left behind after a site moves is still listed.
A listed path that does not exist is listed too. The catalog's addresses are in `sites.json` beside this file. The
shell's own files (`vendor/`), tests, docs, plans and data are not read. Mark a line that has a reason, or the line
above it, with a comment containing "audit-hosts: allow" and the reason. No dependencies.
"""
from __future__ import annotations

import argparse
import fnmatch
import json
from pathlib import Path
import re
import sys
from urllib.parse import urlsplit

HERE = Path(__file__).resolve().parent
SKIP_DIRS = {".git", "node_modules", "tests", "docs", "plans", "archive", "data", "dist", "vendor", "output", "__pycache__"}
SUFFIXES = {".html", ".htm", ".js", ".mjs", ".css", ".json", ".yml", ".yaml", ".py", ".sh", ".xml", ".txt", ".webmanifest"}
SOURCES = {"catalog.json", "sites.json"}  # the catalog and the shell's copy of it: where the addresses are written
ALLOW = "audit-hosts: allow"
OLD_HOST = "marincountygov.github.io"  # audit-hosts: allow (the first MarinOS host; any address left on it must be in the catalog)
ADDRESS = re.compile(r"https?://[A-Za-z0-9.-]+(?::\d+)?(?:/[^\s\"'`<>)\\,;]*)?")
CSP_META = re.compile(r"BEGIN generated security meta.*?END generated security meta", re.S)
REPO = re.compile(r"^[ \t]+repo:[ \t]*['\"]?([\w.-]+)", re.M)


def yml_value(yml: str, block: str, key: str) -> str:
    """A value under a top-level block of marin.yml, read line by line (no regular expression that can backtrack)."""
    inside = False
    for line in yml.splitlines():
        if line and not line[0].isspace():
            inside = line.rstrip() == f"{block}:"
        elif inside and line.strip().startswith(f"{key}:"):
            return line.strip()[len(key) + 1:].strip().strip("'\"")
    return ""


def deployed_url(yml: str) -> str:
    """marin.yml's deployment.url."""
    return yml_value(yml, "deployment", "url")


def catalog_built(yml: str) -> list[str]:
    """marin.yml's platform.catalog-built: files and folders (ending with /) a script builds from the catalog."""
    return [path.strip("/") + ("/" if path.endswith("/") else "") for path in yml_value(yml, "platform", "catalog-built").split()]


def is_built(rel: str, built: list[str]) -> bool:
    return any(rel == path or (path.endswith("/") and rel.startswith(path)) or ("*" in path and fnmatch.fnmatchcase(rel, path))
               for path in built)


def built_path_exists(root: Path, path: str) -> bool:
    return any(root.glob(path)) if "*" in path else (root / path).exists()


def read_sites() -> list[dict]:
    for path in (HERE / "sites.json", HERE.parent / "src/sites.json"):
        if path.is_file():
            return json.loads(path.read_text(encoding="utf-8"))
    raise SystemExit("sites.json not found beside audit-hosts.py; install the shell again")


def own_file(root: Path, path: Path) -> bool:
    parts = path.relative_to(root).parts
    return not (SKIP_DIRS & set(parts[:-1])) and path.suffix.lower() in SUFFIXES and path.name not in SOURCES


def allowed(lines: list[str], line: int) -> bool:
    return any(ALLOW in lines[i] for i in (line - 1, line - 2) if 0 <= i < len(lines))


def settings_spans(rel: str, text: str) -> list[tuple[int, int]]:
    """Where install writes addresses: all of security.json, and the generated security tags in a page."""
    if rel == "security.json":
        return [(0, len(text))]
    return [m.span() for m in CSP_META.finditer(text)]


def scan(root: Path) -> list[tuple[str, int, str]]:
    sites = read_sites()
    hosts = {urlsplit(site["url"]).hostname for site in sites} | {OLD_HOST}
    manifest = root / "marin.yml"
    yml = manifest.read_text(encoding="utf-8") if manifest.is_file() else ""
    own_id = (REPO.search(yml) or [None, ""])[1]
    # The app's own address: its catalog entry, or, for a repo the catalog does not list (the shell, Marin UI), marin.yml's.
    own = next((site["url"] for site in sites if site["id"] == own_id), "") or deployed_url(yml)
    built = catalog_built(yml)
    findings = [("marin.yml", 1, f"platform.catalog-built names {path}, which is not in the repo")
                for path in built if not built_path_exists(root, path)]
    for path in sorted(root.rglob("*")):
        if not path.is_file() or not own_file(root, path):
            continue
        rel = path.relative_to(root).as_posix()
        text = path.read_text(encoding="utf-8", errors="replace")
        lines = text.splitlines()
        spans = settings_spans(rel, text)
        for match in ADDRESS.finditer(text):
            address = match.group(0).rstrip(".")
            if urlsplit(address).hostname not in hosts:
                continue
            line = text.count("\n", 0, match.start()) + 1
            if allowed(lines, line):
                continue
            site = next((s for s in sites if address.startswith(s["url"]) or address == s["url"].rstrip("/")), None)
            in_catalog = site or any(address.rstrip("/") == f"{urlsplit(s['url']).scheme}://{urlsplit(s['url']).netloc}" for s in sites)
            if site and address[len(site["url"]):].startswith("id/"):
                continue  # a data ID: a name, not a link
            if own and address.startswith(own):
                continue
            if not in_catalog:
                findings.append((rel, line, f"{address} is not in the MarinOS catalog; use the address its catalog entry has"))
            elif not any(start <= match.start() < end for start, end in spans) and not is_built(rel, built):
                name = site["id"] if site else "a MarinOS site"
                findings.append((rel, line, f"{address} writes {name}'s address by hand; read it from the catalog "
                                            "(window.marinSite(id), window.marinDataUrl, a link with data-marin-site, a page built from "
                                            "vendor/marinos/sites.json and listed in platform.catalog-built) or let install write it into security.json"))
    return findings


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("root", nargs="?", default=".", type=Path)
    parser.add_argument("--fail", action="store_true", help="exit 1 when anything is found")
    args = parser.parse_args()
    findings = scan(args.root.resolve())
    for rel, line, message in findings:
        print(f"{rel}:{line}: {message}")
    print(f"MarinOS addresses: {len(findings)} problem(s).")
    return 1 if args.fail and findings else 0


if __name__ == "__main__":
    sys.exit(main())
