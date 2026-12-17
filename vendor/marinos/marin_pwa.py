#!/usr/bin/env python3
"""Install, offline use and updates for an app: the files install.py writes from marin.yml pwa: and audit-pwa.py checks.

    manifest.webmanifest   name, colors, icons; makes the app installable (pwa.install)
    sw.js                  the shared worker (pwa-worker.js) with this app's settings and file list
    pwa/*.png              icons drawn from the app's catalog icon (catalog-entry.json)

Plain Python only: the icons are drawn and written as PNG here, so no image library is needed. This file ships in
vendor/marinos/ beside audit-pwa.py, which imports it.
"""
from __future__ import annotations

from html.parser import HTMLParser
import hashlib
import json
import math
import re
import struct
import xml.etree.ElementTree as ET
import zlib
from pathlib import Path, PurePosixPath

from marin_errors import AssetError, require
from marin_manifest import PwaSettings

MANIFEST = "manifest.webmanifest"
WORKER = "sw.js"
WORKER_TEMPLATE = "pwa-worker.js"
CATALOG_ENTRY = "catalog-entry.json"
# The first line of every sw.js install.py writes. install.py never overwrites an sw.js without it (an app's own worker).
GENERATED_MARK = "// Marin App Shell "
# Marin UI --marin-blue; tests/test_pwa.py checks it still is.
BRAND_COLOR = "#0777cf"
ON_BRAND = "#ffffff"
BACKGROUND = "#ffffff"
# size, purpose, share of the icon the art fills. A maskable icon keeps its art inside the middle 80% circle.
ICONS = {
    "pwa/icon-192.png": (192, "any", 0.625),
    "pwa/icon-512.png": (512, "any", 0.625),
    "pwa/icon-maskable-512.png": (512, "maskable", 0.5),
    "pwa/apple-touch-icon.png": (180, "apple", 0.625),
}
# Data: with offline: shell these need a connection and are never saved.
DATA_TYPES = ("json", "csv", "tsv", "xml", "geojson", "yml", "yaml", "txt", "pdf")
# Files a page's code or styles can load, also from "./" or "../" (a module's imports). Anything else named in a script is ignored.
LOADABLE = re.compile(r"(?<![\w./-])((?:\.\.?/)*[A-Za-z0-9_][\w./,-]*\.(?:js|css|json|csv|tsv|xml|geojson|yml|yaml|svg|png|jpe?g|gif|webp|ico|woff2?|ttf|txt|pdf|html))(?![\w])")
CSS_URL = re.compile(r"url\(\s*['\"]?([^'\")]+)['\"]?\s*\)")
SKIP_DIRS = {".git", "node_modules", "tests", "scripts", "docs", "plans", ".github"}


def pwa_paths(settings: PwaSettings | None) -> list[str]:
    """Every path install.py writes for these settings."""
    if settings is None:
        return []
    return [WORKER, *([MANIFEST, *ICONS] if settings.install else [])]


# ---- the file list --------------------------------------------------------------------------------------------------

class _Loads(HTMLParser):
    RELS = {"stylesheet", "icon", "preload", "modulepreload", "apple-touch-icon"}

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.found: list[str] = []

    def handle_starttag(self, tag, attrs):
        attr = dict(attrs)
        if tag == "script" and attr.get("src"):
            self.found.append(attr["src"])
        elif tag == "link" and attr.get("href") and self.RELS & set((attr.get("rel") or "").lower().split()):
            self.found.append(attr["href"])
        elif tag in ("img", "source") and attr.get("src"):
            self.found.append(attr["src"])


def _local(reference: str, folder: PurePosixPath) -> str | None:
    """An app path for a reference made from `folder`, or None for another site, a data: link or a path outside the app."""
    reference = reference.strip().split("#")[0].split("?")[0]
    if not reference or re.match(r"^(?:[a-z][a-z0-9+.-]*:|//|/)", reference, re.I):
        return None
    parts: list[str] = []
    for part in (folder / reference).parts:
        if part == "..":
            if not parts:
                return None
            parts.pop()
        elif part not in (".", ""):
            parts.append(part)
    return "/".join(parts) or None


