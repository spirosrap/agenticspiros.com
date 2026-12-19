"""Publish only tracked public site files using SSH with a pinned host key."""

import argparse
import base64
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
from string import Template
import subprocess
import tempfile
import time
import urllib.request

if __package__:
    from .projects import PROJECTS, render_projects
else:
    from projects import PROJECTS, render_projects

ROOT = Path(__file__).resolve().parents[1]
PORTFOLIO_PAGES = {
    "index.html": ("en", ""),
    "el/index.html": ("el", "el/"),
    "it/index.html": ("it", "it/"),
    "de/index.html": ("de", "de/"),
    "fr/index.html": ("fr", "fr/"),
    "es/index.html": ("es", "es/"),
    "ja/index.html": ("ja", "ja/"),
    "ko/index.html": ("ko", "ko/"),
    "zh/index.html": ("zh", "zh/"),
}
PROJECT_PAGES = {
    f"{route}{slug}/index.html": (language, f"{route}{slug}/")
    for language, route in PORTFOLIO_PAGES.values() for slug in PROJECTS.values()
}
PUBLIC_PAGES = {**PORTFOLIO_PAGES, **PROJECT_PAGES}
REQUIRED_PUBLIC_FILES = {"VERSION", "robots.txt", "sitemap.xml", ".htaccess", *PORTFOLIO_PAGES}
ASSET_SUFFIXES = {".avif", ".webp", ".png", ".jpg", ".jpeg", ".ico", ".svg", ".woff2", ".css", ".js"}
SITE = "https://agenticspiros.com/"
STYLESHEET = re.compile(r'<link rel="stylesheet" href="(?:\.\./)?(assets/site-v[0-9]+\.css)" />')
SCRIPT = re.compile(r'<script src="(?:\.\./)?(?P<asset>assets/site-v[0-9]+\.js)" defer fetchpriority="high"></script>')
HERO_SCRIPT = re.compile(
    r'<script>\s*(?P<setup>const scene = [^<]+document\.currentScript\.before\([^<]+\);)\s*</script>\s*'
    r'<script src="(?:\.\./)?(?P<asset>assets/hero-v[0-9]+\.js)" defer></script>'
)
SCROLL_SCRIPT = re.compile(r'<script src="(?:\.\./){0,2}(?P<asset>assets/scroll-v[0-9]+\.js)" defer></script>')
CURRENT_FLAG = re.compile(r'<summary [^>]+><img class="language-flag" src="((?:\.\./)?(assets/flag-[a-z]+-v[0-9]+\.png))"')


def allowed(path):
    parts = PurePosixPath(path).parts
    if not parts or path.startswith("/") or ".." in parts or any(c in path for c in "\r\n\\"):
        return False
    if path in REQUIRED_PUBLIC_FILES or path == "assets/.htaccess":
        return True
    if any(part.startswith(".") for part in parts):
        return False
    return (parts[0] == "assets" and PurePosixPath(path).suffix in ASSET_SUFFIXES
            or parts[0] == "demos" and PurePosixPath(path).suffix in {".html", ".css", ".js"})


def collect(root=ROOT):
    tracked = subprocess.check_output(["git", "ls-files", "-z"], cwd=root).decode().split("\0")
    files = {}
    for name in tracked:
        if allowed(name):
            path = root / name
            if path.is_symlink() or not path.resolve().is_relative_to(root.resolve()):
                raise ValueError(f"Refusing symlink/outside file: {name}")
            files[name] = path.read_bytes()
    template = Template((root / "scripts/project.html").read_text(encoding="utf-8"))
    copy = json.loads((root / "scripts/project-copy.json").read_text(encoding="utf-8"))
    homes = {lang: SITE + route for lang, route in PORTFOLIO_PAGES.values()}
    for filename, (lang, route) in PORTFOLIO_PAGES.items():
        if filename not in files:
            raise ValueError(f"Missing portfolio page: {filename}")
        source = inline_current_flag(files[filename].decode(), files)
        page, projects = render_projects(source, lang, homes, template, copy[lang])
        page = trim_markup_indent(page)
        page = inline_script(inline_styles(page, files), files, HERO_SCRIPT)
        files[filename] = inline_script(page, files)
        for slug, study in projects.items():
            files[f"{route}{slug}/index.html"] = inline_styles(study, files)
    intent = (root / "scripts/language-intent.js").read_bytes()
    if b"</script" in intent.lower():
        raise ValueError("Unexpected closing script tag in language hints")
    for filename in PUBLIC_PAGES:
        page = inline_script(files[filename], files, SCROLL_SCRIPT)
        files[filename] = add_navigation_hints(page, intent, project=filename in PROJECT_PAGES)
    validate(files)
    return files


