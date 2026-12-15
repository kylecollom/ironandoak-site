#!/usr/bin/env python3
"""Builds the Iron & Oak Barber Co. demo site (a fictional barbershop; Amplify portfolio piece
that shows off the online booking add-on).

src/<page>.html holds each page's main content. First line:
<!-- title: ... | desc: ... -->

Placeholders in src: {{icon:name}}, {{mark}}, {{phone}}, {{tel}}, {{email}}, {{address}}, {{town}},
{{hours}}, {{services}}, {{barbers}}, {{featured}}, {{pole}}

Outputs:
  site/      Netlify-ready pages (<html data-live> so booking requests post to Netlify Forms)
  preview/   Same pages for the private Claude preview (booking never posts anywhere)

All business details are fictional demo values; change them below. The booking widget reads
SERVICES, BARBERS and SCHEDULE from site/js/data.js, which this script writes.
"""
import html, json, pathlib, re, shutil

ROOT = pathlib.Path(__file__).parent
SRC, SITE, PREVIEW = ROOT / "src", ROOT / "site", ROOT / "preview"

NAME = "Iron & Oak Barber Co."
PHONE = "(864) 555-0187"            # fictional (555-01xx is reserved)
PHONE_TEL = "+18645550187"
EMAIL = "chair@ironandoak.example"  # fictional
ADDRESS = "112 Foundry Row"         # fictional
TOWN = "Upstate South Carolina"
# weekday numbers follow JavaScript: 0 = Sunday
SCHEDULE = {"2": ["09:00", "19:00"], "3": ["09:00", "19:00"], "4": ["09:00", "19:00"],
            "5": ["09:00", "19:00"], "6": ["08:00", "15:00"]}
HOURS = [("Tuesday to Friday", "9 a.m. to 7 p.m."), ("Saturday", "8 a.m. to 3 p.m."),
         ("Sunday and Monday", "Closed")]

PAGES = [  # file, nav label (None = not in the main nav)
    ("index.html", None),
    ("services.html", "Services"),
    ("barbers.html", "Barbers"),
    ("gallery.html", "Gallery"),
    ("visit.html", "Visit"),
    ("book.html", None),
]

# id, group, name, price, minutes, description, featured
SERVICES = [
    ("classic", "Haircuts", "The Iron & Oak Cut", 38, 45, "Consultation, clipper and scissor work, hot towel, straight-razor neckline and a rinse.", True),
    ("fade", "Haircuts", "Skin Fade", 42, 45, "A clean fade down to the skin, blended by hand and finished with a razor line-up.", False),
    ("scissor", "Haircuts", "Scissor Cut", 46, 60, "All shears, no clippers. For longer styles and anyone growing it out.", False),
    ("buzz", "Haircuts", "Buzz Cut", 25, 20, "One guard all over, edged up and lined with a straight razor.", False),
    ("young", "Haircuts", "Young Gents Cut", 26, 30, "For twelve and under. Same care, smaller chair cushion.", False),
    ("shave", "Shaves", "Hot Towel Shave", 45, 45, "Three hot towels, pre-shave oil, warm lather and two passes with a straight razor. Cold towel and balm to finish.", True),
    ("head", "Shaves", "Head Shave", 40, 40, "Hot towel and a straight-razor shave from crown to neckline.", False),
    ("beard", "Beards", "Beard Trim and Line-Up", 25, 25, "Shaped with clippers and shears, edges cleaned with a razor.", False),
    ("sculpt", "Beards", "Beard Sculpt", 35, 35, "A full reshape with a hot towel, conditioning oil and a razor-sharp outline.", True),
    ("cutbeard", "Together", "Cut and Beard", 58, 60, "The Iron & Oak Cut with a beard trim and line-up.", False),
    ("works", "Together", "The Works", 82, 90, "The Iron & Oak Cut and a Hot Towel Shave, back to back in one chair.", False),
]
ADDONS = [
    ("towel", "Hot towel and scalp massage", 10, 10),
    ("brows", "Eyebrow clean-up", 8, 5),
    ("gray", "Gray blending", 25, 15),
]
# id, name, role, years, specialty, days worked (JS weekday numbers), photo, bio
BARBERS = [
    ("walt", "Walt Brannon", "Owner and barber", 22, "Hot towel shaves and classic cuts", [2, 3, 4, 5, 6], "razor",
     "Walt opened Iron & Oak after two decades behind other people's chairs. He still keeps his own razors and still asks how you'd like it before he picks up the clippers."),
    ("dez", "Dez Carter", "Barber", 9, "Skin fades and sharp line-ups", [2, 3, 5, 6], "tools",
     "Dez does the cleanest fade in the shop and will tell you honestly whether your cowlick will let you have the cut in the photo."),
    ("nico", "Nico Ferraro", "Barber", 7, "Scissor cuts and longer hair", [3, 4, 5, 6], "antique",
     "Nico trained in a salon before switching to barbering, so the shears come out more than the clippers. Good with curls and with anyone growing it out."),
    ("ray", "Ray Okafor", "Barber", 12, "Beards, sculpting and gray blending", [2, 4, 5, 6], "kit",
     "Ray treats a beard like a haircut: shape first, then detail. He is the one to see if you are not sure what your beard should be doing."),
]

