#!/usr/bin/env python3
"""GTA 6 Beute-Atlas – Build-Programm für die iPhone-App (PWA).

Holt die aktuellen Daten der Open GTA 6 Map (CC BY 4.0, github.com/fbritoferreira/gta6),
filtert sie auf Beute & Sammelobjekte, vereinfacht die Küstenlinie und schreibt alles nach data/.

    python3 build.py                 # Daten frisch von GitHub laden und data/ bauen
    python3 build.py --src ../gta6   # stattdessen einen lokalen Klon des Repos nutzen
    python3 build.py --serve         # danach lokalen Server starten (iPhone im selben WLAN)
    python3 build.py --icons         # App-Icons neu zeichnen (braucht Pillow)

Nur Python-Standardbibliothek (Pillow nur für --icons).
"""
import argparse, datetime, http.server, json, math, os, re, socket, socketserver, sys, urllib.request

ROOT = os.path.dirname(os.path.abspath(__file__))
RAW = "https://raw.githubusercontent.com/fbritoferreira/gta6/main/public/data/"
KINDS = {"weapon", "safe", "bank", "store", "payday", "towatm", "treasure", "gang", "card", "smash", "fence",
         "package", "flamingo", "waink", "magazine", "meteorite", "underwater", "bottle", "bookswap", "mural", "kenton", "playlist"}


