import os
import unittest
from pathlib import Path
from unittest.mock import patch

from scripts.deploy import Remote, publish


class SshPublicationTests(unittest.TestCase):
    def test_sibling_paths_are_excluded(self):
        for name in ("italian-coach/app.js", "fable-piano/index.html",
                     "demo/posokanei-basket/index.html", "chimera-song-mouth/index.html"):
            with self.subTest(name=name), self.assertRaises(ValueError):
                Remote().stage(name, b"private", "")

    @patch.dict(os.environ, {"PUBLISH_TARGET": "publisher@host.example",
                             "PUBLISH_SSH_KEY": "dummy-key", "PUBLISH_HOST_KEY": "test-key"})
    @patch("scripts.deploy.subprocess.run")
    def test_checks_host_and_receipt_and_keeps_keys_out_of_payload(self, run):
        files = {"index.html": b"home", "VERSION": b"1", ".htaccess": b"skip", "assets/.htaccess": b"skip"}
        run.return_value.stdout = b"check-v1 2 5\n"
        with Remote(check_only=True) as remote:
            publish(remote, files, "a" * 40)
        args, kwargs = run.call_args
        self.assertIn("StrictHostKeyChecking=yes", args[0])
        self.assertEqual(args[0][-1], "check-v1")
        self.assertNotIn("PUBLISH_SSH_KEY", kwargs["env"])
        self.assertFalse(Path(args[0][args[0].index("-i") + 1]).exists())
        self.assertNotIn(b"dummy-key", kwargs["input"])
        self.assertNotIn(b".htaccess", kwargs["input"])
        self.assertTrue(kwargs["input"].endswith(b"homeEND\n"))
        run.return_value.stdout = b"publish-v1 1 4\n"
        with self.assertRaises(RuntimeError), Remote() as remote:
            publish(remote, files, "a" * 40)