MARK_PARTS = (
    '<circle cx="140" cy="204" r="92" fill="none" stroke="{ring}" stroke-width="18"/>'
    '<g class="blade"><path d="M 134 95 L 146 95 L 149 120 L 149 262 L 141 271 L 131 267 L 131 120 Z" fill="#D9D3C8"/>'
    '<path d="M 131 124 L 131 266 L 136 268 L 136 124 Z" fill="#F7F3EC"/>'
    '<path d="M 149 122 L 149 262" stroke="{pin}" stroke-width="2"/></g>'
    '<path d="M 136 87 Q 137 59 152 53 L 152 62 Q 144 67 144 87 Z" fill="{pin}"/>'
    '<rect x="129" y="79" width="22" height="250" rx="11" fill="{handle}"/>'
    '<rect x="138.5" y="109" width="3" height="158" rx="1.5" fill="{pin}"/>'
    '<circle cx="140" cy="95" r="3.5" fill="{pin}"/><circle cx="140" cy="311" r="3.5" fill="{pin}"/>'
    '<clipPath id="{cid}"><rect x="123" y="284" width="34" height="24"/></clipPath>'
    '<g clip-path="url(#{cid})"><circle cx="140" cy="204" r="92" fill="none" stroke="{ring}" stroke-width="18"/></g>'
    '<line x1="127" y1="285.5" x2="153" y2="285.5" stroke="{ground}" stroke-width="3"/>'
    '<line x1="127" y1="306.5" x2="153" y2="306.5" stroke="{ground}" stroke-width="3"/>'
    '<line x1="127.5" y1="101" x2="127.5" y2="123" stroke="{ground}" stroke-width="3"/>'
    '<line x1="152.5" y1="101" x2="152.5" y2="123" stroke="{ground}" stroke-width="3"/>'
)
_mark_n = [0]


def mark(cls="mark", ring="#B08D57", handle="#F3EBDD", pin="#B08D57", ground="#1A1714"):
    _mark_n[0] += 1
    parts = MARK_PARTS.format(ring=ring, handle=handle, pin=pin, ground=ground, cid=f"mk{_mark_n[0]}")
    return f'<svg class="{cls}" viewBox="34 44 212 294" aria-hidden="true">{parts}</svg>'


FAVICON = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#1A1714"/>'
           '<svg x="6" y="6" width="52" height="52" viewBox="20 84 240 240">'
           '<circle cx="140" cy="204" r="92" fill="none" stroke="#B08D57" stroke-width="28"/>'
           '<rect x="124" y="88" width="32" height="232" rx="16" fill="#F3EBDD"/>'
           '<clipPath id="c"><rect x="114" y="278" width="52" height="36"/></clipPath>'
           '<g clip-path="url(#c)"><circle cx="140" cy="204" r="92" fill="none" stroke="#B08D57" stroke-width="28"/></g>'
           '<line x1="120" y1="279" x2="160" y2="279" stroke="#1A1714" stroke-width="6"/>'
           '<line x1="120" y1="313" x2="160" y2="313" stroke="#1A1714" stroke-width="6"/>'
           '<line x1="121" y1="95" x2="121" y2="129" stroke="#1A1714" stroke-width="6"/>'
           '<line x1="159" y1="95" x2="159" y2="129" stroke="#1A1714" stroke-width="6"/></svg></svg>')

S = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"'
ICONS = {
    "arrow": f'<svg class="i" {S}><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    "back": f'<svg class="i" {S}><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
    "menu": f'<svg class="i" {S}><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    "close": f'<svg class="i" {S}><path d="M6 6l12 12M18 6L6 18"/></svg>',
    "check": f'<svg class="i" {S}><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    "cal": f'<svg class="i" {S}><rect x="3.5" y="5" width="17" height="15" rx="1.5"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/></svg>',
}


def nav_links(active):
    return "".join(
        f'<a href="{f}"{" aria-current=\"page\"" if f == active else ""}>{label}</a>'
        for f, label in PAGES if label)