def file_list(app: Path, mode: str, incoming: dict[str, Path] | None = None) -> list[str]:
    """What the app's pages load, from its own files: its top-level pages, what they link, and what their styles and
    scripts name. A script's names count when the file is there (from the app's root or the script's folder), so a list
    cannot fall behind the pages. `incoming` is what an install is about to write (an app path, file or folder, and where
    it comes from), read in place of the app's copy."""
    def path_of(relative: str) -> Path:
        for target, source in (incoming or {}).items():
            if relative == target:
                return source
            if relative.startswith(target + "/") and source.is_dir():
                return source / relative.removeprefix(target + "/")
        return app / relative

    def exists(relative: str) -> bool:
        # The files written here are left out, so writing them never changes the list.
        if relative in (WORKER, MANIFEST, *ICONS) or relative.split("/")[0] in SKIP_DIRS:
            return False
        path = path_of(relative)
        return path.is_file() and not path.is_symlink()

    pages = sorted(p.name for p in app.glob("*.html") if p.is_file())
    require("index.html" in pages, "The app has no index.html")
    found: set[str] = set(pages) - {"index.html"}
    queue: list[str] = []
    for page in pages:
        parser = _Loads()
        parser.feed(path_of(page).read_text(encoding="utf-8", errors="replace"))
        for reference in parser.found:
            relative = _local(reference, PurePosixPath("."))
            if relative and exists(relative):
                queue.append(relative)
    while queue:
        relative = queue.pop()
        if relative in found:
            continue
        found.add(relative)
        folder = PurePosixPath(relative).parent
        if relative.endswith(".css"):
            for reference in CSS_URL.findall(path_of(relative).read_text(encoding="utf-8", errors="replace")):
                target = _local(reference, folder)
                if target and exists(target):
                    queue.append(target)
        elif relative.endswith(".js"):
            for reference in LOADABLE.findall(path_of(relative).read_text(encoding="utf-8", errors="replace")):
                for base in (PurePosixPath("."), folder):
                    target = _local(reference, base)
                    if target and exists(target):
                        queue.append(target)
    if mode == "shell":
        found = {f for f in found if f.rsplit(".", 1)[-1].lower() not in DATA_TYPES}
    return ["./", *sorted(found)]


# ---- the files ------------------------------------------------------------------------------------------------------

def worker(settings: PwaSettings, template: str, shell_version: str, files: list[str]) -> bytes:
    require(template.startswith(GENERATED_MARK), f"{WORKER_TEMPLATE} does not start with the generated-file line")
    require(template.count("__MARIN_PWA__") == 1, f"{WORKER_TEMPLATE} needs one __MARIN_PWA__ slot")
    listed = files if settings.offline != "none" else []
    fingerprint = hashlib.sha256(json.dumps([settings.offline, listed]).encode()).hexdigest()[:12]
    config = {"repo": settings.repo, "version": f"{shell_version}-{fingerprint}", "mode": settings.offline,
              "dataTypes": list(DATA_TYPES), "files": listed}
    return template.replace("__MARIN_PWA__", json.dumps(config, indent=2)).encode()


def web_manifest(settings: PwaSettings) -> bytes:
    data = {
        "id": "./", "name": settings.name, "short_name": settings.short_name,
        **({"description": settings.description} if settings.description else {}),
        "start_url": "./", "scope": "./", "display": "standalone",
        "background_color": BACKGROUND, "theme_color": BRAND_COLOR,
        "icons": [{"src": path, "sizes": f"{size}x{size}", "type": "image/png",
                   **({"purpose": purpose} if purpose == "maskable" else {})}
                  for path, (size, purpose, _) in ICONS.items() if purpose != "apple"],
    }
    return (json.dumps(data, indent=2, ensure_ascii=False) + "\n").encode()


def catalog_icon(app: Path) -> dict:
    path = app / CATALOG_ENTRY
    require(path.is_file(), f"pwa: needs {CATALOG_ENTRY} with the app's catalog icon, to draw the home-screen icon")
    try:
        icon = json.loads(path.read_text(encoding="utf-8")).get("icon") or {}
    except ValueError as exc:
        raise AssetError(f"{CATALOG_ENTRY} is not JSON") from exc
    require(isinstance(icon.get("viewBox"), str) and isinstance(icon.get("markup"), str),
            f"{CATALOG_ENTRY} needs icon.viewBox and icon.markup")
    return icon


def generate(app: Path, settings: PwaSettings, template: str, shell_version: str,
             incoming: dict[str, Path] | None = None) -> dict[str, bytes]:
    """Every file pwa: asks for, by its path in the app."""
    files = {WORKER: worker(settings, template, shell_version, file_list(app, settings.offline, incoming))}
    if settings.install:
        files[MANIFEST] = web_manifest(settings)
        icon = catalog_icon(app)
        for path, (size, purpose, share) in ICONS.items():
            files[path] = png(draw_icon(icon, size, share), size)
    return files


