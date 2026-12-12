import os
from pathlib import Path
import shutil
import subprocess
import unittest


@unittest.skipUnless(shutil.which("node"), "Node.js is optional for browser checks")
class BrowserCheckTests(unittest.TestCase):
    def test_seatbelt_stops_before_loading_playwright(self):
        script = Path(__file__).resolve().parents[1] / "scripts" / "browser-qa.cjs"
        # A missing module makes an accidental browser launch impossible in this test.
        result = subprocess.run(
            ["node", "-e", "require(process.argv[1]).main('./missing-playwright')", str(script)],
            env={**os.environ, "CODEX_SANDBOX": "seatbelt"},
            capture_output=True, text=True, timeout=10,
        )
        self.assertEqual(result.returncode, 77, result.stderr)
        self.assertIn("Browser checks did not run", result.stderr)