def load(name, src):
    if src:
        with open(os.path.join(src, "public", "data", name), encoding="utf-8") as f:
            return json.load(f)
    print(f"  lade {name} …", flush=True)
    req = urllib.request.Request(RAW + name, headers={"User-Agent": "gta6-beute-atlas-build"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read().decode("utf-8"))


def slim(loc):
    """Nur die Felder, die die App braucht, mit kurzen Schlüsseln."""
    rec = {"id": loc["id"], "k": loc["kind"], "x": round(loc["x"], 1), "y": round(loc["y"], 1), "n": loc.get("name") or "",
           "t": loc.get("type") or "", "d": (loc.get("description") or "")[:280], "a": loc.get("area") or ""}
    return {k: v for k, v in rec.items() if v != ""}


def simplify(ring, tol):
    """Douglas-Peucker auf einem Polygonring (Karteneinheiten)."""
    if len(ring) < 8:
        return ring
    keep = [False] * len(ring)
    keep[0] = keep[-1] = True
    stack = [(0, len(ring) - 1)]
    while stack:
        a, b = stack.pop()
        (x1, y1), (x2, y2) = ring[a], ring[b]
        dx, dy = x2 - x1, y2 - y1
        norm = math.hypot(dx, dy)
        best, idx = 0.0, None
        for i in range(a + 1, b):
            x0, y0 = ring[i]
            # closed rings start and end on the same point: fall back to point distance
            d = abs(dy * x0 - dx * y0 + x2 * y1 - y2 * x1) / norm if norm > 1e-6 else math.hypot(x0 - x1, y0 - y1)
            if d > best:
                best, idx = d, i
        if idx is not None and best > tol:
            keep[idx] = True
            stack += [(a, idx), (idx, b)]
    return [p for p, k in zip(ring, keep) if k]


def area(ring):
    return abs(sum(x1 * y2 - x2 * y1 for (x1, y1), (x2, y2) in zip(ring, ring[1:] + ring[:1]))) / 2


def build(src):
    os.makedirs(os.path.join(ROOT, "data"), exist_ok=True)
    locs = load("locations.json", src)
    loot = [slim(l) for l in locs if l.get("kind") in KINDS and "x" in l and "y" in l]
    land = load("land.json", src)
    polys = []
    for poly in land:
        outer = poly[0]
        if area(outer) < 0.6:          # winzige Felsen weglassen
            continue
        rings = [[[round(x, 1), round(y, 1)] for x, y in simplify(r, 0.35)] for r in poly if len(r) >= 3]
        polys.append([r for r in rings if len(r) >= 3])
    changed = write("data/loot.json", loot) | write("data/land.json", polys)
    if not changed:
        print("Keine neuen Kartendaten.")
        return
    stand = datetime.date.today().isoformat()
    write("data/meta.json", {"stand": stand, "orte": len(loot), "quelle": "Open GTA 6 Map", "lizenz": "CC BY 4.0",
                             "link": "https://github.com/fbritoferreira/gta6"})
    sw = os.path.join(ROOT, "sw.js")
    if os.path.exists(sw):
        txt = open(sw, encoding="utf-8").read()
        txt = re.sub(r'const VERSION = "[^"]*";', f'const VERSION = "{datetime.datetime.now().strftime("%Y-%m-%d-%H%M")}";', txt, count=1)
        open(sw, "w", encoding="utf-8").write(txt)
    print(f"Fertig: {len(loot)} Orte, {len(polys)} Landflächen, Stand {stand}")


def write(rel, obj):
    """Schreibt JSON; gibt True zurück, wenn sich der Inhalt geändert hat."""
    path = os.path.join(ROOT, rel)
    new = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
    old = open(path, encoding="utf-8").read() if os.path.exists(path) else None
    if new != old:
        with open(path, "w", encoding="utf-8") as f:
            f.write(new)
    print(f"  {rel}: {len(new.encode()) // 1024} KB{'' if new != old else ' (unverändert)'}")
    return new != old


def icons():
    from PIL import Image, ImageDraw
    for size, name in [(512, "icon-512.png"), (192, "icon-192.png"), (180, "apple-touch-icon.png")]:
        s = size
        im = Image.new("RGB", (s, s), "#120d24")
        d = ImageDraw.Draw(im)
        hz = int(s * .66)
        d.rectangle([0, 0, s, int(hz * .55)], fill="#7b2ff7")
        d.rectangle([0, int(hz * .55), s, hz], fill="#ff4fa3")
        r = int(s * .3)
        sun = Image.new("L", (s, s), 0)
        ImageDraw.Draw(sun).pieslice([s // 2 - r, hz - r, s // 2 + r, hz + r], 180, 360, fill=255)
        im.paste("#ff9a3c", (0, 0), sun)
        for k, t in [(.5, .028), (.3, .04), (.12, .055)]:
            y = hz - int(r * k)
            d.rectangle([s // 2 - r, y, s // 2 + r, y + int(s * t)], fill="#ff4fa3" if y > int(hz * .55) else "#7b2ff7")
        d.rectangle([0, hz, s, s], fill="#2de2e6")
        for dy, w in [(.07, .5), (.15, .34), (.23, .18)]:
            y = hz + int(s * dy)
            d.rectangle([s // 2 - int(s * w / 2), y, s // 2 + int(s * w / 2), y + max(2, s // 64)], fill="#120d24")
        im.save(os.path.join(ROOT, "icons", name))
        print("  icons/" + name)


def serve(port=8000):
    os.chdir(ROOT)
    try:
        ip = socket.gethostbyname(socket.gethostname())
    except OSError:
        ip = "localhost"
    print(f"\nServer läuft: http://localhost:{port}  ·  im WLAN: http://{ip}:{port}\n"
          "Hinweis: Installieren als App klappt am iPhone nur über HTTPS (z. B. GitHub Pages).")
    with socketserver.TCPServer(("", port), http.server.SimpleHTTPRequestHandler) as httpd:
        httpd.serve_forever()


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--src", help="Pfad zu einem lokalen Klon von fbritoferreira/gta6")
    ap.add_argument("--serve", action="store_true", help="nach dem Bauen lokalen Server starten")
    ap.add_argument("--icons", action="store_true", help="App-Icons neu zeichnen (Pillow)")
    ap.add_argument("--no-data", action="store_true", help="Daten nicht neu laden")
    a = ap.parse_args()
    if not a.no_data:
        build(a.src)
    if a.icons:
        icons()
    if a.serve:
        serve()
