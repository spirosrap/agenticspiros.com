import json
import re
import unittest
from html.parser import HTMLParser
from urllib.parse import urljoin, urlsplit
from xml.etree import ElementTree

from scripts.deploy import PORTFOLIO_PAGES, PROJECT_PAGES, PUBLIC_PAGES, SITE, collect


class PortfolioParser(HTMLParser):
    def __init__(self, content):
        super().__init__()
        self.links = []
        self.anchors = []
        self.ids = set()
        self.images = []
        self.headings = []
        self.subtitle = None
        self.workflow = []
        self.in_heading = self.in_workflow = False
        self.meta = {}
        self.services = []
        self.in_service = False
        self.snippet_exclusions = []
        self.feed(content.decode())
        self.close()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if "id" in attrs:
            self.ids.add(attrs["id"])
        if "data-nosnippet" in attrs:
            self.snippet_exclusions.append((tag, attrs.get("class")))
        if tag == "h1":
            self.in_heading = True
        if tag == "section" and attrs.get("id") == "workflow":
            self.in_workflow = True
        if tag == "a":
            self.anchors.append(attrs)
        if tag == "img" and "language-flag" not in attrs.get("class", ""):
            self.images.append(attrs)
        if tag == "link":
            self.links.append(attrs)
        elif tag == "meta" and "content" in attrs:
            self.meta[attrs.get("name") or attrs.get("property")] = attrs["content"]
        elif tag == "details":
            self.in_service = "service" in attrs.get("class", "").split()
            if self.in_service:
                self.services.append({})
        if self.in_service and tag == "p":
            self.services[-1]["anchor"] = attrs["id"]
        if self.in_service and tag == "a":
            self.services[-1]["example"] = attrs["href"]
        self.is_schema = tag == "script" and attrs.get("type") == "application/ld+json"

    def handle_endtag(self, tag):
        if tag == "h1":
            self.in_heading = False
        if tag == "section":
            self.in_workflow = False
        if tag == "details":
            self.in_service = False
        self.is_schema = False

    def handle_data(self, data):
        if not data.strip():
            return
        if self.lasttag == "title":
            self.title = data
        elif self.lasttag == "h1":
            self.headings.append(data)
        elif self.in_heading and self.lasttag == "span":
            self.subtitle = data.strip()
        elif self.in_workflow:
            self.workflow.append(data.strip())
        elif self.is_schema:
            self.profile = json.loads(data)
        elif self.in_service and self.lasttag == "h3":
            self.services[-1]["name"] = data
        elif self.in_service and self.lasttag == "p":
            self.services[-1]["description"] = data


class SearchTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.files = collect()
        cls.urls = {lang: SITE + route for lang, route in PORTFOLIO_PAGES.values()}
        cls.pages = {SITE + route: PortfolioParser(cls.files[name]) for name, (_, route) in PUBLIC_PAGES.items()}

    def test_sitemap_lists_each_canonical_url_once(self):
        self.assertIn("Sitemap: " + SITE + "sitemap.xml", self.files["robots.txt"].decode().splitlines())
        root = ElementTree.fromstring(self.files["sitemap.xml"])
        ns = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
        self.assertEqual(root.tag, ns + "urlset")
        self.assertEqual(len(self.pages), 36)
        self.assertCountEqual([entry.findtext(ns + "loc") for entry in root], self.pages)
        image = "{http://www.google.com/schemas/sitemap-image/1.1}"
        for entry in root:
            url = entry.findtext(ns + "loc")
            if url not in self.urls.values():
                self.assertCountEqual(
                    [item.findtext(image + "loc") for item in entry.findall(image + "image")],
                    [urljoin(url, img["src"]) for img in self.pages[url].images], url)

    def test_all_pages_have_working_internal_links(self):
        for url, page in self.pages.items():
            with self.subTest(url=url):
                for link in page.anchors:
                    href = link["href"]
                    if urlsplit(href).scheme:
                        continue  # External sites and separately hosted projects.
                    target, _, anchor = urljoin(url, href).partition("#")
                    if target.startswith(SITE + "assets/"):
                        self.assertIn(target.removeprefix(SITE), self.files)
                    else:
                        self.assertIn(target, self.pages)
                        if anchor:
                            self.assertIn(anchor, self.pages[target].ids, target)

    def test_prefetch_only_translations_and_project_returns_on_intent(self):
        for filename, (language, route) in PUBLIC_PAGES.items():
            with self.subTest(filename=filename):
                html = self.files[filename].decode()
                blocks = re.findall(r'<script type="speculationrules">(.*?)</script>', html, re.S)
                self.assertEqual(len(blocks), 1)
                rules = json.loads(blocks[0])
                self.assertEqual(list(rules), ["prefetch"])
                rule, keyboard, *returns = rules["prefetch"]
                self.assertEqual(rule["eagerness"], "moderate")
                self.assertEqual(rule["where"], {"selector_matches": ".language-menu a[hreflang]:not([aria-current])"})
                self.assertEqual(keyboard, {
                    "eagerness": "immediate",
                    "where": {"selector_matches":
                              ".language-menu[open] a[hreflang][data-prefetch]:not([aria-current]):focus-visible"},
                })
                self.assertEqual(html.count("link.dataset.prefetch ="), 1)
                url = SITE + route
                page = self.pages[url]
                targets = [urljoin(url, a["href"]) for a in page.anchors if "hreflang" in a and "aria-current" not in a]
                alternates = {a["href"] for a in page.links if a["rel"] == "alternate"}
                self.assertCountEqual(targets, alternates - {url})
                self.assertTrue(set(targets) <= self.pages.keys())
                if filename in PORTFOLIO_PAGES:
                    self.assertEqual(returns, [])
                    continue
                self.assertEqual(returns, [{
                    "where": {"selector_matches": 'a[href="../"],a[href^="../#"]'},
                    "eagerness": "conservative",
                }])
                links = [a["href"] for a in page.anchors
                         if a["href"] == "../" or a["href"].startswith("../#")]
                self.assertTrue({"../", "../#contact", "../#work"} <= set(links))
                self.assertEqual({urljoin(url, href).partition("#")[0] for href in links},
                                 {self.urls[language]})

    def test_explicit_index_redirect_is_scoped_to_public_routes(self):
        rules = self.files[".htaccess"].decode()
        pattern, replacement = re.search(r"RewriteRule (\S+) (\S+) \[R=301,L\]", rules).groups()
        for filename, (_, route) in PUBLIC_PAGES.items():
            for path in (filename, route):
                match = re.fullmatch(pattern, path)
                self.assertIsNotNone(match, path)
                self.assertEqual(replacement.replace("$1", match[1]), SITE + route)
        for path in ("demo/index.html", "fable-piano/", "el/other/index.html", "folio/draft.html"):
            self.assertIsNone(re.fullmatch(pattern, path))

    def test_profile_and_previews_point_to_the_same_localized_case_studies(self):
        for language, home in self.urls.items():
            with self.subTest(language=language):
                page = self.pages[home]
                expected = [SITE + route for lang, route in PROJECT_PAGES.values() if lang == language]
                previews = [urljoin(home, a["href"]) for a in page.anchors if a.get("class") == "preview"]
                self.assertCountEqual(previews, expected)
                self.assertIn("folio/#workflow", [a["href"] for a in page.anchors])
                parts = page.profile["hasPart"]
                self.assertCountEqual([part["url"] for part in parts], expected)
                for part in parts:
                    case = self.pages[part["url"]].profile
                    for field in ("@type", "@id", "name", "inLanguage"):
                        self.assertEqual(part[field], case[field])
                    self.assertEqual(part["author"]["@id"], page.profile["mainEntity"]["@id"])

    def test_localized_offers_match_visible_services_and_link_both_ways(self):
        examples = {"web-apps": "folio/", "native-apps": "plex-open/#workflow",
                    "systems-automation": "fleetlight/#workflow", "ai-tools": "folio/#workflow"}
        for home in self.urls.values():
            with self.subTest(home=home):
                page = self.pages[home]
                person = page.profile["mainEntity"]
                offers = person["makesOffer"]
                self.assertCountEqual([row["anchor"] for row in page.services], examples.keys())
                self.assertEqual(len(offers), len(page.services))
                for row, offer in zip(page.services, offers):
                    anchor = row["anchor"]
                    self.assertEqual(row["example"], examples[anchor])
                    service = offer["itemOffered"]
                    self.assertEqual(offer["@type"], "Offer")
                    self.assertEqual(service["@type"], "Service")
                    self.assertEqual(service["provider"]["@id"], person["@id"])
                    self.assertEqual(service["name"], row["name"])
                    self.assertEqual(service["description"], row["description"])
                    self.assertEqual(service["url"], home + "#" + anchor)
                    project = urljoin(home, row["example"]).split("#")[0]
                    self.assertIn(service["url"], [urljoin(project, a["href"])
                                                   for a in self.pages[project].anchors])

    def test_research_updates_and_permanent_links_are_localized(self):
        for filename, (_, route) in PORTFOLIO_PAGES.items():
            with self.subTest(route=route):
                page = self.pages[SITE + route]
                for anchor, repo in (("epigraphy-research", "ai-assisted-greek-epigraphy"),
                                     ("prime-pair-research", "affine-prime-pairs")):
                    self.assertIn(anchor, page.ids)
                    href = "https://github.com/spirosrap/" + repo
                    self.assertGreaterEqual(sum(link["href"] == href for link in page.anchors), 2)
                html = self.files[filename].decode()
                notes = html.split('<details class="earlier">', 1)[1].split('</details>', 1)[0]
                # Accept locale-specific thousands separators, but require the
                # independently verified milestones in every archived summary.
                math_note = notes.split('id="prime-pair-research"', 1)[1].split('</article>', 1)[0]
                epigraphy_note = notes.split('id="epigraphy-research"', 1)[1].split('</article>', 1)[0]
                self.assertIn('datetime="2026-12-24"', math_note)
                self.assertIn('datetime="2026-12-23"', epigraphy_note)
                self.assertRegex(math_note, r"2[,.\s]224")
                self.assertIn("v0.6.0", math_note)
                self.assertIn("729", math_note)
                self.assertIn("P + 1", math_note)
                self.assertIn("du-shen-wang-v060-replay.md", math_note)
                self.assertIn("issues/2#issuecomment-7984464876", math_note)
                self.assertRegex(epigraphy_note, r"2[,.\s]616")
                self.assertIn("102", epigraphy_note)
                self.assertIn("Wendel", epigraphy_note)
                self.assertIn("delphi-cid-v-296-photo.md", epigraphy_note)
                self.assertIn('id="fleetlight-alert-hold"', notes)
                self.assertIn("Linux 0.18.0", html)
                self.assertIn("1.21.0", notes)
                self.assertIn("1.2.0", notes)

    def test_snippets_skip_archived_homepage_notes_but_not_project_history(self):
        for filename, (_, route) in PUBLIC_PAGES.items():
            with self.subTest(route=route):
                expected = [("div", "wrap header-inner"), ("div", "wrap footer-inner")]
                if filename in PORTFOLIO_PAGES:
                    expected.extend([("span", "local-time"), ("div", None)])
                    html = self.files[filename].decode()
                    recent, earlier = html.split('<div class="notes-list">', 1)[1].split('<details class="earlier">', 1)
                    self.assertEqual(recent.count('<article class="note"'), 4)
                    archive = earlier.split("</details>", 1)[0].strip()
                    self.assertRegex(archive, r'^<summary>[^<]+</summary>\s*<div data-nosnippet>\s*<article')
                    self.assertRegex(archive, r'</article>\s*</div>$')
                self.assertCountEqual(self.pages[SITE + route].snippet_exclusions, expected)

    def test_each_project_has_a_distinct_question_and_answer_in_the_page(self):
        questions, answers = set(), set()
        for language, route in PROJECT_PAGES.values():
            with self.subTest(language=language, route=route):
                page = self.pages[SITE + route]
                self.assertEqual(len(page.workflow), 2)
                question, answer = page.workflow
                self.assertNotIn(question, questions)
                self.assertNotIn(answer, answers)
                questions.add(question)
                answers.add(answer)
                if route.endswith("plex-open/"):
                    self.assertIn("iOS", page.title)
                    self.assertIn("iPad", page.meta["description"])
                    self.assertIn("iPhone", answer)
                    for target in (page, self.pages[self.urls[language]]):
                        self.assertIn("https://github.com/spirosrap/plex-open-ios",
                                      [a["href"] for a in target.anchors])

    def test_project_discovery_and_localization(self):
        self.assertEqual(len({p.title for p in self.pages.values()}), len(self.pages))
        self.assertEqual(len({p.meta["description"] for p in self.pages.values()}), len(self.pages))
        for language, route in PROJECT_PAGES.values():
            url = SITE + route
            with self.subTest(url=url):
                page = self.pages[url]
                home = self.urls[language]
                slug = url.removeprefix(home)
                urls = {lang: base + slug for lang, base in self.urls.items()}
                self.assertIn(url, [urljoin(home, a["href"]) for a in self.pages[home].anchors])
                source_tags = [a for a in self.pages[home].anchors
                               if a.get("class") == "note-tag" and a["href"] == slug]
                self.assertGreater(len(source_tags), 0)
                self.assertEqual(self.files[route + "index.html"].count(b'<article class="note"'), len(source_tags))
                self.assertEqual([a["href"] for a in page.links if a["rel"] == "canonical"], [url])
                self.assertCountEqual([(a["hreflang"], a["href"]) for a in page.links if a["rel"] == "alternate"],
                                      {**urls, "x-default": urls["en"]}.items())
                self.assertCountEqual([(a["hreflang"], urljoin(url, a["href"])) for a in page.anchors
                                       if "hreflang" in a], urls.items())
                self.assertNotIn("noindex", page.meta["robots"].lower())
                self.assertEqual(page.meta["og:url"], url)
                self.assertEqual(page.meta["og:title"], page.title)
                self.assertEqual(page.meta["og:description"], page.meta["description"])
                self.assertEqual(len(page.headings), 1)
                self.assertTrue(page.subtitle)
                self.assertTrue(page.title.startswith(f"{page.headings[0]}: {page.subtitle} | "))
                self.assertEqual(len(page.images), 4 if slug == "plex-open/" else 1)
                self.assertTrue(all(img["alt"] for img in page.images))
                self.assertEqual(page.images[0].get("fetchpriority"), "high")
                self.assertNotEqual(page.images[0].get("loading"), "lazy")
                self.assertEqual(page.meta["og:image"], urljoin(url, page.images[0]["src"]))
                schema = page.profile
                self.assertEqual(schema["@type"], "WebPage")
                self.assertEqual(schema["url"], url)
                self.assertEqual(schema["name"], page.title)
                self.assertEqual(schema["inLanguage"], language)
                self.assertEqual(schema["image"], page.meta["og:image"])
                primary = schema["primaryImageOfPage"]
                self.assertEqual(primary["@type"], "ImageObject")
                self.assertEqual(primary["contentUrl"], schema["image"])
                self.assertEqual(primary["caption"], page.images[0]["alt"])
                for attr in ("width", "height"):
                    self.assertEqual(primary[attr], int(page.images[0][attr]))
                self.assertEqual(schema["author"]["@id"], self.pages[home].profile["mainEntity"]["@id"])
                crumbs = schema["breadcrumb"]["itemListElement"]
                self.assertEqual([(c["position"], c["item"]) for c in crumbs], [(1, home), (2, url)])
                self.assertEqual(crumbs[-1]["name"], page.headings[0])

    def test_every_translation_has_reciprocal_links_and_a_matching_profile(self):
        titles, descriptions = set(), set()
        for filename, (language, _) in PORTFOLIO_PAGES.items():
            with self.subTest(filename=filename):
                url = self.urls[language]
                page = self.pages[url]
                canonical = [link["href"] for link in page.links if link["rel"] == "canonical"]
                alternates = [(link["hreflang"], link["href"]) for link in page.links if link["rel"] == "alternate"]
                self.assertEqual(canonical, [url])
                self.assertCountEqual(alternates, {**self.urls, "x-default": SITE}.items())
                self.assertEqual(page.meta["og:url"], url)
                self.assertEqual(page.meta["og:title"], page.title)
                self.assertNotIn("noindex", page.meta["robots"].lower())
                titles.add(page.title)
                descriptions.add(page.meta["description"])

                profile = page.profile
                self.assertEqual(profile["@type"], "ProfilePage")
                self.assertEqual(profile["url"], url)
                self.assertEqual(profile["inLanguage"], language)
                self.assertEqual(profile["name"], page.title)
                self.assertEqual(profile["isPartOf"]["url"], SITE)
                person = profile["mainEntity"]
                self.assertEqual(person["@type"], "Person")
                self.assertEqual(person["@id"], SITE + "#spiros-raptis")
                self.assertEqual(person["description"], page.meta["description"])
        self.assertEqual(len(titles), len(self.urls))
        self.assertEqual(len(descriptions), len(self.urls))
