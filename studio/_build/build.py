#!/usr/bin/env python3
"""studio baagh: case study builder.

Content lives in content/<project>.json. Each scene holds a title, text and
images, plus the name of the layout that shows them. Any layout that fits a
scene can show it, so swapping a section means changing one word.

  python3 studio/_build/build.py                 build every page, the previews and the library
  python3 studio/_build/build.py list            show every case study's layouts side by side
  python3 studio/_build/build.py set lesen-ai 2 pin      change one scene's layout, then build
  python3 studio/_build/build.py shuffle lesen-ai        pick a fresh mix, then build
  python3 studio/_build/build.py use lesen-ai "split,pin,full,slider,list,centre"

Preview (local only): http://localhost:8000/studio/_build/
Needs Pillow, to read image sizes. GitHub Pages does not publish this folder.
"""
import json, random, re, sys
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent
STUDIO = HERE.parent
ORDER = ["bharatsure", "lesen-ai", "holly-health", "coursera", "avistrat", "aamra", "budyii", "leegality", "deutsche-agrarfinanz", "skaya", "cumin-co", "foss-health"]

# kind of images: photo, screen (a flat interface), whole (never crop), cards
# (small interface cards), phones (phone screens), mixed (a phone, then cards),
# wall (six cards for the tilted wall)
SINGLE, SMALL = {"photo", "screen", "whole"}, {"cards", "phones", "mixed"}

# The Work page, row by row. big: a large tile then two small ones; right: two
# small ones then a large tile; two and three: equal tiles. Rows hold two or
# three columns. Every project in ORDER must appear once.
WORK = [
    ("big",   ["budyii", "aamra", "cumin-co"]),
    ("three", ["bharatsure", "holly-health", "foss-health"]),
    ("right", ["leegality", "deutsche-agrarfinanz", "skaya"]),
    ("three", ["lesen-ai", "avistrat", "coursera"]),
]

LAYOUTS = {
    "panel":     ("Panel", "A small label and a large thought, then one big image.", "1 image and text"),
    "split":     ("Split", "Text beside one image that runs off the edge of the window.", "1 image and text"),
    "statement": ("Statement", "One centred line, then one image. A turn in the story.", "1 image, little or no text"),
    "full":      ("Full width", "One image from edge to edge. The loudest moment on a page.", "1 photo"),
    "wall":      ("Tilted wall", "Six interface cards, tilted on the client's colour.", "6 cards"),
    "pin":       ("Pinned text", "The text stays while cards or screens scroll past.", "3 or 4 cards or phones, and text"),
    "board":     ("Board", "Cards or phones laid out together on the client's colour.", "3 or 4 cards or phones"),
    "pair":      ("Pair", "Two square images, edge to edge. Good for before and after.", "2 images"),
    "trio":      ("Trio", "Three images in columns, stepping down the page.", "3 images"),
    "mosaic":    ("Mosaic", "Three or four images in one uneven grid.", "3 or 4 images"),
    "slider":    ("Slider", "A row of images with arrows, drag and swipe.", "3 or more images"),
    "switcher":  ("Switcher", "A list of captions. Choosing one changes the image.", "2 to 5 images"),
    "stack":     ("Stack", "Large cards that pile up as you scroll.", "2 to 4 images"),
    "columns":   ("Numbers, columns", "Results side by side.", "2 or 3 results"),
    "list":      ("Numbers, list", "Results as large rows.", "2 to 4 results"),
    "left":      ("Quote, left", "Set large, with the tiger behind it.", "1 quote"),
    "centre":    ("Quote, centred", "Centred, with the tiger above it.", "1 quote"),
}
FULL_BLEED = {"full", "pair"}


def fits(scene):
    """Every layout that can show this scene, best first."""
    n, kind, text = len(scene["images"]), scene["kind"], bool(scene["text"])
    if kind == "wall":
        return ["wall"]
    if kind in SMALL:
        return (["pin"] if text else []) + ["board"]
    if n == 1:
        out = ["panel", "split"] if text else []
        return out + ["statement"] + (["full"] if kind == "photo" else [])
    out = ["switcher", "stack"]
    if n == 2:
        out.append("pair")
    if n == 3:
        out.append("trio")
    if n in (3, 4):
        out.append("mosaic")
    if n >= 3:
        out.append("slider")
    return out


