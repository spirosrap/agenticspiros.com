import base64
import re
import unittest
from unittest.mock import Mock, patch
from urllib.parse import urlsplit
from scripts.deploy import (PROJECT_PAGES, PUBLIC_PAGES, ROOT, allowed, collect, inline_script,
                            inline_styles, publish, trim_markup_indent, validate, verify_live)


LOCALIZED_PAGES = {
    "de/index.html": b"german",
    "el/index.html": b"greek",
    "es/index.html": b"spanish",
    "fr/index.html": b"french",
    "it/index.html": b"italian",
    "ja/index.html": b"japanese",
    "ko/index.html": b"korean",
    "zh/index.html": b"chinese",
}


class DeploymentTests(unittest.TestCase):
    def test_edge_cache_scope(self):
        policy = "ops/portfolio-cache.conf"
        self.assertFalse(allowed(policy))
        config = (ROOT / policy).read_text(encoding="utf-8")
        # Exercise the same request-line pattern that Apache applies before
        # DirectoryIndex resolves the canonical path to index.html.
        rules = re.findall(
            r'<If "%\{THE_REQUEST\} =~ m#([^#]+)#">\n(.*?)</If>', config, re.S
        )
        self.assertEqual(len(rules), 2)
        self.assertEqual(config.count("Header set "), 4)

        def overrides(request):
            return [header for pattern, headers in rules if re.search(pattern, request)
                    for header in re.findall(r'Header set ([\w-]+) "([^"]+)"', headers)]

        for filename, (_, route) in PUBLIC_PAGES.items():
            ttl = 360 if filename in PROJECT_PAGES else 1200
            for method in ("GET", "HEAD"):
                self.assertEqual(overrides(f"{method} /{route} HTTP/2.0"), [
                    ("Cache-Control", f"public, max-age={ttl}"),
                    ("CDN-Cache-Control", "public, max-age=300, stale-while-revalidate=900"),
                ])
                for suffix in ("?deploy=abc", "?preview", "?utm_source=test", "index.html", "extra/"):
                    self.assertEqual(overrides(f"{method} /{route}{suffix} HTTP/1.1"), [])
            self.assertEqual(overrides(f"POST /{route} HTTP/1.1"), [])
        for path in ("/demo/", "/demos/", "/private/", "/it", "/VERSION", "/release.json", "/assets/", "/en/"):
            self.assertEqual(overrides(f"GET {path} HTTP/1.1"), [])

    def test_allowlist(self):
        for path in ("index.html", *LOCALIZED_PAGES, "VERSION", "robots.txt", "sitemap.xml",
                     "assets/.htaccess", "assets/fonts/example.woff2", "demos/example/index.html"):
            self.assertTrue(allowed(path), path)
        private_paths = (
            ".env", ".git/config", "README.md", "deploy/backup.html", "screenshots/private.png", "draft.xml",
            "scripts/project-copy.json", "scripts/project.html", "el/folio/index.html", "folio/draft.html",
            "demo/app.php", "assets/../secret.png", "/index.html", "assets/.secret.js", "assets/leak.env",
            *(filename.replace("index.html", "draft.html") for filename in LOCALIZED_PAGES),
        )
        for path in private_paths:
            self.assertFalse(allowed(path), path)

    def test_repository_validates(self):
        self.assertTrue({"index.html", *LOCALIZED_PAGES} <= collect().keys())

    def test_only_the_current_flag_is_embedded(self):
        files = collect()
        countries = {"en": "gb", "el": "gr", "ja": "jp", "ko": "kr", "zh": "cn"}
        for filename, (language, _) in PUBLIC_PAGES.items():
            with self.subTest(filename=filename):
                country = countries.get(language, language)
                flag = files[f"assets/flag-{country}-v1.png"]
                self.assertLess(len(flag), 1024)
                src = "data:image/png;base64," + base64.b64encode(flag).decode("ascii")
                html = files[filename].decode()
                flags = re.findall(r'class="language-flag" src="([^"]+)"', html)
                self.assertEqual(flags[0], src)
                self.assertEqual(flags.count(src), 2)
                self.assertEqual(sum("assets/flag-" in url for url in flags), 8)

    def test_markup_indent_preserves_separators_and_literal_content(self):
        links = b'  <a>one</a>\n    <a>two</a>\n  text'
        self.assertEqual(trim_markup_indent(links), b'<a>one</a>\n<a>two</a>\n  text')
        for block in (b'<pre class="example">\n  <b>hi</b></pre>', b'<TEXTAREA>\n  <a></TEXTAREA>',
                      b'<script>const html = `\n  <p>`</script>'):
            self.assertEqual(trim_markup_indent(block), block)

    def test_packaged_pages_embed_styles_without_web_fonts(self):
        files = collect()
        for filename in PUBLIC_PAGES:
            with self.subTest(filename=filename):
                html = files[filename].decode()
                self.assertNotIn('rel="stylesheet"', html)
                css = re.search(r"<style>(.*?)</style>", html, re.S)[1]
                self.assertIn(":root {", css)
                self.assertIn("system-ui", css)
                self.assertNotRegex(html, r"""(?i)@font-face|\.woff2?\b|<link [^>]*as=["']font["']""")

    def test_inline_styles_requires_a_single_tracked_stylesheet(self):
        link = b'<link rel="stylesheet" href="assets/site-v1.css" />'
        for html, files in [(link, {}), (link * 2, {"assets/site-v1.css": b""}),
                            (link, {"assets/site-v1.css": b"</style>"})]:
            with self.assertRaises(ValueError):
                inline_styles(html, files)

    def test_inline_styles_rejects_empty_stylesheets(self):
        link = b'<link rel="stylesheet" href="assets/site-v1.css" />'
        for css in (b"", b"/* Heading */\n  "):
            with self.assertRaisesRegex(ValueError, "Missing portfolio styles"):
                inline_styles(link, {"assets/site-v1.css": css})

    def test_inline_styles_preserve_inline_comments_and_strings(self):
        page = b'<link rel="stylesheet" href="assets/site-v1.css" />'
        rule = b'p/**/em {content:"/* text */";background:url(https://example.org/a)}'
        files = {"assets/site-v1.css": b"/* Heading\n   notes */\n  " + rule}
        self.assertEqual(inline_styles(page, files), b"<style>" + rule + b"</style>")

    def test_inline_script_keeps_line_breaks_and_multiline_values(self):
        page = b'<body><script src="assets/site-v1.js" defer fetchpriority="high"></script></body>'
        script = b'const url = "https://example.org"\n  // note\n  use(url)'
        output = inline_script(page, {"assets/site-v1.js": script})
        self.assertIn(b'const url = "https://example.org"\nuse(url)', output)
        for value in [b'`hello\n  // text\n  world`', b'"hello\\\n  // text"']:
            script = b"const message = " + value
            self.assertIn(script, inline_script(page, {"assets/site-v1.js": script}))

    def test_packaged_pages_run_portfolio_script_once_after_markup(self):
        files = collect()
        for filename in ("index.html", *LOCALIZED_PAGES):
            with self.subTest(filename=filename):
                html = files[filename].decode()
                self.assertNotIn("<script src=", html)
                profile = html.index('<script type="application/ld+json">')
                self.assertLess(html.index("</main>"), profile)
                self.assertLess(profile, html.index("<footer"))
                self.assertLess(html.index('classList.add("enhancing")'), html.index("<body>"))
                self.assertEqual(html.count('projects.classList.add("interactive")'), 1)
                self.assertLess(html.index("</footer>"), html.index('projects.classList.add("interactive")'))
                self.assertIn("</script>\n</body>", html)

    def test_packaged_pages_offer_both_scenes_and_a_no_script_picture(self):
        files = collect()
        for filename in ("index.html", *LOCALIZED_PAGES):
            with self.subTest(filename=filename):
                html = files[filename].decode()
                preload = html.index("document.head.append(preload)")
                self.assertLess(html.index('<meta name="viewport"'), preload)
                self.assertLess(preload, html.index('rel="alternate"'))
                self.assertLess(html.index("preloadStarted = performance.now()"), preload)
                watch = html.index('const heroReady =')
                insert = html.index('scene.cloneNode(true)')
                self.assertLess(insert, watch)
                self.assertNotIn("</script>", html[insert:watch])
                self.assertLess(watch, html.index('id="hero-title"'))
                self.assertEqual(html.count("const heroReady ="), 1)
                scenes = dict(re.findall(r'<template id="(day|dusk)">(.*?)</template>', html, re.S))
                self.assertEqual(set(scenes), {"day", "dusk"})
                self.assertNotEqual(scenes["day"], scenes["dusk"])
                for scene in scenes.values():
                    self.assertIn('<picture', scene)
                    self.assertRegex(scene, r'<source type="image/avif" media="[^"]+" srcset=')
                    self.assertRegex(scene, r'<source type="image/avif" srcset=')
                self.assertRegex(html, r'<button class="theme-toggle"[^>]+data-day="[^"]+" data-dusk="[^"]+"')
                self.assertRegex(html, r'(?s)<noscript>\s*<picture.*?<img src="[^"]+\.webp".*?</noscript>')

    def test_early_preloads_are_consistent_across_languages(self):
        files = collect()
        english = files["index.html"].decode().split("</script>", 1)[0].split("<script>", 1)[1]
        for filename in ("index.html", *LOCALIZED_PAGES):
            with self.subTest(filename=filename):
                html = files[filename].decode()
                head = html[:html.index("</head>")]
                self.assertNotIn("<template", head)
                self.assertEqual(head.count("<script>"), 1)
                self.assertIn('document.head.append(preload)', head)
                # Browser QA compares the computed srcset and sizes with the actual picture.
                base = "assets/" if filename == "index.html" else "../assets/"
                script = head.split("<script>", 1)[1].split("</script>", 1)[0]
                self.assertEqual(script, english.replace('"assets/"', f'"{base}"'))
                for theme, name in (("day", "thessaloniki"), ("dusk", "thermaic")):
                    scene = re.search(rf'<template id="{theme}">(.*?)</template>', html, re.S)[1]
                    sources = re.findall(
                        r'<source type="image/avif"(?: media="([^"]+)")? srcset="([^"]+)" sizes="([^"]+)"', scene
                    )
                    self.assertEqual(len(sources), 2)
                    self.assertIn(f'matchMedia("{sources[0][0]}")', head)
                    for media, srcset, sizes in sources:
                        prefix = base + name + ("-mobile-" if media else "-") + "v2011-"
                        widths = [480, 768] if media else [1120, 1560, 1920]
                        self.assertEqual(srcset, ", ".join(f"{prefix}{w}.avif {w}w" for w in widths))
                        self.assertIn(f'"{sizes}"', script)

    def test_responsive_image_budgets(self):
        files = collect()

        def candidates(markup):
            return re.findall(r'(assets/[\w.-]+\.avif) \d+w', markup)

        for filename in ("index.html", *LOCALIZED_PAGES):
            with self.subTest(filename=filename):
                html = files[filename].decode()
                scenes = dict(re.findall(r'<template id="(day|dusk)">(.*?)</template>', html, re.S))
                fallback = re.search(r'<noscript>(.*?)</noscript>', html, re.S)[1]
                self.assertEqual(candidates(fallback), candidates(scenes["dusk"]))
                for scene in scenes.values():
                    mobile, desktop = re.findall(r'<source type="image/avif"[^>]+>', scene)
                    self.assertIn('sizes="100vw"', mobile)
                    self.assertGreaterEqual(len(candidates(mobile)), 2)
                    self.assertLess(max(len(files[p]) for p in candidates(mobile)), 24 * 1024)
                    self.assertLess(max(len(files[p]) for p in candidates(desktop)), 60 * 1024)

                previews = re.findall(r'<picture class="preview-image">(.*?)</picture>', html, re.S)
                self.assertEqual(len(previews), 3)
                self.assertLess(sum(max(len(files[p]) for p in candidates(card)) for card in previews),
                                34 * 1024)
                for card in previews:
                    for path in candidates(card):
                        # The dialog can reuse the preview at matching resolutions.
                        self.assertEqual(html.count(path), 2)

    def test_inline_script_rejects_missing_ambiguous_or_unsafe_input(self):
        tag = b'<script src="assets/site-v1.js" defer fetchpriority="high"></script>'
        script = {"assets/site-v1.js": b"run()"}
        page = tag + b"<body></body>"
        for html, files in [(page, {}), (tag + page, script), (tag, script),
                            (page, {"assets/site-v1.js": b"const end = '</ScRiPt>';"})]:
            with self.assertRaises(ValueError):
                inline_script(html, files)

    def test_language_menu_order_and_english_default(self):
        expected_options = [
            ("en", "English"), ("el", "Ελληνικά"), ("it", "Italiano"), ("de", "Deutsch"),
            ("fr", "Français"), ("es", "Español"), ("ja", "日本語"), ("ko", "한국어"),
            ("zh", "中文"),
        ]
        files = collect()
        for filename, (language, route) in PUBLIC_PAGES.items():
            with self.subTest(filename=filename):
                html = files[filename].decode()
                menu = re.search(r'<details class="language-menu">(.*?)</details>', html, re.S)
                self.assertIsNotNone(menu)
                self.assertEqual(re.findall(r'hreflang="([a-z]+)"[^>]*><img[^>]*>([^<]+)</a>', menu[1]), expected_options)
                current = re.findall(r'hreflang="([a-z]+)"[^>]*aria-current="page"', menu[1])
                self.assertEqual(current, [language])
                slug = route.removeprefix(language + "/")
                self.assertIn(f'hreflang="x-default" href="https://agenticspiros.com/{slug}"', html)

    def test_mismatched_version_fails(self):
        files = collect()
        files["VERSION"] = b"0.0.0\n"
        with self.assertRaises(ValueError):
            validate(files)

    def test_homepage_published_last(self):
        remote = Mock()
        files = {"index.html": b"english", **LOCALIZED_PAGES, "VERSION": b"1", "assets/a.webp": b"image",
                 "sitemap.xml": b"xml", "el/folio/index.html": b"project"}
        publish(remote, files, "a" * 40)
        calls = remote.method_calls
        self.assertTrue(all(c[0] == "stage" for c in calls[:len(files)]))
        self.assertEqual(
            [call.args[0] for call in calls[len(files):]],
            ["assets/a.webp", "el/folio/index.html", *sorted(LOCALIZED_PAGES), "sitemap.xml", "VERSION", "index.html"],
        )

    def test_failed_stage_never_publishes(self):
        remote = Mock()
        remote.stage.side_effect = OSError("upload failed")
        with self.assertRaises(OSError):
            publish(remote, {"index.html": b"page", "VERSION": b"1"}, "a" * 40)
        remote.publish.assert_not_called()

    @patch("scripts.deploy.time.sleep")
    @patch("scripts.deploy.urllib.request.urlopen")
    def test_stale_translation_or_crawler_file_is_failure(self, urlopen, sleep):
        files = {"index.html": b"english", **LOCALIZED_PAGES, **dict.fromkeys(PROJECT_PAGES, b"project"),
                 "VERSION": b"1", "release.json": b"{}",
                 "robots.txt": b"robots", "sitemap.xml": b"sitemap"}
        pages = {**{"/" + route: files[name] for name, (_, route) in PUBLIC_PAGES.items()},
                 **{"/" + name: files[name] for name in ("VERSION", "release.json", "robots.txt", "sitemap.xml")}}
        for stale_path in ("/el/", "/fr/plex-open/", "/fleetlight/", "/robots.txt", "/sitemap.xml"):
            with self.subTest(stale_path=stale_path):
                def fetch(request, timeout):
                    path = urlsplit(request.full_url).path
                    response = urlopen.return_value.__enter__.return_value
                    response.read.return_value = b"old" if path == stale_path else pages[path]
                    return urlopen.return_value

                urlopen.side_effect = fetch
                with self.assertRaises(RuntimeError) as failure:
                    verify_live(files, "a" * 40)
                self.assertEqual(str(failure.exception.__cause__), f"Live bytes differ: {stale_path}")


if __name__ == "__main__":
    unittest.main()