# ---- drawing the icon -----------------------------------------------------------------------------------------------

Point = tuple[float, float]


def _numbers(text: str) -> list[float]:
    return [float(n) for n in re.findall(r"[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?", text or "")]


def _arc(start: Point, rx: float, ry: float, angle: float, large: bool, sweep: bool, end: Point) -> list[Point]:
    """An SVG arc as points (SVG 1.1, appendix F.6)."""
    (x1, y1), (x2, y2) = start, end
    if rx == 0 or ry == 0 or start == end:
        return [end]
    rx, ry = abs(rx), abs(ry)
    phi = math.radians(angle)
    cos, sin = math.cos(phi), math.sin(phi)
    dx, dy = (x1 - x2) / 2, (y1 - y2) / 2
    x1p, y1p = cos * dx + sin * dy, -sin * dx + cos * dy
    scale = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry)
    if scale > 1:
        rx, ry = rx * math.sqrt(scale), ry * math.sqrt(scale)
    top = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p
    bottom = rx * rx * y1p * y1p + ry * ry * x1p * x1p
    factor = math.sqrt(max(0.0, top / bottom)) * (-1 if large == sweep else 1)
    cxp, cyp = factor * rx * y1p / ry, -factor * ry * x1p / rx
    cx, cy = cos * cxp - sin * cyp + (x1 + x2) / 2, sin * cxp + cos * cyp + (y1 + y2) / 2
    def heading(ux, uy, vx, vy):
        return math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)
    theta = heading(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry)
    delta = heading((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry)
    if not sweep and delta > 0:
        delta -= 2 * math.pi
    elif sweep and delta < 0:
        delta += 2 * math.pi
    steps = max(4, int(abs(delta) / (math.pi / 32)) + 1)
    points = []
    for i in range(1, steps + 1):
        t = theta + delta * i / steps
        x, y = rx * math.cos(t), ry * math.sin(t)
        points.append((cos * x - sin * y + cx, sin * x + cos * y + cy))
    points[-1] = end
    return points


def _bezier(points: list[Point], steps: int = 24) -> list[Point]:
    out = []
    for i in range(1, steps + 1):
        t = i / steps
        level = points
        while len(level) > 1:
            level = [(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) for a, b in zip(level, level[1:])]
        out.append(level[0])
    return out


def path_lines(d: str) -> list[list[Point]]:
    """An SVG path's outline as lines: every command, upper and lower case."""
    number = r"[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?"
    gap = r"[\s,]*"
    # An arc's two flags are one digit each and may touch ("a1 1 0 011 1").
    arc = re.compile(gap + gap.join([f"({number})"] * 3 + ["([01])"] * 2 + [f"({number})"] * 2))
    tokens: list[str] = []
    for letter, args in re.findall(r"([MmLlHhVvCcSsQqTtAaZz])([^MmLlHhVvCcSsQqTtAaZz]*)", d):
        tokens.append(letter)
        if letter in "Aa":
            at = 0
            while args[at:].strip(" \t\n,"):
                match = arc.match(args, at)
                require(match is not None, f"Icon path has an arc it cannot read: {d[:40]}")
                tokens.extend(match.groups())
                at = match.end()
        else:
            tokens.extend(re.findall(number, args))
    lines: list[list[Point]] = []
    current: list[Point] = []
    x = y = 0.0
    start = (0.0, 0.0)
    control: Point | None = None
    command = ""
    i = 0
    def take(n: int) -> list[float]:
        nonlocal i
        values = [float(v) for v in tokens[i:i + n]]
        require(len(values) == n and all(not re.match(r"[A-Za-z]", t) for t in tokens[i:i + n]),
                f"Icon path has a command with too few numbers: {d[:40]}")
        i += n
        return values
    while i < len(tokens):
        if re.match(r"[A-Za-z]", tokens[i]):
            command = tokens[i]
            i += 1
        require(command != "", "Icon path must start with a command")
        rel = command.islower()
        kind = command.upper()
        last_control = control
        control = None
        if kind == "Z":
            if current:
                current.append(start)
            x, y = start
            current = []
            lines.append(current)
            current.append(start)
            continue
        if kind == "M":
            nx, ny = take(2)
            x, y = (x + nx, y + ny) if rel else (nx, ny)
            start = (x, y)
            current = [(x, y)]
            lines.append(current)
            command = "l" if rel else "L"
            continue
        if not current:
            current = [(x, y)]
            lines.append(current)
        if kind == "L":
            nx, ny = take(2)
            x, y = (x + nx, y + ny) if rel else (nx, ny)
            current.append((x, y))
        elif kind == "H":
            (nx,) = take(1)
            x = x + nx if rel else nx
            current.append((x, y))
        elif kind == "V":
            (ny,) = take(1)
            y = y + ny if rel else ny
            current.append((x, y))
        elif kind in "CS":
            if kind == "C":
                c1x, c1y, c2x, c2y, ex, ey = take(6)
                if rel:
                    c1x, c1y, c2x, c2y, ex, ey = c1x + x, c1y + y, c2x + x, c2y + y, ex + x, ey + y
            else:
                c2x, c2y, ex, ey = take(4)
                if rel:
                    c2x, c2y, ex, ey = c2x + x, c2y + y, ex + x, ey + y
                c1x, c1y = (2 * x - last_control[0], 2 * y - last_control[1]) if last_control and last_control[2] == "C" else (x, y)
            current.extend(_bezier([(x, y), (c1x, c1y), (c2x, c2y), (ex, ey)]))
            control = (c2x, c2y, "C")
            x, y = ex, ey
        elif kind in "QT":
            if kind == "Q":
                qx, qy, ex, ey = take(4)
                if rel:
                    qx, qy, ex, ey = qx + x, qy + y, ex + x, ey + y
            else:
                ex, ey = take(2)
                if rel:
                    ex, ey = ex + x, ey + y
                qx, qy = (2 * x - last_control[0], 2 * y - last_control[1]) if last_control and last_control[2] == "Q" else (x, y)
            current.extend(_bezier([(x, y), (qx, qy), (ex, ey)]))
            control = (qx, qy, "Q")
            x, y = ex, ey
        elif kind == "A":
            rx, ry, angle, large, sweep, ex, ey = take(7)
            if rel:
                ex, ey = ex + x, ey + y
            current.extend(_arc((x, y), rx, ry, angle, bool(large), bool(sweep), (ex, ey)))
            x, y = ex, ey
    return [line for line in lines if len(line) > 1]


def _ellipse(cx: float, cy: float, rx: float, ry: float) -> list[Point]:
    steps = 96
    return [(cx + rx * math.cos(2 * math.pi * i / steps), cy + ry * math.sin(2 * math.pi * i / steps)) for i in range(steps + 1)]


def shape_lines(element: ET.Element) -> list[list[Point]]:
    tag = element.tag.split("}")[-1]
    get = lambda name, default=0.0: float(_numbers(element.get(name, ""))[0]) if _numbers(element.get(name, "")) else default
    if tag == "path":
        return path_lines(element.get("d", ""))
    if tag == "circle":
        return [_ellipse(get("cx"), get("cy"), get("r"), get("r"))]
    if tag == "ellipse":
        return [_ellipse(get("cx"), get("cy"), get("rx"), get("ry"))]
    if tag == "line":
        return [[(get("x1"), get("y1")), (get("x2"), get("y2"))]]
    if tag in ("polyline", "polygon"):
        numbers = _numbers(element.get("points", ""))
        points = list(zip(numbers[::2], numbers[1::2]))
        return [points + (points[:1] if tag == "polygon" else [])]
    if tag == "rect":
        x, y, w, h = get("x"), get("y"), get("width"), get("height")
        rx = get("rx", -1)
        ry = get("ry", -1)
        rx, ry = (ry if rx < 0 else rx), (rx if ry < 0 else ry)
        rx, ry = min(max(rx, 0), w / 2), min(max(ry, 0), h / 2)
        if not rx or not ry:
            return [[(x, y), (x + w, y), (x + w, y + h), (x, y + h), (x, y)]]
        d = (f"M{x + rx},{y}H{x + w - rx}A{rx},{ry} 0 0 1 {x + w},{y + ry}V{y + h - ry}"
             f"A{rx},{ry} 0 0 1 {x + w - rx},{y + h}H{x + rx}A{rx},{ry} 0 0 1 {x},{y + h - ry}"
             f"V{y + ry}A{rx},{ry} 0 0 1 {x + rx},{y}Z")
        return path_lines(d)
    return []


def draw_icon(icon: dict, size: int, share: float) -> list[bytearray]:
    """The catalog icon in white lines on the brand color, as rows of coverage (0-255), with the art centered and
    filling `share` of the side. Round caps and joins, like the shell draws it (stroke 2 in 24, 4 in 48)."""
    box = _numbers(icon["viewBox"])
    require(len(box) == 4 and box[2] > 0 and box[3] > 0, "Catalog icon viewBox must be four numbers")
    try:
        root = ET.fromstring(f'<svg xmlns="http://www.w3.org/2000/svg">{icon["markup"]}</svg>')
    except ET.ParseError as exc:
        raise AssetError("Catalog icon markup is not valid SVG") from exc
    stroke = 4.0 if box[2] == 48 and box[3] == 48 else 2.0
    scale = size * share / max(box[2], box[3])
    offset_x = (size - box[2] * scale) / 2 - box[0] * scale
    offset_y = (size - box[3] * scale) / 2 - box[1] * scale
    radius = stroke * scale / 2
    rows = [bytearray(size) for _ in range(size)]
    segments: list[tuple[float, float, float, float]] = []
    for element in root.iter():
        if element is root:
            continue
        for line in shape_lines(element):
            points = [(px * scale + offset_x, py * scale + offset_y) for px, py in line]
            segments.extend((a[0], a[1], b[0], b[1]) for a, b in zip(points, points[1:]))
    require(segments, "Catalog icon has nothing to draw")
    for ax, ay, bx, by in segments:
        dx, dy = bx - ax, by - ay
        length = dx * dx + dy * dy
        left = max(0, int(min(ax, bx) - radius - 1))
        right = min(size - 1, int(max(ax, bx) + radius + 1))
        top = max(0, int(min(ay, by) - radius - 1))
        bottom = min(size - 1, int(max(ay, by) + radius + 1))
        for py in range(top, bottom + 1):
            cy = py + 0.5
            row = rows[py]
            for px in range(left, right + 1):
                cx = px + 0.5
                t = ((cx - ax) * dx + (cy - ay) * dy) / length if length else 0.0
                t = 0.0 if t < 0 else 1.0 if t > 1 else t
                ex, ey = cx - (ax + t * dx), cy - (ay + t * dy)
                cover = radius + 0.5 - math.sqrt(ex * ex + ey * ey)
                if cover > 0:
                    value = 255 if cover >= 1 else int(cover * 255 + 0.5)
                    if value > row[px]:
                        row[px] = value
    return rows


def _rgb(color: str) -> tuple[int, int, int]:
    return tuple(int(color[i:i + 2], 16) for i in (1, 3, 5))


def png(rows: list[bytearray], size: int) -> bytes:
    """Coverage rows as an RGB PNG: the brand color, mixed toward white by coverage."""
    back, fore = _rgb(BRAND_COLOR), _rgb(ON_BRAND)
    mix = [bytes(round(b + (f - b) * v / 255) for b, f in zip(back, fore)) for v in range(256)]
    raw = b"".join(b"\x00" + b"".join(mix[v] for v in row) for row in rows)
    def chunk(kind: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b""))