def slots(d):
    """The swappable parts of a page: scenes, then numbers, then the quote."""
    out = [(s, fits(s)) for s in d["scenes"]] + ([(d["numbers"], ["columns", "list"])] if d.get("numbers") else [])
    return out + ([(d["quote"], ["left", "centre"])] if d.get("quote") else [])


# ---------- Pieces ----------

ARROW = '<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="{}"/></svg>'
LEFT, RIGHT = ARROW.format("M16.5 10h-13M9 4.5 3.5 10 9 15.5"), ARROW.format("M3.5 10h13M11 4.5l5.5 5.5-5.5 5.5")

plain = lambda t: re.sub(r"<[^>]+>", "", t)
paras = lambda ps: "".join(f"<p>{p}</p>" for p in ps)
wrap = lambda html: f'<div class="wrap">\n{html}\n</div>'


def size(p, f):
    return Image.open(STUDIO / "assets/cs" / p / f).size


def media(p, i, lazy=True):
    f, at = i["file"], f"../assets/cs/{p}/"
    style = f' style="object-position: {i["position"]}"' if i.get("position") else ""
    if f.endswith(".mp4"):
        poster = f[:-4] + "-poster.jpg"
        w, h = size(p, poster)
        return (f'<video src="{at}{f}" poster="{at}{poster}" width="{w}" height="{h}"{style} autoplay muted loop '
                f'playsinline preload="metadata" aria-label="{i["alt"]}"></video>')
    w, h = size(p, f)
    return f'<img src="{at}{f}" alt="{i["alt"]}" width="{w}" height="{h}"{style}' + (' loading="lazy" draggable="false">' if lazy else ">")


def figure(p, i, cls=""):
    cap = f'<figcaption>{i["caption"]}</figcaption>' if i.get("caption") else ""
    return f'<figure{f" class={chr(34)}{cls}{chr(34)}" if cls else ""}>{media(p, i)}{cap}</figure>'


def line(s):
    return f'<div class="cs-line" data-rise><h2>{plain(s["title"])}</h2><div>{paras(s["text"])}</div></div>'


def head(s):
    text = f'<div class="cs-text">{paras(s["text"])}</div>' if s["text"] else ""
    return f'<div class="cs-head cs-beat" data-rise><h2 class="cs-h2">{s["title"]}</h2>{text}</div>'


# ---------- Layouts ----------

def single(p, s, extra=""):
    i = s["images"][0]
    cls = {"screen": "is-tilt", "whole": "is-photo is-whole", "photo": "is-photo"}[s["kind"]]
    if s["kind"] == "screen":
        w, h = size(p, i["file"])
        cls += " is-landscape" if w / h > 1.6 else ""
    return f'<figure class="cs-panel {cls}" data-rise>{media(p, i)}</figure>'


def panel(p, s):
    return wrap(line(s) + "\n" + single(p, s))


def wall(p, s):
    m = [media(p, i) for i in s["images"]]
    cols = "".join(f"<div>{''.join(m[k:k + 2])}</div>" for k in (0, 2, 4))
    return wrap(line(s) + f'\n<figure class="cs-panel" data-rise><div class="cs-wall">{cols}</div></figure>')


def statement(p, s):
    text = f'<div class="cs-text cs-turn-text">{paras(s["text"])}</div>' if s["text"] else ""
    return wrap(f'<h2 class="cs-turn cs-beat" data-rise>{s["title"]}</h2>{text}\n{single(p, s)}')


def split(p, s):
    side = " is-flipped" if s.get("flip") else ""
    return wrap(f'''<div class="cs-split cs-beat{side}" data-rise>
  <div class="cs-split-text"><h2 class="cs-h2">{s["title"]}</h2><div class="cs-text">{paras(s["text"])}</div></div>
  <figure class="is-{s["kind"]}">{media(p, s["images"][0])}</figure>
</div>''')


