#!/usr/bin/env python3
"""Install, offline use and updates in a real browser, for any app with pwa: in its marin.yml.

    python3 vendor/marinos/browser-pwa.py .                          # an app's own check (needs Playwright)
    python3 vendor/marinos/browser-pwa.py . --axe tests/vendor/axe-core/axe.min.js
    python3 vendor/marinos/browser-pwa.py . --init-script tests/unlock.js   # runs in every page first, such as one that opens a password screen

The app is served at /<repo>/ on this computer, as on a shared domain. The test:
  - opens the home page and waits for the shell's worker to take charge of it;
  - with install on: finds the manifest the shell adds, and its icons;
  - opens every top-level page and fails when a page loads a file sw.js does not list (offline: shell leaves data out);
  - offline: says so in the status line, in the words for the mode, and every top-level page still opens (not offline: none);
  - a server error and a slow connection (offline: full): the saved copy is shown;
  - back online: says so;
  - a new version: offers "Update now", refuses while the page has unsaved work, then updates; this app's old caches are
    removed and another app's are kept;
  - runs axe-core (wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa) on each message in light and dark, when given --axe or
    when the app has tests/vendor/axe-core/axe.min.js, and checks the button's size and the line at 320 pixels wide.
"""
from __future__ import annotations

import argparse
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import sys
import time
from pathlib import Path
from threading import Thread
from urllib.parse import unquote, urlsplit

HERE = Path(__file__).resolve().parent
# An app runs this from vendor/marinos/, whose files must match the shell manifest: write no __pycache__ there.
sys.dont_write_bytecode = True
for folder in (HERE, HERE.parent / "scripts"):
    sys.path.insert(0, str(folder))
from marin_manifest import read_pwa  # noqa: E402
import marin_pwa  # noqa: E402

OFFLINE = {
    "none": "You're offline. This app needs a connection to work.",
    "shell": "You're offline. Pages you opened before still open, but data needs a connection.",
    "full": "You're offline. You're using the copy saved on this device.",
}
LINE = ".marinos-pwa__line:not([hidden])"
AXE_PATH = "__axe.min.js"
SAYS = "(text) => [...document.querySelectorAll('.marinos-pwa__line:not([hidden])')].some((line) => line.textContent === text)"


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


class Handler(SimpleHTTPRequestHandler):
    """The app's folder at /<repo>/, with switches: no connection, a slow one, a server error and a new sw.js."""

    prefix = "/"
    down = False
    delay = 0.0
    failing = False
    worker: bytes | None = None
    axe: bytes | None = None
    asked: set[str] = set()

    def log_message(self, *args):
        pass

    def translate_path(self, path):
        clean = unquote(urlsplit(path).path)
        return super().translate_path("/" + clean.removeprefix(Handler.prefix) if clean.startswith(Handler.prefix) else "/__outside__")

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def do_GET(self):
        if Handler.down:
            self.close_connection = True
            return
        if Handler.failing:
            self.send_error(503)
            return
        time.sleep(Handler.delay)
        path = unquote(urlsplit(self.path).path)
        # axe-core comes from the app's own address, so a content policy that allows only the app's scripts allows it.
        body = {Handler.prefix + marin_pwa.WORKER: Handler.worker, Handler.prefix + AXE_PATH: Handler.axe}.get(path)
        if body is not None:
            self.send_response(200)
            self.send_header("Content-Type", "text/javascript")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        if path.startswith(Handler.prefix):
            Handler.asked.add(path.removeprefix(Handler.prefix))
        super().do_GET()


@contextmanager
def serve(app: Path, prefix: str):
    Handler.prefix, Handler.down, Handler.delay, Handler.failing, Handler.worker = prefix, False, 0.0, False, None
    Handler.asked = set()
    httpd = ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(app)))
    thread = Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    try:
        yield f"http://127.0.0.1:{httpd.server_port}{prefix}"
    finally:
        httpd.shutdown()
        httpd.server_close()
        thread.join(timeout=5)


def disconnect(context, off: bool) -> None:
    Handler.down = off
    context.set_offline(off)


def controlled(page) -> None:
    page.wait_for_load_state("load")
    page.wait_for_function("() => navigator.serviceWorker.controller?.state === 'activated'")
    page.wait_for_load_state("networkidle")