def add_navigation_hints(page, intent, *, project):
    """Hint only document navigations, never project previews that open a dialog."""
    rules = {"prefetch": [{
        "where": {"selector_matches": ".language-menu a[hreflang]:not([aria-current])"},
        "eagerness": "moderate",
    }, {
        "where": {"selector_matches": ".language-menu[open] a[hreflang][data-prefetch]:not([aria-current]):focus-visible"},
        "eagerness": "immediate",
    }]}
    if project:
        # The parent is the same-language homepage, including links to sections.
        rules["prefetch"].append({
            "where": {"selector_matches": 'a[href="../"],a[href^="../#"]'},
            "eagerness": "conservative",
        })
    payload = json.dumps(rules, separators=(",", ":")).encode()
    hints = b'<script type="speculationrules">' + payload + b"</script>\n<script>" + intent + b"</script>\n"
    return page.replace(b"</body>", hints + b"</body>")


def trim_markup_indent(page):
    """Preserve newlines between inline elements and skip whitespace-sensitive markup."""
    if b"`" in page or b"\\\n" in page or re.search(rb"<(?:pre|textarea)\b", page, re.I):
        return page
    return re.sub(rb"^[ \t]+(?=<)", b"", page, flags=re.M)


def inline_current_flag(source, files):
    """Share the header flag with its menu entry; leave the other flags lazy."""
    flag = CURRENT_FLAG.search(source)
    if not flag or flag[2] not in files:
        raise ValueError("Expected a tracked current-language flag")
    data = base64.b64encode(files[flag[2]]).decode("ascii")
    return source.replace(f'src="{flag[1]}"', f'src="data:image/png;base64,{data}"')


def inline_styles(page, files):
    """Package only the portfolio stylesheet, using the existing public file map."""
    html = page.decode()
    links = list(STYLESHEET.finditer(html))
    if len(links) != 1 or links[0][1] not in files:
        raise ValueError("Expected one tracked portfolio stylesheet")
    link = links[0]
    css = files[link[1]].decode()
    if "</style" in css.lower():
        raise ValueError("Unexpected closing style tag in stylesheet")
    # Drop standalone style notes and indentation, not inline token separators.
    if "\\\n" not in css:
        css = re.sub(r"^[ \t]*/\*[^*]*\*/\n", "", css, flags=re.M)
        css = re.sub(r"^[ \t]+", "", css, flags=re.M)
    if not css.strip():
        raise ValueError("Missing portfolio styles")
    return (html[:link.start()] + "<style>" + css + "</style>" + html[link.end():]).encode()


def inline_script(page, files, pattern=SCRIPT):
    """Inline classic scripts after the markup they need; inline defer is ignored."""
    html = page.decode()
    scripts = list(pattern.finditer(html))
    if len(scripts) != 1 or scripts[0]["asset"] not in files:
        raise ValueError("Expected one tracked portfolio script")
    script = scripts[0]
    js = files[script["asset"]].decode()
    if "</script" in js.lower():
        raise ValueError("Unexpected closing script tag in portfolio script")
    # Preserve line breaks for automatic semicolons. Leave scripts with
    # multiline literals or block comments untouched.
    if not any(marker in js for marker in ("`", "\\\n", "/*")):
        js = re.sub(r"^[ \t]*//[ \t].*\n", "", js, flags=re.M)
        js = re.sub(r"^[ \t]+", "", js, flags=re.M)
    if setup := script.groupdict().get("setup"):
        # Insert the picture and start watching it in one parser pause.
        return (html[:script.start()] + "<script>" + setup + "\n" + js + "</script>" + html[script.end():]).encode()
    before, closing, after = html[script.end():].rpartition("</body>")
    if not closing:
        raise ValueError("Expected closing body tag after portfolio script")
    return (html[:script.start()] + before + "<script>" + js + "</script>\n" + closing + after).encode()


def validate(files):
    if not (REQUIRED_PUBLIC_FILES | PROJECT_PAGES.keys()) <= files.keys():
        raise ValueError("Required public files are missing")
    version = files["VERSION"].decode().strip()
    if not re.fullmatch(r"\d+\.\d+\.\d+", version):
        raise ValueError("VERSION must be a semantic version")
    for filename, (language, _) in PUBLIC_PAGES.items():
        html = files[filename].decode()
        if f'<html lang="{language}">' not in html:
            raise ValueError(f"Incorrect page language: {filename}")
        if f'name="build-version" content="{version}"' not in html or f"v{version}" not in html:
            raise ValueError(f"VERSION, build metadata and visible version must agree: {filename}")
        for asset in re.findall(r"assets/[a-zA-Z0-9_./-]+", html):
            if asset not in files:
                raise ValueError(f"Missing tracked asset in {filename}: {asset}")


