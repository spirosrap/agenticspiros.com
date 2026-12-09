import re
import unittest
from unittest.mock import Mock, patch
from urllib.parse import urlsplit
from scripts.deploy import allowed, collect, publish, validate, verify_live


LOCALIZED_PAGES = {
    "de/index.html": b"german",
    "el/index.html": b"greek",
    "fr/index.html": b"french",
    "it/index.html": b"italian",
    "ja/index.html": b"japanese",
    "ko/index.html": b"korean",
}


class DeploymentTests(unittest.TestCase):
    def test_allowlist(self):
        for path in ("index.html", *LOCALIZED_PAGES, "VERSION", "assets/.htaccess", "assets/fonts/example.woff2", "demos/example/index.html"):
            self.assertTrue(allowed(path), path)
        private_paths = (
            ".env", ".git/config", "README.md", "deploy/backup.html", "screenshots/private.png",
            "demo/app.php", "assets/../secret.png", "/index.html", "assets/.secret.js", "assets/leak.env",
            *(filename.replace("index.html", "draft.html") for filename in LOCALIZED_PAGES),
        )
        for path in private_paths:
            self.assertFalse(allowed(path), path)

    def test_repository_validates(self):
        self.assertTrue({"index.html", *LOCALIZED_PAGES} <= collect().keys())

    def test_language_menu_order_and_english_default(self):
        expected_options = [
            ("en", "English"), ("el", "Ελληνικά"), ("it", "Italiano"), ("de", "Deutsch"),
            ("fr", "Français"), ("ja", "日本語"), ("ko", "한국어"),
        ]
        files = collect()
        for filename in ("index.html", *LOCALIZED_PAGES):
            with self.subTest(filename=filename):
                html = files[filename].decode()
                menu = re.search(r'<details class="language-menu">(.*?)</details>', html, re.S)
                self.assertIsNotNone(menu)
                self.assertEqual(re.findall(r'hreflang="([a-z]+)"[^>]*><img[^>]*>([^<]+)</a>', menu[1]), expected_options)
                self.assertIn('hreflang="x-default" href="https://agenticspiros.com/"', html)

    def test_mismatched_version_fails(self):
        files = collect()
        files["VERSION"] = b"0.0.0\n"
        with self.assertRaises(ValueError):
            validate(files)

    def test_homepage_published_last(self):
        remote = Mock()
        files = {"index.html": b"english", **LOCALIZED_PAGES, "VERSION": b"1", "assets/a.webp": b"image"}
        publish(remote, files, "a" * 40)
        calls = remote.method_calls
        self.assertTrue(all(c[0] == "stage" for c in calls[:len(files)]))
        self.assertEqual(
            [call.args[0] for call in calls[len(files):]],
            ["assets/a.webp", *sorted(LOCALIZED_PAGES), "VERSION", "index.html"],
        )

    def test_failed_stage_never_publishes(self):
        remote = Mock()
        remote.stage.side_effect = OSError("upload failed")
        with self.assertRaises(OSError):
            publish(remote, {"index.html": b"page", "VERSION": b"1"}, "a" * 40)
        remote.publish.assert_not_called()

    @patch("scripts.deploy.time.sleep")
    @patch("scripts.deploy.urllib.request.urlopen")
    def test_stale_localized_page_is_failure(self, urlopen, sleep):
        files = {"index.html": b"english", **LOCALIZED_PAGES, "VERSION": b"1", "release.json": b"{}"}
        localized_routes = {"/" + filename.removesuffix("index.html"): body for filename, body in LOCALIZED_PAGES.items()}
        pages = {"/": files["index.html"], **localized_routes}
        for stale_path in localized_routes:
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
