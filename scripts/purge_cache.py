"""Refresh only the public portfolio pages after a verified deployment."""

import argparse
import http.client
import json
import os
import re
import time

from .deploy import PUBLIC_PAGES, SITE, collect, verify_live


def purge_pages(zone, token):
    urls = [SITE + route for _, route in PUBLIC_PAGES.values()]
    payload = json.dumps({"files": urls}).encode()
    headers = {"Authorization": "Bearer " + token, "Content-Type": "application/json"}
    for attempt in range(3):
        # Do not follow redirects or print response bodies containing credentials.
        connection = http.client.HTTPSConnection("api.cloudflare.com", timeout=20)
        try:
            connection.request("POST", f"/client/v4/zones/{zone}/purge_cache", payload, headers)
            response = connection.getresponse()
            if 200 <= response.status < 300:
                result = json.loads(response.read())
                if isinstance(result, dict) and result.get("success") is True:
                    return len(urls)
                raise RuntimeError("Cloudflare did not confirm the URL purge")
            error = f"Cloudflare URL purge failed (HTTP {response.status})"
            if response.status != 429 and response.status < 500:
                raise RuntimeError(error)
        except (OSError, http.client.HTTPException):
            error = "Cloudflare URL purge failed (connection error)"
        finally:
            connection.close()
        if attempt < 2:
            time.sleep(5 * (attempt + 1))
    raise RuntimeError(error)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--check-config", action="store_true", help="Check settings without purging")
    args = parser.parse_args()
    zone = os.environ.get("CLOUDFLARE_ZONE_ID", "")
    token = os.environ.pop("CLOUDFLARE_API_TOKEN", "")
    if not re.fullmatch(r"[a-fA-F0-9]{32}", zone) or not re.fullmatch(r"[!-~]+", token):
        raise ValueError("Check CLOUDFLARE_ZONE_ID and CLOUDFLARE_API_TOKEN in production")
    if args.check_config:
        return
    files = collect()
    count = purge_pages(zone, token)
    print(f"Cloudflare accepted the purge of {count} canonical URLs", flush=True)
    verify_live(files)
    print(f"Verified {count} canonical URLs without cache bypass", flush=True)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as summary:
            summary.write(f"\nCloudflare: purged and verified {count} canonical page URLs.\n")


if __name__ == "__main__":
    main()