def header(active):
    return f"""<a class="skip" href="#main">Skip to content</a>
<header class="nav">
  <div class="wrap nav-row">
    <a class="brand" href="index.html" aria-label="Iron &amp; Oak Barber Co. home">{mark('mark nav-mark')}<span>Iron &amp; Oak</span></a>
    <nav class="nav-links" aria-label="Main">{nav_links(active)}</nav>
    <a class="btn btn-brass nav-book" href="book.html">Book now</a>
    <button class="menu-btn" type="button" aria-expanded="false" aria-controls="drawer" aria-label="Open menu">{ICONS['menu']}</button>
  </div>
  <div class="drawer" id="drawer" hidden>
    <nav class="wrap" aria-label="Mobile">{nav_links(active)}<a href="book.html" class="btn btn-brass">Book now</a></nav>
  </div>
</header>"""


HOURS_ROWS = "".join(f'<div class="hrow"><dt>{d}</dt><dd>{h}</dd></div>' for d, h in HOURS)
POLE = '<div class="pole" aria-hidden="true"></div>'

FOOTER = f"""{POLE}
<footer class="foot">
  <div class="wrap foot-grid">
    <div class="foot-brand">
      {mark('mark foot-mark')}
      <p class="foot-name">Iron &amp; Oak</p>
      <p class="foot-sub"><span></span>Barber Co.<span></span></p>
    </div>
    <div><h2>Visit</h2><p>{ADDRESS}<br>{TOWN}</p><p><a href="tel:{PHONE_TEL}">{PHONE}</a><br><a href="mailto:{EMAIL}">{EMAIL}</a></p></div>
    <div><h2>Hours</h2><dl class="foot-hours">{HOURS_ROWS}</dl></div>
    <div><h2>Follow</h2><p><a href="gallery.html">Instagram</a><br><a href="gallery.html">Facebook</a><br><a href="book.html">Book online any time</a></p></div>
  </div>
  <div class="wrap foot-base">
    <span>&copy; <span data-year>2026</span> Iron &amp; Oak Barber Co. A demo barbershop built for a portfolio. <a href="gallery.html#credits">Photo credits</a></span>
    <span>Website and booking by Amplify</span>
  </div>
</footer>"""

HEAD = """<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<meta name="claude:search" content="A demo website for a fictional neighborhood barbershop, Iron and Oak Barber Co. Visitors browse the service menu, meet the barbers and book an appointment online by picking a service, a barber and an open time. Dark barber-black and bone pages with brass accents, a classic serif and a barber-pole stripe.">
<meta name="description" content="{desc}">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta name="theme-color" content="#1A1714">
<link rel="icon" href="img/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Libre+Caslon+Text:ital,wght@0,400;0,700;1,400&family=Oswald:wght@500;600;700&family=Source+Sans+3:wght@400;600&display=swap">
<link rel="stylesheet" href="styles.css">"""

SCHEMA = json.dumps({"@context": "https://schema.org", "@type": "BarberShop", "name": NAME,
                     "slogan": "Sharp cuts. Steady hands.", "telephone": PHONE, "priceRange": "$$"})


def money(n):
    return f"${n}"


def price_row(s, desc=True):
    sid, group, name, price, mins, d, _ = s
    sub = f'<p>{d}</p>' if desc else ""
    return (f'<a class="pl-row" href="book.html#svc={sid}"><span class="pl-name"><b>{name}</b>{sub}</span>'
            f'<span class="pl-time">{mins} min</span><span class="pl-price">{money(price)}</span></a>')


def pricelist_html():
    return "".join(price_row(s, False) for s in SERVICES)


def services_html():
    out, groups = [], []
    for s in SERVICES:
        if s[1] not in groups:
            groups.append(s[1])
    intros = {"Haircuts": "Clippers, shears or both, finished with a hot towel and a straight-razor neckline.",
              "Shaves": "Hot towels and a straight razor, the slow way.",
              "Beards": "Beard oil and a razor-sharp outline come with both.",
              "Together": "Two services back to back in the same chair."}
    for g in groups:
        rows = "".join(price_row(s) for s in SERVICES if s[1] == g)
        out.append(f'<section class="svc-group" id="{g.lower()}"><div class="svc-head"><h2>{g}</h2><p>{intros[g]}</p></div><div class="pricelist">{rows}</div></section>')
    addons = "".join(f'<div class="pl-row static"><span class="pl-name"><b>{n}</b></span><span class="pl-time">+{m} min</span><span class="pl-price">+{money(p)}</span></div>' for _, n, p, m in ADDONS)
    out.append(f'<section class="svc-group" id="addons"><div class="svc-head"><h2>Add-ons</h2><p>Add these to any service when you book, or ask in the chair.</p></div><div class="pricelist">{addons}</div></section>')
    return "".join(out)