def full(p, s):
    text = f'<div class="cs-text cs-turn-text">{paras(s["text"])}</div>' if s["text"] else ""
    return wrap(f'<h2 class="cs-turn cs-beat" data-rise>{s["title"]}</h2>{text}') + f'\n<figure class="cs-bleed" data-rise>{media(p, s["images"][0])}</figure>'


def pin(p, s):
    m, k = s["images"], 1 if s["kind"] == "mixed" else (len(s["images"]) + 1) // 2
    phone = ' class="is-phones"'
    col = lambda part, first: f'<div{phone if s["kind"] == "phones" or (s["kind"] == "mixed" and first) else ""}>{"".join(media(p, i) for i in part)}</div>'
    return wrap(f'''<div class="cs-pin">
  <div class="cs-pin-text"><h2 class="cs-h2">{s["title"]}</h2><div class="cs-text">{paras(s["text"])}</div></div>
  <div class="cs-pin-items">{col(m[:k], True)}{col(m[k:], False)}</div>
</div>''')


def board(p, s):
    return wrap(head(s) + f'\n<div class="cs-board is-{s["kind"]}" data-rise>{"".join(media(p, i) for i in s["images"])}</div>')


def pair(p, s):
    top = wrap(line(s) if s["text"] else head(s))
    return top + f'\n<div class="cs-pair is-after-text" data-rise>{"".join(figure(p, i) for i in s["images"])}</div>'


def trio(p, s):
    ratio = lambda f: (lambda w, h: w / h)(*size(p, f[:-4] + "-poster.jpg" if f.endswith(".mp4") else f))
    square = " is-square" if all(ratio(i["file"]) < 1.15 for i in s["images"]) else ""
    return wrap(head(s) + f'\n<div class="cs-trio{square}">{"".join(figure(p, i) for i in s["images"])}</div>'.replace("<figure>", "<figure data-rise>"))


def mosaic(p, s):
    n = len(s["images"])
    return wrap(head(s) + f'\n<div class="cs-mosaic is-{n}" data-rise>{"".join(figure(p, i) for i in s["images"])}</div>')


def slider(p, s):
    def item(i):
        w, h = size(p, i["file"][:-4] + "-poster.jpg" if i["file"].endswith(".mp4") else i["file"])
        return figure(p, i, "is-wide" if w / h > 1.2 else "is-square")
    label, n = plain(s["title"]), len(s["images"])
    text = wrap(f'<div class="cs-text cs-slider-text">{paras(s["text"])}</div>') if s["text"] else ""
    return f'''<section class="cs-slider" data-rise>
  <div class="wrap cs-slider-head"><h2>{label}</h2><div class="cs-nav"><span class="cs-count" aria-hidden="true">01 / {n:02d}</span><button type="button" data-dir="-1" aria-label="Previous image" disabled>{LEFT}</button><button type="button" data-dir="1" aria-label="Next image">{RIGHT}</button></div></div>{text}
  <div class="cs-track" tabindex="0" role="region" aria-label="{label}: image row">
    {"".join(item(i) for i in s["images"])}
  </div>
  <div class="wrap"><div class="cs-bar" aria-hidden="true"><i></i></div></div>
</section>'''


def switcher(p, s):
    on = lambda k: ' class="is-on"' if k == 0 else ""
    tabs = "".join(f'<button type="button"{on(k)} aria-pressed="{str(k == 0).lower()}">{i.get("caption", i["alt"])}</button>' for k, i in enumerate(s["images"]))
    pics = "".join(f"<figure{on(k)}>{media(p, i)}</figure>" for k, i in enumerate(s["images"]))
    text = f'<div class="cs-text">{paras(s["text"])}</div>' if s["text"] else ""
    return wrap(f'''<div class="cs-switcher cs-beat" data-rise>
  <div class="cs-switcher-side"><h2 class="cs-h2">{s["title"]}</h2>{text}<div class="cs-tabs">{tabs}</div></div>
  <div class="cs-stage">{pics}</div>
</div>''')