class Remote:
    """Stage an ordered release, then send it over a restricted SSH connection."""

    def __init__(self, check_only=False):
        self.check_only = check_only
        self.staged = {}
        self.order = []

    def __enter__(self):
        return self

    def stage(self, name, data, suffix):
        if not (allowed(name) or name in PROJECT_PAGES or name == "release.json"):
            raise ValueError(f"Unexpected deployment path: {name}")
        # Apache routing is configured on the server.
        if not name.endswith(".htaccess"):
            self.staged[name] = data

    def publish(self, name, suffix):
        if name in self.staged:
            self.order.append(name)

    def __exit__(self, kind, value, traceback):
        if kind is not None:
            return False
        if (len(set(self.order)) != len(self.staged) or len(self.order) != len(self.staged)
                or not self.order or self.order[-1] != "index.html"):
            raise ValueError("Incomplete publication order")
        target = os.environ["PUBLISH_TARGET"]
        if not re.fullmatch(r"[a-z][a-z0-9-]*@[A-Za-z0-9.-]+", target):
            raise ValueError("Unexpected deployment target")
        mode = "check-v1" if self.check_only else "publish-v1"
        with tempfile.TemporaryDirectory() as folder:
            identity = Path(folder) / "key"
            hosts = Path(folder) / "known_hosts"
            identity.touch(mode=0o600)
            identity.write_text(os.environ["PUBLISH_SSH_KEY"].strip() + "\n")
            hosts.write_text(os.environ["PUBLISH_HOST_KEY"].strip() + "\n")
            command = ["ssh", "-F", "/dev/null", "-T", "-i", str(identity),
                       "-o", "BatchMode=yes", "-o", "IdentitiesOnly=yes",
                       "-o", "StrictHostKeyChecking=yes", "-o", f"UserKnownHostsFile={hosts}",
                       "-o", "GlobalKnownHostsFile=/dev/null", "-o", "ConnectTimeout=15", target, mode]
            payload = bytearray()
            for name in self.order:
                data = self.staged[name]
                row = [name, len(data), hashlib.sha256(data).hexdigest()]
                payload.extend(json.dumps(row).encode() + b"\n")
                payload.extend(data)
            payload.extend(b"END\n")
            reply = subprocess.run(command, input=payload, stdout=subprocess.PIPE,
                                   check=True, timeout=360, env={"PATH": os.environ["PATH"]})
            expected = f"{mode} {len(self.order)} {sum(map(len, self.staged.values()))}"
            if reply.stdout.decode().strip() != expected:
                raise RuntimeError("Missing or incorrect deployment receipt")
            print(f"Server verified {len(self.order)} files", flush=True)


def publish(remote, files, sha):
    suffix = ".stage-" + sha[:12]
    # Complete and verify every upload before replacing any live file.
    for name, data in sorted(files.items()):
        remote.stage(name, data, suffix)
    # Publish new routes before their referring pages and the sitemap.
    assets = files.keys() - PUBLIC_PAGES.keys() - {"VERSION", "sitemap.xml", "release.json"}
    projects = files.keys() & PROJECT_PAGES.keys()
    translations = (files.keys() & PORTFOLIO_PAGES.keys()) - {"index.html"}
    for group in (assets, projects, translations, files.keys() & {"sitemap.xml", "release.json"}):
        for name in sorted(group):
            remote.publish(name, suffix)
    remote.publish("VERSION", suffix)
    remote.publish("index.html", suffix)


def verify_live(files, sha=None):
    """Check the release with a cache buster, or ordinary page URLs after purging."""
    targets = {path: files[filename] for filename, (_, path) in PUBLIC_PAGES.items()}
    headers = {"User-Agent": "PortfolioRelease/1.0"}
    suffix = ""
    if sha is not None:
        targets.update({name: files[name] for name in ("VERSION", "release.json", "robots.txt", "sitemap.xml")})
        headers["Cache-Control"] = "no-cache"
        suffix = "?deploy=" + sha
    for attempt in range(18):
        try:
            for path, expected in targets.items():
                request = urllib.request.Request(SITE + path + suffix, headers=headers)
                with urllib.request.urlopen(request, timeout=20) as response:
                    if response.read() != expected:
                        raise ValueError(f"Live bytes differ: /{path}")
            return
        except (OSError, ValueError) as error:
            if attempt == 17:
                raise RuntimeError("Live verification failed; inspect the deployment before retrying") from error
            time.sleep(10)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--validate", action="store_true")
    parser.add_argument("--check-upload", action="store_true", help="Verify the upload without publishing")
    args = parser.parse_args()
    files = collect()
    print(f"Validated {len(files)} public files", flush=True)
    if args.validate:
        return
    for key in ("PUBLISH_TARGET", "PUBLISH_SSH_KEY", "PUBLISH_HOST_KEY"):
        if not os.environ.get(key):
            raise ValueError(f"Missing deployment secret: {key}")
    sha = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT).decode().strip()
    files["release.json"] = (json.dumps({"version": files["VERSION"].decode().strip(), "commit": sha}) + "\n").encode()
    with Remote(check_only=args.check_upload) as remote:
        publish(remote, files, sha)
    if args.check_upload:
        return
    verify_live(files, sha)
    print(f"Published and HTTPS-verified {sha}", flush=True)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as summary:
            summary.write(f"## Published files verified\n\n[Live site]({SITE})\n\nCommit: `{sha}`\n")


if __name__ == "__main__":
    main()
