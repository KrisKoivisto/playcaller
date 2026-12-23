"""Deploy Receipts to Netlify (site receipts-kk). v1 · Dec 16, 2026 · CURRENT

Uses Netlify's file-digest deploy API directly: uploads only changed files,
plus the YouTube search function as a zip.

python3 receipts/tools/deploy.py            # production deploy
NETLIFY_TOKEN must be set, or a proxy must add the Authorization header.
"""
import hashlib
import io
import json
import os
import sys
import time
import urllib.request
import zipfile

SITE = "9bacfebb-8c67-43cd-aa0f-db93e42a2322"  # receipts-kk
API = "https://api.netlify.com/api/v1"
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUBLIC = os.path.join(HERE, "public")
FUNCS = os.path.join(HERE, "netlify", "functions")
TOKEN = os.environ.get("NETLIFY_TOKEN", "dummy")


def call(method, path, body=None, ctype="application/json"):
    data = json.dumps(body).encode() if ctype == "application/json" and body is not None else body
    req = urllib.request.Request(API + path, data=data, method=method)
    req.add_header("Authorization", "Bearer " + TOKEN)
    if data is not None:
        req.add_header("Content-Type", ctype)
    with urllib.request.urlopen(req, timeout=300) as r:
        raw = r.read()
    return json.loads(raw) if raw else {}


def main():
    files, blobs = {}, {}
    for root, _, names in os.walk(PUBLIC):
        for n in names:
            full = os.path.join(root, n)
            rel = "/" + os.path.relpath(full, PUBLIC).replace(os.sep, "/")
            with open(full, "rb") as f:
                b = f.read()
            sha = hashlib.sha1(b).hexdigest()
            files[rel] = sha
            blobs[sha] = (rel, b)
    funcs, fzips = {}, {}
    for n in os.listdir(FUNCS):
        if not n.endswith(".js"):
            continue
        name = n[:-3]
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
            z.write(os.path.join(FUNCS, n), n)
        zb = buf.getvalue()
        sha = hashlib.sha256(zb).hexdigest()
        funcs[name] = sha
        fzips[name] = zb
    label = sys.argv[1] if len(sys.argv) > 1 else "deploy"
    dep = call("POST", "/sites/%s/deploys?title=%s" % (SITE, urllib.request.quote(label)), {"files": files, "functions": funcs, "async": False})
    did = dep["id"]
    need = set(dep.get("required") or [])
    for sha in need:
        rel, b = blobs[sha]
        call("PUT", "/deploys/%s/files%s" % (did, urllib.request.quote(rel)), b, "application/octet-stream")
        print("uploaded", rel)
    by_sha = {sha: name for name, sha in funcs.items()}
    for sha in dep.get("required_functions") or []:
        name = by_sha.get(sha, sha)
        call("PUT", "/deploys/%s/functions/%s?runtime=js" % (did, name), fzips[name], "application/octet-stream")
        print("uploaded function", name)
    for _ in range(60):
        d = call("GET", "/deploys/%s" % did)
        if d.get("state") in ("ready", "error"):
            break
        time.sleep(3)
    print(d.get("state"), d.get("ssl_url") or d.get("url"), d.get("deploy_ssl_url"), d.get("error_message") or "")


if __name__ == "__main__":
    main()