def stack(p, s):
    cards = "".join(f'<figure style="--i: {k}"><figcaption><span>{k + 1:02d}</span>{i.get("caption", i["alt"])}</figcaption>{media(p, i)}</figure>' for k, i in enumerate(s["images"]))
    return wrap(head(s) + f'\n<div class="cs-stack" style="--n: {len(s["images"])}">{cards}</div>')


def signs(figure):
    """Sets + and < smaller than the figure they belong to."""
    return re.sub(r"\+|&lt;", lambda m: f'<span class="cs-sign{" is-before" if m[0] != "+" else ""}">{m[0]}</span>', figure)


def numbers(p, s):
    cls = " is-list" if s["layout"] == "list" else (" is-two" if len(s["items"]) == 2 else "")
    cls += " is-calm" if s.get("calm") else ""  # short phrases instead of figures
    items = "".join(f"<div><dt>{b}</dt><dd>{signs(a)}</dd></div>" for a, b in s["items"])
    intro = f'<p class="cs-now-intro">{s["intro"]}</p>' if s.get("intro") else ""
    source = f'<p class="cs-now-source">{s["source"]}</p>' if s.get("source") else ""
    return wrap(f'<div class="cs-now cs-beat{cls}" data-rise><p class="cs-hook">{s["title"]}</p>{intro}<dl>{items}</dl>{source}</div>')


def quote(p, s):
    return f'''<figure class="cs-quote{" is-centre" if s["layout"] == "centre" else ""}">
  <div class="cs-quote-pic">{media(p, s["image"])}</div>
  <div class="wrap" data-rise>
    <blockquote>“{s["text"]}”</blockquote>
    <figcaption>{s["by"]}</figcaption>
  </div>
</figure>'''


RENDER = {k: globals().get(k) for k in LAYOUTS}
RENDER.update(columns=numbers, list=numbers, left=quote, centre=quote)


def render(p, slot, layout=None):
    return RENDER[layout or slot["layout"]](p, {**slot, "layout": layout or slot["layout"]})


# ---------- Pages ----------

def load(p):
    return json.loads((HERE / "content" / f"{p}.json").read_text())


def save(p, d):
    (HERE / "content" / f"{p}.json").write_text(json.dumps(d, ensure_ascii=False, indent=2) + "\n")


def story(d):
    s = d["story"]
    return wrap(f'<div class="cs-story" data-rise><h2 class="cs-hook">{s["title"]}</h2><div class="cs-cols"><div>{paras(s["left"])}</div><div>{paras(s["right"])}</div></div></div>')


def more(d):
    out = ""
    for k in d["more"]:
        o = load(k)
        w, h = Image.open(STUDIO / f"assets/work/{k}.jpg").size
        out += f'<a href="../{k}/"><span class="cs-thumb"><img src="../assets/work/{k}.jpg" alt="" width="{w}" height="{h}" loading="lazy"></span><h3>{o["name"]}</h3><p>{plain(o["title"])}</p></a>\n'
    return f'<section class="wrap cs-more">\n<h2 class="cs-h2">More work</h2>\n<div class="cs-more-grid">\n{out}</div>\n</section>'


def work():
    """The Work page: every case study in a bento grid."""
    placed = [p for _, ps in WORK for p in ps]
    if sorted(placed) != sorted(ORDER):
        sys.exit("WORK must list every project in ORDER exactly once. Check: " + ", ".join(set(placed) ^ set(ORDER)))
    rows = ""
    for kind, ps in WORK:
        large = {"big": 0, "right": 2}.get(kind)
        lazy = "" if kind == "big" else ' loading="lazy"'
        rows += f'<div class="w-row w-{kind}">\n'
        for k, p in enumerate(ps):
            d = load(p)
            w, h = Image.open(STUDIO / f"assets/work/{p}.jpg").size
            rows += (f'<a class="h-tile{" w-large" if k == large else ""}" href="../{p}/"><span class="h-pic"><img src="../assets/work/{p}.jpg" alt="" width="{w}" height="{h}"{lazy}></span>'
                     f'<span class="h-tile-name">{d["name"]}</span><span class="h-tile-line">{plain(d["title"])}</span></a>\n')
        rows += "</div>\n"
    (STUDIO / "work").mkdir(exist_ok=True)
    (STUDIO / "work/index.html").write_text((HERE / "work.template.html").read_text().replace("{{rows}}", rows))


