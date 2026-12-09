import unittest
from unittest.mock import Mock, patch
from urllib.parse import urlsplit
from scripts.deploy import allowed, collect, publish, validate, verify_live


class DeploymentTests(unittest.TestCase):
    def test_allowlist(self):
        for path in ("index.html", "el/index.html", "it/index.html", "ja/index.html", "ko/index.html", "VERSION", "assets/.htaccess", "assets/fonts/example.woff2", "demos/example/index.html"):
            self.assertTrue(allowed(path), path)
        for path in (".env", ".git/config", "README.md", "deploy/backup.html", "screenshots/private.png", "demo/app.php", "assets/../secret.png", "/index.html", "assets/.secret.js", "assets/leak.env", "el/draft.html", "ja/draft.html", "ko/draft.html"):
            self.assertFalse(allowed(path), path)

    def test_repository_validates(self):
        self.assertTrue({"index.html", "el/index.html", "it/index.html", "ja/index.html", "ko/index.html"} <= collect().keys())

    def test_mismatched_version_fails(self):
        files = collect()
        files["VERSION"] = b"0.0.0\n"
        with self.assertRaises(ValueError):
            validate(files)

    def test_homepage_published_last(self):
        remote = Mock()
        files = {
            "index.html": b"english", "el/index.html": b"greek", "it/index.html": b"italian",
            "ja/index.html": b"japanese", "ko/index.html": b"korean", "VERSION": b"1", "assets/a.webp": b"image",
        }
        publish(remote, files, "a" * 40)
        calls = remote.method_calls
        self.assertTrue(all(c[0] == "stage" for c in calls[:len(files)]))
        self.assertEqual(calls[-1].args[0], "index.html")
        self.assertEqual(calls[-2].args[0], "VERSION")
        self.assertEqual([call.args[0] for call in calls[-6:-2]], ["el/index.html", "it/index.html", "ja/index.html", "ko/index.html"])

    def test_failed_stage_never_publishes(self):
        remote = Mock()
        remote.stage.side_effect = OSError("upload failed")
        with self.assertRaises(OSError):
            publish(remote, {"index.html": b"page", "VERSION": b"1"}, "a" * 40)
        remote.publish.assert_not_called()

    @patch("scripts.deploy.time.sleep")
    @patch("scripts.deploy.urllib.request.urlopen")
    def test_stale_localized_page_is_failure(self, urlopen, sleep):
        files = {
            "index.html": b"english", "el/index.html": b"greek", "it/index.html": b"italian",
            "ja/index.html": b"japanese", "ko/index.html": b"korean", "VERSION": b"1", "release.json": b"{}",
        }
        pages = {
            "/": files["index.html"], "/el/": files["el/index.html"],
            "/it/": files["it/index.html"], "/ja/": files["ja/index.html"], "/ko/": files["ko/index.html"],
        }
        for stale_path in ("/el/", "/it/", "/ja/", "/ko/"):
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