def barbers_html():
    out = []
    names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
    for i, (bid, name, role, yrs, spec, days, photo, bio) in enumerate(BARBERS):
        dl = " ".join(f'<span class="{"on" if d in days else "off"}">{names[d]}</span>' for d in [2, 3, 4, 5, 6])
        out.append(f"""<article class="barber reveal{' flip' if i % 2 else ''}" id="{bid}">
  <figure class="barber-photo"><img src="img/stock/{photo}.jpg" alt="" loading="lazy" width="1024" height="683"></figure>
  <div class="barber-copy">
    <h2>{name}</h2>
    <p class="role">{role}, {yrs} years behind the chair. Best at {spec[0].lower() + spec[1:]}.</p>
    <p>{bio}</p>
    <div class="days" aria-label="Days in the shop">{dl}</div>
    <p class="next" data-next="{bid}">Checking the book&hellip;</p>
    <a class="btn btn-dark" href="book.html#b={bid}">Book with {name.split()[0]}</a>
  </div>
</article>""")
    return "".join(out)


def data_js():
    return "window.IO_DATA=" + json.dumps({
        "services": [dict(id=s[0], group=s[1], name=s[2], price=s[3], mins=s[4], desc=s[5]) for s in SERVICES],
        "addons": [dict(id=a[0], name=a[1], price=a[2], mins=a[3]) for a in ADDONS],
        "barbers": [dict(id=b[0], name=b[1], role=b[2], spec=b[4], days=b[5], photo=b[6]) for b in BARBERS],
        "schedule": SCHEDULE, "phone": PHONE,
    }, separators=(",", ":")) + ";\n"


def credits_html():
    rows = []
    for line in (ROOT / "PHOTO-CREDITS.md").read_text().splitlines():
        c = [x.strip() for x in line.strip().strip("|").split("|")]
        if len(c) == 5 and c[0].endswith(".jpg"):
            title = c[1].strip("'") or "Untitled"
            rows.append(f'<li><a href="{html.escape(c[4])}" rel="noopener">{html.escape(title)}</a> by {html.escape(c[2])}, {c[3]}</li>')
    return "".join(rows)


def fill(body):
    for k, v in ICONS.items():
        body = body.replace("{{icon:%s}}" % k, v)
    body = re.sub(r"\{\{mark(?::([\w-]+))?\}\}", lambda m: mark("mark " + (m.group(1) or "")), body)
    return (body.replace("{{phone}}", PHONE).replace("{{tel}}", PHONE_TEL).replace("{{email}}", EMAIL)
            .replace("{{address}}", ADDRESS).replace("{{town}}", TOWN).replace("{{hours}}", HOURS_ROWS)
            .replace("{{services}}", services_html()).replace("{{barbers}}", barbers_html())
            .replace("{{credits}}", credits_html()).replace("{{pricelist}}", pricelist_html()))


def build():
    for out in (SITE, PREVIEW):
        (out / "img").mkdir(parents=True, exist_ok=True)
        (out / "js").mkdir(exist_ok=True)
        (out / "img" / "favicon.svg").write_text(FAVICON)
        (out / "js" / "data.js").write_text(data_js())
        for f in ("styles.css",):
            shutil.copy(SRC / f, out / f)
        shutil.copy(SRC / "site.js", out / "js" / "site.js")
        shutil.copy(SRC / "book.js", out / "js" / "book.js")
    if (SITE / "img" / "stock").exists():
        shutil.copytree(SITE / "img" / "stock", PREVIEW / "img" / "stock", dirs_exist_ok=True)
    for fname, _ in PAGES:
        raw = (SRC / fname).read_text()
        m = re.match(r"<!--\s*title:\s*(.*?)\s*\|\s*desc:\s*(.*?)\s*-->\n", raw)
        title, desc = m.group(1), m.group(2)
        body = fill(raw[m.end():])
        scripts = '<script src="js/data.js"></script>\n<script src="js/site.js"></script>'
        if fname == "book.html":
            scripts += '\n<script src="js/book.js"></script>'
        schema = f'<script type="application/ld+json">{SCHEMA}</script>\n' if fname == "index.html" else ""
        inner = f"{schema}{header(fname)}\n<main id=\"main\">\n{body}\n</main>\n{FOOTER}\n{scripts}"
        head = HEAD.format(title=title, desc=desc)
        for out, live in ((SITE, True), (PREVIEW, False)):
            (out / fname).write_text(
                f'<!doctype html>\n<html lang="en"{" data-live" if live else ""}>\n<head>\n{head}\n</head>\n<body class="pg-{fname[:-5]}">\n{inner}\n</body>\n</html>\n')
    print("built", len(PAGES), "pages")


if __name__ == "__main__":
    build()