def shell(d, p, body, preview=""):
    t = (HERE / "template.html").read_text()
    put = {
        "name": d["name"], "description": d["description"], "title": d["title"],
        "colours": " ".join(f"--{k}: {v};" for k, v in d["colours"].items()),
        "facts": "".join(f"<div><dt>{a}</dt><dd>{b}</dd></div>" for a, b in d["facts"]),
        "hero": media(p, d["hero"], lazy=False), "body": body, "preview": preview,
    }
    for k, v in put.items():
        t = t.replace("{{" + k + "}}", v)
    return t


def check(p, d):
    ls = [s["layout"] for s in d["scenes"]]
    for k, (s, ok) in enumerate(slots(d)):
        if s["layout"] not in ok:
            sys.exit(f'{p}: scene {k + 1} cannot use "{s["layout"]}". It fits: {", ".join(ok)}')
    for a, b in zip(ls, ls[1:]):
        if a == b:
            print(f"  note: {p} uses {a} twice in a row")
        if a in FULL_BLEED and b in FULL_BLEED:
            print(f"  note: {p} has two edge-to-edge images in a row")


def build():
    from library import library
    for p in ORDER:
        d = load(p)
        check(p, d)
        out = [story(d)] + [f"<!-- {LAYOUTS[s['layout']][0]} -->\n{render(p, s)}" for s, _ in slots(d)] + [more(d)]
        (STUDIO / p).mkdir(exist_ok=True)
        (STUDIO / p / "index.html").write_text(shell(d, p, "\n\n".join(out)))
        # preview: every layout that fits, ready to swap in the browser
        opts = [story(d)]
        for k, (s, ok) in enumerate(slots(d)):
            name = plain(s.get("title") or "Quote")
            t = "".join(f'<template data-layout="{l}" data-name="{LAYOUTS[l][0]}">{render(p, s, l)}</template>' for l in ok)
            opts.append(f'<div data-slot="{k}" data-default="{s["layout"]}" data-title="{name}">{t}</div>')
        tool = f'<meta name="robots" content="noindex"><link rel="stylesheet" href="preview.css"><script>window.PROJECT = "{p}"</script><script src="preview.js" defer></script>\n  '
        (HERE / f"{p}.html").write_text(shell(d, p, "\n\n".join(opts + [more(d)]), tool))
    work()
    library()
    print("Built", ", ".join(ORDER))


def table():
    for p in ORDER:
        print(f"{p:13}", " · ".join(s["layout"] for s, _ in slots(load(p))))


def shuffle(p):
    """Favour layouts the other case studies use least, and never repeat one in a row."""
    d, used = load(p), {}
    for o in ORDER:
        if o != p:
            for s, _ in slots(load(o)):
                used[s["layout"]] = used.get(s["layout"], 0) + 1
    last, here = None, set()
    for s, ok in slots(d):
        def cost(l):
            clash = l == last or (l in FULL_BLEED and last in FULL_BLEED)
            return used.get(l, 0) + random.random() * 2 + 9 * clash + 3 * (l in here) + (l == s["layout"])
        s["layout"] = last = min(ok, key=cost)
        here.add(last)
    save(p, d)


if __name__ == "__main__":
    a = sys.argv[1:]
    sys.path.insert(0, str(HERE))
    if a[:1] == ["list"]:
        table()
        sys.exit()
    if len(a) > 1 and a[1] not in ORDER:
        sys.exit("Unknown project. Choose from: " + ", ".join(ORDER))
    if a[:1] == ["shuffle"]:
        shuffle(a[1])
    elif a[:1] in (["set"], ["use"]):
        d = load(a[1])
        sl = [s for s, _ in slots(d)]
        picks = [(int(a[2]) - 1, a[3])] if a[0] == "set" else list(enumerate(a[2].split(",")))
        for k, l in picks:
            if l.strip() not in LAYOUTS:
                sys.exit(f"No layout called {l}")
            sl[k]["layout"] = l.strip()
        check(a[1], d)
        save(a[1], d)
    build()
    table()
