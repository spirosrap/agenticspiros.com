"""Build static, translated case studies from the portfolio's own project and note markup."""

from html import escape
import json
import re
from urllib.parse import urljoin, urlsplit
from xml.etree import ElementTree as ET

PROJECTS = {"folio": "folio", "fleetlight": "fleetlight", "plex": "plex-open"}


def fragment(html, pattern):
    match = re.search(pattern, html, re.S)
    if not match:
        raise ValueError(f"Missing project page source: {pattern}")
    return match[0]


def markup(element):
    return ET.tostring(element, encoding="unicode", method="html")


def render_projects(source, language, homes, template, copy):
    """Return the linked homepage and its projects. Only known project IDs create routes."""
    home = homes[language]
    profile = json.loads(fragment(source, r'<script type="application/ld\+json">.*?</script>')
                         .split(">", 1)[1].removesuffix("</script>"))
    person = profile["mainEntity"]
    work = ET.fromstring(fragment(source, r'<h2 id="work-title">.*?</h2>')).text
    updates = ET.fromstring(fragment(source, r'<h2 id="updates-title">.*?</h2>')).text
    assets = "../assets" if home == homes["en"] else "../../assets"

    def nested(html):
        return html.replace("assets/", "../assets/")

    contact = fragment(source, r'<a class="nav-contact".*?</a>').replace('href="#contact"', 'href="../#contact"')
    shared = dict(
        language=language, author=escape(person["name"]), work=escape(work), updates=escape(updates),
        version=ET.fromstring(fragment(source, r'<meta name="build-version"[^>]+>')).get("content"),
        locales="\n  ".join(re.findall(r'<meta property="og:locale[^>]+>', source)),
        assets=assets, stylesheet=fragment(source, r'<link rel="stylesheet"[^>]+>'),
        skip=fragment(source, r'<a class="skip".*?</a>'),
        wordmark=fragment(source, r'<a class="wordmark".*?</a>').replace('href="#top"', 'href="../"'),
        theme=fragment(source, r'<button class="theme-toggle".*?</button>'),
        contact=contact, cta=contact.replace('class="nav-contact"', 'class="button button-primary"'),
        footer=fragment(source, r'<footer .*?</footer>'),
    )
    menu = ET.fromstring(nested(fragment(source, r'<details class="language-menu">.*?</details>')))
    # The source keeps these fragments XML-compatible. Parse them before modifying
    # the homepage so a project never inherits a link to its own detail page.
    projects = {}

    def link_project(match):
        article = match[0]
        element = ET.fromstring(nested(article))
        slug = PROJECTS[element.attrib["id"]]
        projects[slug] = element.find('div[@class="case-study"]')
        links = '<div class="project-links">'
        if article.count(links) != 1:
            raise ValueError(f"Expected one project link group: {language}/{slug}")
        link = f'<a href="{slug}/">{escape(copy["link"])} <span aria-hidden="true">→</span></a>'
        return article.replace(links, links + link)

    linked = re.sub(r'<article class="project .*?</article>', link_project, source, flags=re.S)
    if len(projects) != len(PROJECTS):
        raise ValueError(f"Incomplete featured project set: {language}")
    names = {slug: study.find(".//h3").text for slug, study in projects.items()}
    history = {slug: [] for slug in projects}

    def link_note(match):
        note = match[0]
        article = ET.fromstring(note)
        tag = article.find('.//span[@class="note-tag"]')
        for slug, name in names.items():
            if tag.text == name or tag.text.startswith(name + " "):
                history[slug].append(note)
                tag.tag = "a"
                tag.set("href", slug + "/")
                return markup(article)
        return note

    linked = re.sub(r'<article class="note"[^>]*>.*?</article>', link_note, linked, flags=re.S)
    linked = linked.replace("</head>", "<style>a.note-tag{text-decoration:underline;text-underline-offset:3px}</style>\n</head>")
    for project_id, slug in PROJECTS.items():
        # Keep hash-driven quick views and the offline source preview intact.
        linked = linked.replace(f'class="text-link" href="#{project_id}"', f'class="text-link" href="{slug}/"')

    pages = {}
    for slug, study in projects.items():
        if not history[slug]:
            raise ValueError(f"No release notes for {language}/{slug}")
        urls = {lang: base + slug + "/" for lang, base in homes.items()}
        urls["x-default"] = urls["en"]
        url = urls[language]
        for link in menu.iter("a"):
            lang = link.attrib["hreflang"]
            link.set("href", urlsplit(urls[lang]).path)
        alternates = "\n  ".join(f'<link rel="alternate" hreflang="{lang}" href="{href}" />'
                                 for lang, href in urls.items())
        siblings = "\n      ".join(f'<a href="../{key}/">{escape(label)}</a>'
                                    for key, label in names.items() if key != slug)

        text = copy[slug]
        study.find(".//h3").tag = "h1"
        study.find('.//p[@class="eyebrow"]').text = text["title"]
        img = study.find(".//img")
        img.attrib.pop("loading", None)
        img.set("fetchpriority", "high")
        image = urljoin(url, img.attrib["src"])
        title = f'{names[slug]}: {text["title"]} | {person["name"]}'
        schema = {
            "@context": "https://schema.org", "@type": "WebPage", "@id": url + "#page",
            "url": url, "name": title, "description": text["description"], "inLanguage": language,
            "isPartOf": profile["isPartOf"], "image": image,
            "author": {key: person[key] for key in ("@type", "@id", "name", "url")},
            "breadcrumb": {"@type": "BreadcrumbList", "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": work, "item": home},
                {"@type": "ListItem", "position": 2, "name": names[slug], "item": url},
            ]},
        }
        pages[slug] = template.substitute(
            **shared, url=url, alternates=alternates, menu=markup(menu), siblings=siblings,
            title=escape(title), name=escape(names[slug]), description=escape(text["description"]),
            heading=escape(text["heading"]), decision=escape(text["decision"]),
            image=image, width=img.attrib["width"], height=img.attrib["height"], alt=escape(img.attrib["alt"]),
            schema=json.dumps(schema, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c"),
            study=markup(study), notes="\n          ".join(history[slug]),
        ).encode()
    return linked.encode(), pages
