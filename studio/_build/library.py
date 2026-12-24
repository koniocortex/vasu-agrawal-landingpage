"""The layout library: every section on one page, shown with real content."""
import __main__ as b

SHOW = [  # layout, project, scene number
    ("panel", "bharatsure", 0), ("split", "holly-health", 3), ("statement", "avistrat", 3), ("full", "coursera", 2),
    ("wall", "holly-health", 0), ("pin", "bharatsure", 1), ("board", "lesen-ai", 1), ("pair", "avistrat", 0),
    ("trio", "coursera", 1), ("mosaic", "holly-health", 2), ("slider", "bharatsure", 3), ("switcher", "coursera", 3),
    ("stack", "lesen-ai", 3), ("columns", "bharatsure", -2), ("list", "holly-health", -2), ("left", "bharatsure", -1), ("centre", "avistrat", -1),
]


def library():
    used = {l: [] for l in b.LAYOUTS}
    data = {p: b.load(p) for p in b.ORDER}
    for p, d in data.items():
        for s, _ in b.slots(d):
            if d["name"] not in used[s["layout"]]:
                used[s["layout"]].append(d["name"])
    links = "".join(f'<a href="{p}.html">{d["name"]}</a>' for p, d in data.items())
    index = "".join(f'<a href="#{l}">{b.LAYOUTS[l][0]}</a>' for l, _, _ in SHOW)
    out = f'''<section class="wrap lib-top">
  <h1 class="cs-title">Layout library</h1>
  <p class="lib-lead">Every section a case study can use. The same content can go into any layout that fits it.</p>
  <h2>Try layouts on a case study</h2><nav class="lib-links is-big">{links}</nav>
  <h2>Layouts</h2><nav class="lib-links">{index}</nav>
</section>'''
    for l, p, k in SHOW:
        name, what, needs = b.LAYOUTS[l]
        d = data[p]
        s = b.slots(d)[k][0]
        colours = " ".join(f"--{a}: {v};" for a, v in d["colours"].items())
        out += f'''
<section id="{l}" class="lib-item" style="{colours}">
  <div class="wrap lib-head"><h2>{name}</h2><p>{what}</p><dl><div><dt>Needs</dt><dd>{needs}</dd></div><div><dt>Used in</dt><dd>{", ".join(used[l]) or "Not used yet"}</dd></div><div><dt>Name to use</dt><dd><code>{l}</code></dd></div></dl></div>
  {b.render(p, s, l)}
</section>'''
    t = b.shell(data["bharatsure"], "bharatsure", "", '<meta name="robots" content="noindex"><link rel="stylesheet" href="preview.css">')
    a, z = t.index('<main id="main">') + 16, t.index("</main>")
    t = t[:a] + out + t[z:]
    t = t.replace("<title>Bharatsure — studio baagh</title>", "<title>Layout library — studio baagh</title>")
    (b.HERE / "index.html").write_text(t)
