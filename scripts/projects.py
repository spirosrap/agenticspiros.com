"""Build static, translated case studies from the portfolio's own project and note markup."""

from html import escape
import json
import re
from urllib.parse import urljoin, urlsplit
from xml.etree import ElementTree as ET

PROJECTS = {"folio": "folio", "fleetlight": "fleetlight", "plex": "plex-open"}
SERVICE_EXAMPLES = {
    "#folio": "folio/",
    "#plex": "plex-open/#workflow",
    "#fleetlight": "fleetlight/#workflow",
    "#folio-claude": "folio/#workflow",
}


def fragment(html, pattern):
    match = re.search(pattern, html, re.S)
    if not match:
        raise ValueError(f"Missing project page source: {pattern}")
    return match[0]


def markup(element):
    return ET.tostring(element, encoding="unicode", method="html")


def json_ld(data):
    return json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")


def render_projects(source, language, homes, template, copy):
    """Return the linked homepage and its projects. Only known project IDs create routes."""
    home = homes[language]
    profile_tag = fragment(source, r'<script type="application/ld\+json">.*?</script>')
    profile = json.loads(profile_tag.split(">", 1)[1].removesuffix("</script>"))
    person = profile["mainEntity"]
    work = ET.fromstring(fragment(source, r'<h2 id="work-title">.*?</h2>')).text
    updates = ET.fromstring(fragment(source, r'<h2 id="updates-title">.*?</h2>')).text
    services = ET.fromstring(fragment(source, r'<a href="#services">.*?</a>')).text
    assets = "../assets" if home == homes["en"] else "../../assets"

    def nested(html):
        return html.replace("assets/", "../assets/")

    contact = fragment(source, r'<a class="nav-contact".*?</a>').replace('href="#contact"', 'href="../#contact"')
    shared = dict(
        language=language, author=escape(person["name"]), work=escape(work), updates=escape(updates),
        services=escape(services),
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
    names = {}
    labels = {}

    def link_project(match):
        article = match[0]
        element = ET.fromstring(nested(article))
        project_id = element.attrib["id"]
        slug = PROJECTS[project_id]
        projects[slug] = element.find('div[@class="case-study"]')
        name = projects[slug].find(".//h3").text
        names[slug] = name
        category = element.find('.//span[@class="preview-type"]').text
        labels[slug] = f"{name} · {category}"
        # A normal click opens a quick view; the link itself goes to the full page.
        preview = f'class="preview" href="#{project_id}"'
        links = '<div class="project-links">'
        if article.count(preview) != 1 or article.count(links) != 1:
            raise ValueError(f"Expected one preview and one project link group: {language}/{slug}")
        article = article.replace(preview, f'class="preview" href="{slug}/"')
        link = f'<a href="{slug}/">{escape(name)} · {escape(copy["link"])} <span aria-hidden="true">→</span></a>'
        return article.replace(links, links + link)

    linked = re.sub(r'<article class="project .*?</article>', link_project, source, flags=re.S)
    if len(projects) != len(PROJECTS):
        raise ValueError(f"Incomplete featured project set: {language}")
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
    # Target the paragraph so the browser opens its details element. Leave room
    # above it for the service title and example, which wrap on narrow screens.
    linked = linked.replace("</head>", "<style>a.note-tag{text-decoration:underline;text-underline-offset:3px}"
                            ".service>p[id]{scroll-margin-top:9rem}"
                            "@media(max-width:500px){.service>p[id]{scroll-margin-top:12rem}}"
                            "@media(max-width:360px){.service>p[id]{scroll-margin-top:13.5rem}}"
                            "</style>\n</head>")

    # One localized disclosure supplies the offer, example and return link.
    person["makesOffer"] = []
    service_links = {slug: [] for slug in projects}

    def link_service(match):
        block = match[0]
        service = ET.fromstring(block)
        name = service.findtext("summary/h3")
        description = service.find("p")
        anchor = description.attrib["id"]
        example = service.find("a").attrib["href"]
        target = SERVICE_EXAMPLES[example]
        slug = target.split("/", 1)[0]
        service_links[slug].append(f'<a href="../#{escape(anchor)}">{escape(name)}</a>')
        person["makesOffer"].append({
            "@type": "Offer",
            "itemOffered": {
                "@type": "Service", "name": name, "url": home + "#" + anchor,
                "description": description.text, "provider": {"@id": person["@id"]},
            },
        })
        return block.replace(f'href="{example}"', f'href="{target}"')

    linked = re.sub(r'<details class="service" .*?</details>', link_service, linked, flags=re.S)
    if len(person["makesOffer"]) != len(SERVICE_EXAMPLES) or not all(service_links.values()):
        raise ValueError(f"Incomplete service examples: {language}")

    pages = {}
    profile["hasPart"] = []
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
                                    for key, label in labels.items() if key != slug)

        text = copy[slug]
        intro = study.find('.//div[@class="project-top"]/div')
        heading = intro.find("h3")
        heading.tag = "h1"
        subtitle = intro.find('p[@class="eyebrow"]')
        intro.remove(subtitle)
        subtitle.tag = "span"
        subtitle.text = " " + text["title"]
        heading.append(subtitle)
        img = study.find(".//img")
        img.attrib.pop("loading", None)
        img.set("fetchpriority", "high")
        image = urljoin(url, img.attrib["src"])
        title = f'{names[slug]}: {text["title"]} | {person["name"]}'
        page = {"@type": "WebPage", "@id": url + "#page", "url": url,
                "name": title, "inLanguage": language}
        profile["hasPart"].append({**page, "author": {"@id": person["@id"]}})
        schema = {
            "@context": "https://schema.org", **page, "description": text["description"],
            "isPartOf": profile["isPartOf"], "image": image,
            "primaryImageOfPage": {
                "@type": "ImageObject", "contentUrl": image, "caption": img.attrib["alt"],
                "width": int(img.attrib["width"]), "height": int(img.attrib["height"]),
            },
            "author": {key: person[key] for key in ("@type", "@id", "name", "url")},
            "breadcrumb": {"@type": "BreadcrumbList", "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": work, "item": home},
                {"@type": "ListItem", "position": 2, "name": names[slug], "item": url},
            ]},
        }
        pages[slug] = template.substitute(
            **shared, url=url, alternates=alternates, menu=markup(menu), siblings=siblings,
            service_links="\n        ".join(service_links[slug]),
            title=escape(title), name=escape(names[slug]), description=escape(text["description"]),
            heading=escape(text["heading"]), decision=escape(text["decision"]),
            question=escape(text["question"]), answer=escape(text["answer"]),
            image=image, width=img.attrib["width"], height=img.attrib["height"], alt=escape(img.attrib["alt"]),
            schema=json_ld(schema),
            study=markup(study), notes="\n          ".join(history[slug]),
        ).encode()
    linked = linked.replace(profile_tag, f'<script type="application/ld+json">{json_ld(profile)}</script>')
    return linked.encode(), pages