def line_text(page) -> list[str]:
    return [text.strip() for text in page.locator(LINE).all_inner_texts()]


def load_axe(page, base: str) -> None:
    """axe-core into the page, while it is online, when there is one to load."""
    if Handler.axe is not None and not page.evaluate("Boolean(window.axe)"):
        page.add_script_tag(url=base + AXE_PATH)


def check_messages(page, where: str) -> None:
    """axe-core on the status line in light and dark, its button's size, and the line at 320 pixels wide."""
    for scheme in ("light", "dark"):
        page.emulate_media(color_scheme=scheme)
        if Handler.axe is not None:
            found = page.evaluate("axe.run(document.querySelector('.marinos-pwa'), { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })")["violations"]
            require(not found, f"axe-core ({where}, {scheme}): {[(v['id'], [n['target'] for n in v['nodes']][:3]) for v in found]}")
    page.emulate_media(color_scheme="light")
    for button in page.locator(f"{LINE} button").all():
        box = button.bounding_box()
        require(box and box["width"] >= 24 and box["height"] >= 24, f"Update now is at least 24 by 24 pixels ({where})")
    size = page.viewport_size
    page.set_viewport_size({"width": 320, "height": 640})
    wide = page.evaluate("[...document.querySelectorAll('.marinos-pwa__line')].some((line) => line.scrollWidth > line.clientWidth + 1)")
    require(not wide, f"The status line fits 320 pixels without scrolling sideways ({where})")
    page.set_viewport_size(size)


