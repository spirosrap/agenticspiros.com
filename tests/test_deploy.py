import unittest
from unittest.mock import Mock, patch
from scripts.deploy import allowed, collect, publish, validate, verify_live


class DeploymentTests(unittest.TestCase):
    def test_allowlist(self):
        for path in ("index.html", "VERSION", "assets/.htaccess", "assets/fonts/example.woff2", "demos/example/index.html"):
            self.assertTrue(allowed(path), path)
        for path in (".env", ".git/config", "README.md", "deploy/backup.html", "screenshots/private.png", "demo/app.php", "assets/../secret.png", "/index.html", "assets/.secret.js", "assets/leak.env"):
            self.assertFalse(allowed(path), path)

    def test_repository_validates(self):
        self.assertIn("index.html", collect())

    def test_mismatched_version_fails(self):
        files = collect()
        files["VERSION"] = b"0.0.0\n"
        with self.assertRaises(ValueError):
            validate(files)

    def test_homepage_published_last(self):
        remote = Mock()
        files = {"index.html": b"page", "VERSION": b"1", "assets/a.webp": b"image"}
        publish(remote, files, "a" * 40)
        calls = remote.method_calls
        self.assertTrue(all(c[0] == "stage" for c in calls[:3]))
        self.assertEqual(calls[-1].args[0], "index.html")
        self.assertEqual(calls[-2].args[0], "VERSION")

    def test_failed_stage_never_publishes(self):
        remote = Mock()
        remote.stage.side_effect = OSError("upload failed")
        with self.assertRaises(OSError):
            publish(remote, {"index.html": b"page", "VERSION": b"1"}, "a" * 40)
        remote.publish.assert_not_called()

    @patch("scripts.deploy.time.sleep")
    @patch("scripts.deploy.urllib.request.urlopen")
    def test_stale_live_page_is_failure(self, urlopen, sleep):
        urlopen.return_value.__enter__.return_value.read.return_value = b"old"
        with self.assertRaises(RuntimeError):
            verify_live({"index.html": b"new", "VERSION": b"1", "release.json": b"{}"}, "a" * 40)


if __name__ == "__main__":
    unittest.main()
