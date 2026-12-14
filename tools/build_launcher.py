#!/usr/bin/env python3
"""ELVEN launcher build step (run on any computer with Python 3; no packages needed).

  python3 tools/build_launcher.py                 # uses host.config.json
  python3 tools/build_launcher.py https://my-domain.ir/elven/   # also saves it into host.config.json

It does two things:
  1. Writes the host address (the ONLY place it is stored) into ELVEN.html.
  2. Regenerates launcher/manifest.json (file list + sizes + build id) that the launcher uses for the
     download progress bar. Re-run it every time you add/remove/change files, then upload again.
"""
import hashlib, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CFG = os.path.join(ROOT, "host.config.json")
HTML = os.path.join(ROOT, "ELVEN.html")
MANIFEST = os.path.join(ROOT, "launcher", "manifest.json")

CODE_DIRS = ["src", "css", "vendor"]          # required: the game cannot start without them
OPTIONAL_DIRS = ["assets"]                    # models/textures/audio: pre-downloaded, a stale entry never blocks the game
SKIP_NAMES = {".gitkeep", ".DS_Store", "Thumbs.db"}
SKIP_SUFFIX = (".md", ".txt")                 # READMEs are not needed at runtime


def load_cfg():
    with open(CFG, encoding="utf-8") as f:
        return json.load(f)


def normalize(url):
    url = url.strip()
    if not re.match(r"^https?://", url):
        sys.exit("ERROR: the address must start with https:// (got %r)" % url)
    if not url.endswith("/"):
        url += "/"
    return url


def walk(rel_dir):
    base = os.path.join(ROOT, rel_dir)
    for dp, dn, fn in os.walk(base):
        dn.sort()
        for name in sorted(fn):
            if name in SKIP_NAMES or name.endswith(SKIP_SUFFIX):
                continue
            full = os.path.join(dp, name)
            yield os.path.relpath(full, ROOT).replace(os.sep, "/"), full


def entry(rel, full, required):
    # Size only: the launcher uses it for the progress bar and never verifies a hash, and a size is something a
    # human can check by hand when the manifest is edited without Python (see docs/INSTALL-CPANEL.fa.md).
    return {"path": rel, "size": os.path.getsize(full), "required": required}


def build_manifest():
    files = [entry("index.html", os.path.join(ROOT, "index.html"), True)]
    for d in CODE_DIRS:
        files += [entry(r, f, True) for r, f in walk(d)]
    for d in OPTIONAL_DIRS:
        if os.path.isdir(os.path.join(ROOT, d)):
            files += [entry(r, f, False) for r, f in walk(d)]
    build = hashlib.sha256("".join("%s:%d;" % (e["path"], e["size"]) for e in files).encode()).hexdigest()[:10]
    with open(MANIFEST, "w", encoding="utf-8") as f:
        json.dump({"version": build, "files": files}, f, indent=1, ensure_ascii=False)
        f.write("\n")
    total = sum(e["size"] for e in files)
    print("manifest: %d files, %.2f MB, build %s" % (len(files), total / 1048576, build))


def stamp_host(url):
    html = open(HTML, encoding="utf-8").read()
    pat = re.compile(r'var HOST = "[^"]*"; /\*ELVEN_HOST\*/')
    if not pat.search(html):
        sys.exit("ERROR: the HOST line was not found in ELVEN.html")
    html = pat.sub('var HOST = "%s"; /*ELVEN_HOST*/' % url, html)
    open(HTML, "w", encoding="utf-8", newline="\n").write(html)
    print("ELVEN.html host ->", url)


def main():
    if len(sys.argv) > 1:
        cfg = load_cfg()
        cfg["baseUrl"] = normalize(sys.argv[1])
        json.dump(cfg, open(CFG, "w", encoding="utf-8"), indent=2)
        open(CFG, "a").write("\n")
    url = normalize(load_cfg()["baseUrl"])
    if "YOUR-DOMAIN" in url:
        print("WARNING: host.config.json still holds the placeholder address; ELVEN.html will show 'not configured'.")
    elif url.startswith("http://") and not re.match(r"^http://(localhost|127\.0\.0\.1)", url):
        print("WARNING: use https:// for a real host (http works only for local testing).")
    stamp_host(url)
    build_manifest()


if __name__ == "__main__":
    main()