def run(app: Path, axe: Path | None = None, init_script: Path | None = None) -> None:
    from playwright.sync_api import sync_playwright

    app = app.resolve()
    settings = read_pwa((app / "marin.yml").read_bytes())
    require(settings is not None, "marin.yml has no pwa: block; nothing to test")
    if axe is None and (app / "tests/vendor/axe-core/axe.min.js").is_file():
        axe = app / "tests/vendor/axe-core/axe.min.js"
    if axe is None:
        print("SKIP: no axe-core given (--axe); messages not scanned", flush=True)
    mode = settings.offline
    prefix = f"/{settings.repo}/"
    worker_text = (app / marin_pwa.WORKER).read_text(encoding="utf-8")
    config = json.loads(worker_text[worker_text.index("const CONFIG = ") + 15:worker_text.index(";\nconst PREFIX")])
    pages = sorted(p.name for p in app.glob("*.html"))
    cache = f"{settings.repo}:{config['version']}"
    with serve(app, prefix) as base, sync_playwright() as pw:
        Handler.axe = axe.read_bytes() if axe is not None else None
        browser = pw.chromium.launch()
        context = browser.new_context(viewport={"width": 1280, "height": 900})
        context.set_default_timeout(20000)
        # The app's own script for every page, before the page's scripts: for example one that opens a password screen.
        if init_script is not None:
            context.add_init_script(path=str(init_script.resolve()))
        # Only this computer: outside sites (the live catalog, data) are not part of this test.
        context.route("**/*", lambda route: route.continue_() if route.request.url.startswith("http://127.0.0.1") else route.abort())
        page = context.new_page()
        errors: list[str] = []
        page.on("pageerror", lambda error: errors.append(str(error)))

        page.goto(base)
        controlled(page)
        if settings.install:
            href = page.get_attribute('link[rel="manifest"]', "href")
            require(href == base + marin_pwa.MANIFEST, f"The shell adds the manifest link at the app's folder: {href}")
            icons = page.evaluate("""async (href) => {
                const manifest = await (await fetch(href)).json();
                return Promise.all(manifest.icons.map(async (icon) => (await fetch(new URL(icon.src, href))).status));
            }""", href)
            require(icons and all(status == 200 for status in icons), f"Every icon in the manifest opens: {icons}")
            require(page.locator('link[rel="apple-touch-icon"]').count() == 1, "The shell adds the Apple touch icon")
        else:
            require(page.locator('link[rel="manifest"]').count() == 0, "install: false adds no manifest")

        # Every top-level page, online: what it loads must be in the saved list.
        for name in pages:
            page.goto(base + name)
            page.wait_for_load_state("networkidle")
        if mode != "none":
            listed = {("" if f == "./" else f) for f in config["files"]}
            skip = {marin_pwa.WORKER, marin_pwa.MANIFEST, "index.html", *marin_pwa.ICONS}
            loaded = {path for path in Handler.asked if path not in skip and path}
            if mode == "shell":
                loaded = {path for path in loaded if path.rsplit(".", 1)[-1].lower() not in marin_pwa.DATA_TYPES}
            missing = sorted(loaded - listed)
            require(not missing, f"A page loads files sw.js does not list (name them in the page or a script, then install the shell again): {missing}")
            saved = set(page.evaluate("async (name) => (await (await caches.open(name)).keys()).map((r) => decodeURIComponent(new URL(r.url).pathname))", cache))
            require({prefix + ("" if f == "./" else f) for f in config["files"]} <= saved, "Every listed file is saved")
        else:
            names = page.evaluate("caches.keys()")
            require(not [n for n in names if n.startswith(settings.repo + ":")], f"offline: none saves nothing: {names}")

        # Offline: the open page says so; every page still opens from the saved copy.
        page.goto(base)
        controlled(page)
        load_axe(page, base)
        disconnect(context, True)
        page.wait_for_function(SAYS, arg=OFFLINE[mode])
        check_messages(page, "offline")
        if mode != "none":
            for name in ["", *pages]:
                page.goto(base + name)
                page.wait_for_selector("main")
                page.wait_for_function(SAYS, arg=OFFLINE[mode])
        disconnect(context, False)
        page.wait_for_function(SAYS, arg="You're back online.")
        load_axe(page, base)
        check_messages(page, "back online")

        # A server error, then a connection too slow to wait for: the saved copy shows.
        if mode == "full":
            for switch, value, back in (("failing", True, False), ("delay", 7.0, 0.0)):
                setattr(Handler, switch, value)
                page.goto(base, timeout=60000)
                page.wait_for_selector("main", timeout=45000)
                setattr(Handler, switch, back)
            page.goto(base, wait_until="networkidle", timeout=60000)

        # A new version: old caches of this app go, another app's stay.
        page.evaluate("""async (repo) => {
            await caches.open(`${repo}:old`); await caches.open(`${repo}-v1`); await caches.open('another-app:1');
        }""", settings.repo)
        Handler.worker = worker_text.replace(f'"version": "{config["version"]}"', f'"version": "{config["version"]}-next"').encode()
        page.goto(base)
        controlled(page)
        page.evaluate("navigator.serviceWorker.getRegistration().then((r) => r.update())")
        page.wait_for_selector(f"{LINE} button:text-is('Update now')")
        require("A new version of this app is ready." in " ".join(line_text(page)), "The update is offered")
        load_axe(page, base)
        check_messages(page, "update")
        page.evaluate("window.marinPwaTestMark = 1; document.body.setAttribute('data-unsaved-work', '')")
        page.click(f"{LINE} button")
        page.wait_for_function("() => document.querySelector('.marinos-pwa').textContent.includes('Save your work first')")
        require(page.evaluate("window.marinPwaTestMark") == 1, "A page with unsaved work is not reloaded")
        page.evaluate("document.body.removeAttribute('data-unsaved-work')")
        page.locator(f"{LINE} button").focus()
        require(page.evaluate("document.activeElement.textContent") == "Update now", "Update now takes keyboard focus")
        page.keyboard.press("Enter")
        page.wait_for_function("() => window.marinPwaTestMark === undefined")
        controlled(page)
        names = page.evaluate("caches.keys()")
        require(f"{settings.repo}:old" not in names and f"{settings.repo}-v1" not in names, f"This app's old caches are removed: {names}")
        require("another-app:1" in names, f"Another app's cache is kept: {names}")
        own = [n for n in names if n.startswith(settings.repo + ":")]
        require(own == ([f"{cache}-next"] if mode != "none" else []), f"One cache, the new version's: {own}")
        require(not errors, "; ".join(errors))
        browser.close()
    print(f"Browser install, offline and updates (offline: {mode}): PASS", flush=True)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("app", type=Path, help="The app's folder")
    parser.add_argument("--axe", type=Path, help="axe.min.js, to scan the messages")
    parser.add_argument("--init-script", type=Path, help="a script run in every page before the page's own, such as one that opens a password screen")
    args = parser.parse_args()
    run(args.app, args.axe, args.init_script)


if __name__ == "__main__":
    main()