def read_png(data: bytes) -> tuple[int, int, bytes]:
    """Width, height and RGB pixels of a PNG this file wrote (8-bit RGB, no filters). Anything else is refused."""
    require(data.startswith(b"\x89PNG\r\n\x1a\n"), "Not a PNG")
    at, idat, header = 8, b"", None
    while at < len(data):
        length, kind = struct.unpack(">I4s", data[at:at + 8])
        body = data[at + 8:at + 8 + length]
        if kind == b"IHDR":
            header = struct.unpack(">IIBBBBB", body)
        elif kind == b"IDAT":
            idat += body
        at += 12 + length
    require(header is not None and header[2:] == (8, 2, 0, 0, 0), "PNG is not one install.py wrote")
    width, height = header[0], header[1]
    raw = zlib.decompress(idat)
    stride = width * 3 + 1
    require(len(raw) == stride * height and all(raw[r * stride] == 0 for r in range(height)), "PNG is not one install.py wrote")
    return width, height, b"".join(raw[r * stride + 1:(r + 1) * stride] for r in range(height))


def same_icon(actual: bytes, expected: bytes) -> bool:
    """Two icons match when every pixel is within 2 of the other: drawing uses floating point, which may round a
    pixel's edge differently on another computer."""
    try:
        a, b = read_png(actual), read_png(expected)
    except (AssetError, zlib.error, struct.error):
        return False
    return a[:2] == b[:2] and all(abs(x - y) <= 2 for x, y in zip(a[2], b[2]))
