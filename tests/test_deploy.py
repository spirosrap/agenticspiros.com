import unittest
from unittest.mock import Mock, patch
from urllib.parse import urlsplit
from scripts.deploy import allowed, collect, publish, validate, verify_live


class DeploymentTests(unittest.TestCase):
    def test_allowlist(self):
        for path in ("index.html", "el/index.html", "VERSION", "assets/.htaccess", "assets/fonts/example.woff2", "demos/example/index.html"):
            self.assertTrue(allowed(path), path)
        for path in (".env", ".git/config", "README.md", "deploy/backup.html", "screenshots/private.png", "demo/app.php", "assets/../secret.png", "/index.html", "assets/.secret.js", "assets/leak.env", "el/draft.html"):
            self.assertFalse(allowed(path), path)

    def test_repository_validates(self):
        self.assertTrue({"index.html", "el/index.html"} <= collect().keys())

    def test_mismatched_version_fails(self):
        files = collect()
        files["VERSION"] = b"0.0.0\n"
        with self.assertRaises(ValueError):
            validate(files)

    def test_homepage_published_last(self):
        remote = Mock()
        files = {"index.html": b"english", "el/index.html": b"greek", "VERSION": b"1", "assets/a.webp": b"image"}
        publish(remote, files, "a" * 40)
        calls = remote.method_calls
        self.assertTrue(all(c[0] == "stage" for c in calls[:len(files)]))
        self.assertEqual(calls[-1].args[0], "index.html")
        self.assertEqual(calls[-2].args[0], "VERSION")
        self.assertEqual(calls[-3].args[0], "el/index.html")

    def test_failed_stage_never_publishes(self):
        remote = Mock()
        remote.stage.side_effect = OSError("upload failed")
        with self.assertRaises(OSError):
            publish(remote, {"index.html": b"page", "VERSION": b"1"}, "a" * 40)
        remote.publish.assert_not_called()

    @patch("scripts.deploy.time.sleep")
    @patch("scripts.deploy.urllib.request.urlopen")
    def test_stale_live_greek_page_is_failure(self, urlopen, sleep):
        def fetch(request, timeout):
            body = {"/": b"english", "/el/": b"old"}[urlsplit(request.full_url).path]
            response = Mock()
            response.read.return_value = body
            urlopen.return_value.__enter__.return_value = response
            return urlopen.return_value

        urlopen.side_effect = fetch
        with self.assertRaises(RuntimeError) as failure:
            verify_live({"index.html": b"english", "el/index.html": b"greek", "VERSION": b"1", "release.json": b"{}"}, "a" * 40)
        self.assertEqual(str(failure.exception.__cause__), "Live bytes differ: /el/")


if __name__ == "__main__":
    unittest.main()
