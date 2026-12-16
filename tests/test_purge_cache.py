import json
import os
import unittest
from unittest.mock import Mock, patch

from scripts.deploy import PUBLIC_PAGES, SITE, verify_live
from scripts.purge_cache import main, purge_pages


ZONE = "a" * 32


class CacheTests(unittest.TestCase):
    @patch("sys.argv", ["purge_cache", "--check-config"])
    @patch("scripts.purge_cache.purge_pages")
    def test_preflight_requires_settings_without_purging(self, purge):
        with patch.dict(os.environ, {}, clear=True):
            for zone, token in (("", "token"), ("bad/zone", "token"), (ZONE, ""), (ZONE, "a\nb")):
                os.environ.update(CLOUDFLARE_ZONE_ID=zone, CLOUDFLARE_API_TOKEN=token)
                with self.assertRaises(ValueError):
                    main()
            os.environ.update(CLOUDFLARE_ZONE_ID=ZONE, CLOUDFLARE_API_TOKEN="token")
            main()
        purge.assert_not_called()

    @patch("scripts.purge_cache.http.client.HTTPSConnection")
    def test_purge_only_canonical_pages(self, connect):
        api = connect.return_value
        api.getresponse.return_value = Mock(status=200, read=lambda: b'{"success":true}')
        self.assertEqual(purge_pages(ZONE, "token"), 36)
        connect.assert_called_once_with("api.cloudflare.com", timeout=20)
        method, path, body, headers = api.request.call_args.args
        self.assertEqual((method, path), ("POST", f"/client/v4/zones/{ZONE}/purge_cache"))
        self.assertEqual(headers["Authorization"], "Bearer token")
        self.assertEqual(json.loads(body), {"files": [SITE + route for _, route in PUBLIC_PAGES.values()]})

    @patch("scripts.purge_cache.http.client.HTTPSConnection")
    def test_reject_redirect_denial_or_unconfirmed_purge(self, connect):
        for status, body in ((302, b""), (403, b""), (200, b'{"success":false}'), (200, b"{}"), (200, b"bad")):
            connect.reset_mock()
            connect.return_value.getresponse.return_value = Mock(status=status, read=lambda: body)
            with self.assertRaises((RuntimeError, ValueError)):
                purge_pages(ZONE, "token")
            self.assertEqual(connect.call_count, 1)

    @patch("scripts.purge_cache.time.sleep")
    @patch("scripts.purge_cache.http.client.HTTPSConnection")
    def test_retry_transient_failures_only_within_budget(self, connect, sleep):
        api = connect.return_value
        api.getresponse.side_effect = [TimeoutError(), Mock(status=429), Mock(status=503)]
        with self.assertRaisesRegex(RuntimeError, "HTTP 503"):
            purge_pages(ZONE, "token")
        self.assertEqual(api.request.call_count, 3)
        self.assertEqual(sleep.call_count, 2)

    @patch("scripts.deploy.time.sleep")
    @patch("scripts.deploy.urllib.request.urlopen")
    def test_ordinary_urls_retry_stale_bytes_without_cache_bypass(self, urlopen, sleep):
        files = dict.fromkeys(PUBLIC_PAGES, b"new")
        urlopen.return_value.__enter__.return_value.read.side_effect = [b"old", *files.values()]
        verify_live(files)
        sleep.assert_called_once()
        requests = [call.args[0] for call in urlopen.call_args_list]
        self.assertEqual([r.full_url for r in requests], [SITE] + [SITE + p for _, p in PUBLIC_PAGES.values()])
        for request in requests:
            self.assertEqual(request.get_method(), "GET")
            self.assertEqual(set(request.headers), {"User-agent"})
