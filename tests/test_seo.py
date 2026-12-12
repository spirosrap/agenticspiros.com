import json
import unittest
from html.parser import HTMLParser
from xml.etree import ElementTree

from scripts.deploy import PORTFOLIO_PAGES, SITE, collect


class PortfolioParser(HTMLParser):
    def __init__(self, content):
        super().__init__()
        self.links = []
        self.meta = {}
        self.services = []
        self.in_service = False
        self.feed(content.decode())
        self.close()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "link":
            self.links.append(attrs)
        elif tag == "meta" and "content" in attrs:
            self.meta[attrs.get("name") or attrs.get("property")] = attrs["content"]
        elif tag == "details":
            self.in_service = "service" in attrs.get("class", "").split()
        self.is_schema = tag == "script" and attrs.get("type") == "application/ld+json"

    def handle_endtag(self, tag):
        if tag == "details":
            self.in_service = False
        self.is_schema = False

    def handle_data(self, data):
        if not data.strip():
            return
        if self.lasttag == "title":
            self.title = data
        elif self.is_schema:
            self.profile = json.loads(data)
        elif self.in_service and self.lasttag == "h3":
            self.services.append(data)


class SearchTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.files = collect()
        cls.urls = {lang: SITE + route for lang, route in PORTFOLIO_PAGES.values()}

    def test_sitemap_lists_each_canonical_url_once(self):
        self.assertIn("Sitemap: " + SITE + "sitemap.xml", self.files["robots.txt"].decode().splitlines())
        root = ElementTree.fromstring(self.files["sitemap.xml"])
        ns = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
        self.assertEqual(root.tag, ns + "urlset")
        self.assertCountEqual([entry.findtext(ns + "loc") for entry in root], self.urls.values())

    def test_every_translation_has_reciprocal_links_and_a_matching_profile(self):
        titles, descriptions = set(), set()
        for filename, (language, _) in PORTFOLIO_PAGES.items():
            with self.subTest(filename=filename):
                page = PortfolioParser(self.files[filename])
                url = self.urls[language]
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
                self.assertEqual(len(page.services), 4)
                self.assertEqual([offer["itemOffered"]["name"] for offer in person["makesOffer"]], page.services)
        self.assertEqual(len(titles), len(self.urls))
        self.assertEqual(len(descriptions), len(self.urls))
